"""
Salamanda Capital - Live CBK Sovereign Bond & IFB Register Scraper
Parses the official Central Bank of Kenya (CBK) Treasury Bonds table:
  https://www.centralbank.go.ke/bills-bonds/treasury-bonds/
Applies Kenyan statutory WHT (0% IFB, 10% >=10yr FXD, 15% <10yr FXD), calculates
Tax-Equivalent Yield (15% taxable baseline), excludes matured issues from active view,
and upserts into Neon Postgres.
"""

import re
import sys
import uuid
import requests
from datetime import datetime, timezone
from bs4 import BeautifulSoup
from db_utils import (
    DEFAULT_HEADERS,
    get_connection,
    get_kenyan_bond_wht_percent,
    calculate_tax_equivalent_yield,
    log_ingestion_run,
)

CBK_BONDS_URL = "https://www.centralbank.go.ke/bills-bonds/treasury-bonds/"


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


def normalize_issue_number(raw: str) -> str:
    # Strip reopening suffix like (R1), (R2), (TAP) so reopenings update the same security
    cleaned = re.sub(r"\s*\(.*?\)\s*", "", raw or "").strip().upper()
    return re.sub(r"\s+", "", cleaned)


def detect_bond_type(issue_number: str) -> str:
    upper = issue_number.upper()
    if upper.startswith("IFB"):
        return "IFB"
    return "FXD"


def scrape_cbk_bonds() -> list[dict]:
    resp = requests.get(CBK_BONDS_URL, headers=DEFAULT_HEADERS, timeout=30)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")

    target_table = None
    for table in soup.find_all("table"):
        first_row = table.find("tr")
        if not first_row:
            continue
        header_text = " ".join(c.get_text(" ", strip=True).lower() for c in first_row.find_all(["th", "td"]))
        if "issue no" in header_text and "maturity date" in header_text and "coupon rate" in header_text:
            target_table = table
            break

    if target_table is None:
        raise RuntimeError("Could not locate CBK Treasury Bonds register table on CBK page.")

    now = datetime.now(timezone.utc)
    by_issue: dict[str, dict] = {}

    for tr in target_table.find_all("tr")[1:]:
        cols = [c.get_text(" ", strip=True) for c in tr.find_all("td")]
        if len(cols) < 8:
            continue
        issue_dt = parse_cbk_date(cols[0])
        raw_issue_no = cols[1].strip()
        tenor = parse_float(cols[3])
        maturity_dt = parse_cbk_date(cols[5])
        coupon = parse_float(cols[6])
        redemption_yield = parse_float(cols[7])

        if not issue_dt or not raw_issue_no or not maturity_dt or tenor is None or coupon is None:
            continue
        if not (1.0 <= coupon <= 30.0):
            continue

        issue_no = normalize_issue_number(raw_issue_no)
        bond_type = detect_bond_type(issue_no)
        is_tax_exempt = bond_type == "IFB"
        wht = get_kenyan_bond_wht_percent(bond_type, tenor, is_tax_exempt)
        ytm = redemption_yield if (redemption_yield is not None and 1.0 <= redemption_yield <= 35.0) else coupon
        tey = calculate_tax_equivalent_yield(ytm, wht, 15.0)
        is_active = maturity_dt > now

        existing = by_issue.get(issue_no)
        # Keep the most recent auction/reopening observation for each issue number
        if existing is None or issue_dt >= existing["last_traded_date"]:
            by_issue[issue_no] = {
                "issue_number": issue_no,
                "bond_type": bond_type,
                "coupon_rate": round(coupon, 3),
                "issue_date": existing["issue_date"] if existing else issue_dt,
                "maturity_date": maturity_dt,
                "tenor_years": round(tenor, 2),
                "is_tax_exempt": is_tax_exempt,
                "withholding_tax_percent": wht,
                "is_active": is_active,
                "yield_to_maturity": round(ytm, 3),
                "tax_equivalent_yield": tey,
                "last_traded_date": issue_dt,
                "source_title": "CBK Official Treasury Bonds Register",
                "source_url": CBK_BONDS_URL,
            }

    return list(by_issue.values())


def run():
    conn = get_connection()
    try:
        records = scrape_cbk_bonds()
        active_records = [r for r in records if r["is_active"]]

        if conn is None:
            print(f"DATABASE_URL not set. Dry-run parsed {len(records)} bonds ({len(active_records)} active).")
            return

        with conn.cursor() as cur:
            # Mark any previously stored matured bonds inactive
            cur.execute("UPDATE bonds SET is_active = FALSE WHERE maturity_date <= NOW()")

            query = """
                INSERT INTO bonds (
                    id, issue_number, bond_type, coupon_rate, issue_date, maturity_date,
                    tenor_years, is_tax_exempt, withholding_tax_percent, is_active,
                    yield_to_maturity, tax_equivalent_yield, last_traded_date,
                    source_title, source_url
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (issue_number) DO UPDATE SET
                    bond_type = EXCLUDED.bond_type,
                    coupon_rate = EXCLUDED.coupon_rate,
                    maturity_date = EXCLUDED.maturity_date,
                    tenor_years = EXCLUDED.tenor_years,
                    is_tax_exempt = EXCLUDED.is_tax_exempt,
                    withholding_tax_percent = EXCLUDED.withholding_tax_percent,
                    is_active = EXCLUDED.is_active,
                    yield_to_maturity = EXCLUDED.yield_to_maturity,
                    tax_equivalent_yield = EXCLUDED.tax_equivalent_yield,
                    last_traded_date = EXCLUDED.last_traded_date,
                    source_title = EXCLUDED.source_title,
                    source_url = EXCLUDED.source_url,
                    updated_at = NOW();
            """
            for b in active_records:
                cur.execute(
                    query,
                    (
                        str(uuid.uuid4()),
                        b["issue_number"],
                        b["bond_type"],
                        b["coupon_rate"],
                        b["issue_date"],
                        b["maturity_date"],
                        b["tenor_years"],
                        b["is_tax_exempt"],
                        b["withholding_tax_percent"],
                        b["is_active"],
                        b["yield_to_maturity"],
                        b["tax_equivalent_yield"],
                        b["last_traded_date"],
                        b["source_title"],
                        b["source_url"],
                    ),
                )

        conn.commit()
        log_ingestion_run(
            conn,
            "cbk_bonds",
            "SUCCESS",
            len(active_records),
            CBK_BONDS_URL,
            f"Parsed {len(records)} total CBK issues; upserted {len(active_records)} active non-matured bonds.",
        )
        print(f"CBK Bonds synced: {len(active_records)} active bonds upserted.")
    except Exception as exc:
        log_ingestion_run(conn, "cbk_bonds", "FAILED", 0, CBK_BONDS_URL, str(exc))
        print(f"CBK Bonds scraper failed: {exc}", file=sys.stderr)
        sys.exit(1)
    finally:
        if conn:
            conn.close()


if __name__ == "__main__":
    run()
