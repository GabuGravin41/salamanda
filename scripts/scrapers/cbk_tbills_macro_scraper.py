"""
Salamanda Capital - Live CBK Macro Benchmarks & Treasury Bills Scraper
Fetches official Central Bank of Kenya (CBK) Key Rates (CBR, KESONIA, 91-Day T-Bill, Inflation, USD/KES)
and Treasury Bill auction records, normalizes for 15% WHT, and upserts into Neon Postgres.
"""

import re
import sys
import uuid
import requests
from datetime import datetime, timezone, timedelta
from bs4 import BeautifulSoup
from db_utils import (
    DEFAULT_HEADERS,
    get_connection,
    calculate_net_yield,
    log_ingestion_run,
)

CBK_HOME_URL = "https://www.centralbank.go.ke/"
CBK_TBILLS_URL = "https://www.centralbank.go.ke/bills-bonds/treasury-bills/"


def parse_float(text: str) -> float | None:
    cleaned = re.sub(r"[^0-9.\-]", "", text or "")
    if not cleaned:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def parse_cbk_date(text: str) -> datetime | None:
    text = (text or "").strip()
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y"):
        try:
            return datetime.strptime(text, fmt).replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    return None


def scrape_cbk_home_macro() -> dict:
    resp = requests.get(CBK_HOME_URL, headers=DEFAULT_HEADERS, timeout=25)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")

    macro = {
        "record_date": datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0),
        "cbk_rate": None,
        "interbank_rate": None,
        "inflation_rate": None,
        "tbill_91d": None,
        "tbill_182d": None,
        "tbill_364d": None,
        "usd_kes_rate": None,
        "tbill_91d_date": None,
        "source_title": "Central Bank of Kenya — Daily Market & Key Rates",
        "source_url": CBK_HOME_URL,
    }

    for table in soup.find_all("table"):
        for tr in table.find_all("tr"):
            cells = [c.get_text(" ", strip=True) for c in tr.find_all(["th", "td"])]
            if len(cells) < 2:
                continue
            label = cells[0].lower()
            val = parse_float(cells[1])
            if val is None:
                continue
            if "central bank rate" in label:
                macro["cbk_rate"] = val
            elif "kesonia" in label or "interbank" in label:
                macro["interbank_rate"] = val
            elif "inflation rate" in label:
                macro["inflation_rate"] = val
            elif "91-day t-bill" in label:
                macro["tbill_91d"] = val
                if len(cells) >= 3:
                    macro["tbill_91d_date"] = parse_cbk_date(cells[2])
            elif "182-day t-bill" in label:
                macro["tbill_182d"] = val
            elif "364-day t-bill" in label:
                macro["tbill_364d"] = val
            elif "us dollar" in label:
                macro["usd_kes_rate"] = val

    return macro


def scrape_cbk_tbills(macro: dict) -> list[dict]:
    resp = requests.get(CBK_TBILLS_URL, headers=DEFAULT_HEADERS, timeout=30)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")

    records = []
    # Find any table with Issue Date / Issue No / Tenor / Weighted Average Rate
    for table in soup.find_all("table"):
        headers = [th.get_text(" ", strip=True).lower() for th in table.find_all("tr")[0].find_all(["th", "td"])] if table.find_all("tr") else []
        if "weighted average rate" in " ".join(headers) and "tenor" in " ".join(headers):
            for tr in table.find_all("tr")[1:]:
                cols = [c.get_text(" ", strip=True) for c in tr.find_all("td")]
                if len(cols) < 4:
                    continue
                issue_dt = parse_cbk_date(cols[0])
                issue_no = cols[1].strip()
                tenor = int(parse_float(cols[2]) or 0)
                rate = parse_float(cols[3])
                if not issue_dt or not issue_no or tenor not in (91, 182, 364) or rate is None:
                    continue
                if not (1.0 <= rate <= 30.0):
                    continue
                records.append({
                    "issue_number": f"{issue_no}/{tenor:03d}",
                    "tenor_days": tenor,
                    "auction_date": issue_dt,
                    "value_date": issue_dt,
                    "maturity_date": issue_dt + timedelta(days=tenor),
                    "weighted_average_rate": round(rate, 3),
                    "withholding_tax_percent": 15.0,
                    "net_rate": calculate_net_yield(rate, 15.0),
                    "source_title": "CBK Treasury Bills Historical Results",
                    "source_url": CBK_TBILLS_URL,
                })

    # Always include the latest 91-day T-bill rate published on CBK Home if fresher
    if macro.get("tbill_91d") and macro.get("tbill_91d_date"):
        dt = macro["tbill_91d_date"]
        issue_key = f"CBK-{dt.strftime('%Y%m%d')}/091"
        records.append({
            "issue_number": issue_key,
            "tenor_days": 91,
            "auction_date": dt,
            "value_date": dt,
            "maturity_date": dt + timedelta(days=91),
            "weighted_average_rate": round(macro["tbill_91d"], 3),
            "withholding_tax_percent": 15.0,
            "net_rate": calculate_net_yield(macro["tbill_91d"], 15.0),
            "source_title": "CBK Key Rates — Latest 91-Day T-Bill",
            "source_url": CBK_HOME_URL,
        })

    # Sort newest first and keep up to 24 most recent records
    records.sort(key=lambda r: r["auction_date"], reverse=True)
    return records[:24]


def run():
    conn = get_connection()
    try:
        macro = scrape_cbk_home_macro()
        tbills = scrape_cbk_tbills(macro)

        if conn is None:
            print("DATABASE_URL not set. Dry-run macro:", macro)
            print(f"Dry-run T-Bills parsed: {len(tbills)}")
            return

        upserted = 0
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO macro_benchmarks (
                    id, record_date, cbk_rate, interbank_rate, inflation_rate,
                    tbill_91d, tbill_182d, tbill_364d, usd_kes_rate, source_title, source_url
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (record_date) DO UPDATE SET
                    cbk_rate = EXCLUDED.cbk_rate,
                    interbank_rate = EXCLUDED.interbank_rate,
                    inflation_rate = EXCLUDED.inflation_rate,
                    tbill_91d = EXCLUDED.tbill_91d,
                    tbill_182d = COALESCE(EXCLUDED.tbill_182d, macro_benchmarks.tbill_182d),
                    tbill_364d = COALESCE(EXCLUDED.tbill_364d, macro_benchmarks.tbill_364d),
                    usd_kes_rate = EXCLUDED.usd_kes_rate,
                    source_title = EXCLUDED.source_title,
                    source_url = EXCLUDED.source_url
                """,
                (
                    str(uuid.uuid4()),
                    macro["record_date"],
                    macro["cbk_rate"],
                    macro["interbank_rate"],
                    macro["inflation_rate"],
                    macro["tbill_91d"],
                    macro["tbill_182d"],
                    macro["tbill_364d"],
                    macro["usd_kes_rate"],
                    macro["source_title"],
                    macro["source_url"],
                ),
            )
            upserted += 1

            for t in tbills:
                cur.execute(
                    """
                    INSERT INTO tbill_auctions (
                        id, issue_number, tenor_days, auction_date, value_date, maturity_date,
                        weighted_average_rate, withholding_tax_percent, net_rate, source_title, source_url
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (issue_number) DO UPDATE SET
                        weighted_average_rate = EXCLUDED.weighted_average_rate,
                        net_rate = EXCLUDED.net_rate,
                        source_title = EXCLUDED.source_title,
                        source_url = EXCLUDED.source_url,
                        updated_at = NOW()
                    """,
                    (
                        str(uuid.uuid4()),
                        t["issue_number"],
                        t["tenor_days"],
                        t["auction_date"],
                        t["value_date"],
                        t["maturity_date"],
                        t["weighted_average_rate"],
                        t["withholding_tax_percent"],
                        t["net_rate"],
                        t["source_title"],
                        t["source_url"],
                    ),
                )
                upserted += 1

        conn.commit()
        log_ingestion_run(
            conn,
            "cbk_tbills_macro",
            "SUCCESS",
            upserted,
            CBK_HOME_URL,
            f"CBR={macro['cbk_rate']}%, KESONIA={macro['interbank_rate']}%, 91D={macro['tbill_91d']}%, USD/KES={macro['usd_kes_rate']}, {len(tbills)} T-bill records",
        )
        print(f"CBK Macro & T-Bills synced: {upserted} rows upserted.")
    except Exception as exc:
        log_ingestion_run(conn, "cbk_tbills_macro", "FAILED", 0, CBK_HOME_URL, str(exc))
        print(f"CBK Macro & T-Bills scraper failed: {exc}", file=sys.stderr)
        sys.exit(1)
    finally:
        if conn:
            conn.close()


if __name__ == "__main__":
    run()
