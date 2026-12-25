"""
Salamanda Capital - Live Kenyan Money Market Funds (MMF) Yield Scraper
Fetches published daily/effective annual yields for CMA-licensed Kenyan Money Market Funds,
normalizes for 15% Withholding Tax, deduplicates by fund/day, and writes to Neon Postgres.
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
    calculate_net_yield,
    slugify,
    log_ingestion_run,
)

MMF_SOURCE_URL = "https://vasiliafrica.com/money-market-funds-in-kenya/"


def parse_float(text: str) -> float | None:
    cleaned = re.sub(r"[^0-9.\-]", "", text or "")
    if not cleaned:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def scrape_mmf_rates() -> list[dict]:
    resp = requests.get(MMF_SOURCE_URL, headers=DEFAULT_HEADERS, timeout=25)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")

    tables = soup.find_all("table")
    if not tables:
        raise RuntimeError("No MMF tables found at source URL.")

    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    records: list[dict] = []

    # Table 0: KES Money Market Funds (Manager | Name of Fund | Average | Net Return - Tax)
    for tr in tables[0].find_all("tr")[1:]:
        cols = [c.get_text(" ", strip=True) for c in tr.find_all("td")]
        if len(cols) < 3:
            continue
        manager = cols[0].strip()
        fund_name = cols[1].strip()
        ear = parse_float(cols[2])
        if not manager or not fund_name or ear is None:
            continue
        if not (1.0 <= ear <= 30.0):
            continue

        records.append({
            "fund_slug": slugify(fund_name),
            "fund_name": fund_name,
            "manager_name": manager,
            "daily_rate": round(ear / 365.0, 4),
            "effective_annual_rate": round(ear, 2),
            "withholding_tax_percent": 15.0,
            "net_effective_rate": calculate_net_yield(ear, 15.0),
            "currency": "KES",
            "rate_date": today,
            "source_title": "Vasili Africa — Kenyan MMF Daily Yields",
            "source_url": MMF_SOURCE_URL,
        })

    if not records:
        raise RuntimeError("MMF table parsed 0 valid KES fund records.")

    return records


def run():
    conn = get_connection()
    try:
        records = scrape_mmf_rates()

        if conn is None:
            print(f"DATABASE_URL not set. Dry-run parsed {len(records)} KES MMF records.")
            return

        with conn.cursor() as cur:
            # Replace any same-day observations for these funds to keep runs idempotent
            today = records[0]["rate_date"]
            cur.execute("DELETE FROM mmf_rates WHERE rate_date = %s AND currency = 'KES'", (today,))

            insert_query = """
                INSERT INTO mmf_rates (
                    id, fund_slug, fund_name, manager_name, daily_rate,
                    effective_annual_rate, withholding_tax_percent, net_effective_rate,
                    currency, rate_date, source_title, source_url
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """
            for r in records:
                cur.execute(
                    insert_query,
                    (
                        str(uuid.uuid4()),
                        r["fund_slug"],
                        r["fund_name"],
                        r["manager_name"],
                        r["daily_rate"],
                        r["effective_annual_rate"],
                        r["withholding_tax_percent"],
                        r["net_effective_rate"],
                        r["currency"],
                        r["rate_date"],
                        r["source_title"],
                        r["source_url"],
                    ),
                )

        conn.commit()
        log_ingestion_run(
            conn,
            "mmf_rates",
            "SUCCESS",
            len(records),
            MMF_SOURCE_URL,
            f"Ingested {len(records)} live KES MMF rates (top EAR: {records[0]['effective_annual_rate']}%).",
        )
        print(f"MMF Rates synced: {len(records)} live KES funds upserted.")
    except Exception as exc:
        log_ingestion_run(conn, "mmf_rates", "FAILED", 0, MMF_SOURCE_URL, str(exc))
        print(f"MMF scraper failed: {exc}", file=sys.stderr)
        sys.exit(1)
    finally:
        if conn:
            conn.close()


if __name__ == "__main__":
    run()
