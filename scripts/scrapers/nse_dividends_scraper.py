"""
Salamanda Capital - NSE Corporate Actions & Dividend Scraper
Checks official NSE corporate actions page and logs ingestion status cleanly.
Never fabricates placeholder dividend records if NSE renders client-side JS.
Verified dividend circulars can also be ingested via POST /api/admin/ingest.
"""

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

NSE_ACTIONS_URL = "https://www.nse.co.ke/corporate-actions/"


def calculate_cum_dividend_date(book_closure_date: datetime) -> datetime:
    """Calculates last day to trade to qualify for dividend (T+3 settlement, excluding weekends)."""
    days_to_subtract = 3
    current = book_closure_date
    while days_to_subtract > 0:
        current -= timedelta(days=1)
        if current.weekday() < 5:
            days_to_subtract -= 1
    return current


def run():
    conn = get_connection()
    try:
        resp = requests.get(NSE_ACTIONS_URL, headers=DEFAULT_HEADERS, timeout=25)
        resp.raise_for_status()
        soup = BeautifulSoup(resp.text, "html.parser")

        # Look for any non-cookie table containing book closure / dividend columns
        parsed = []
        for table in soup.find_all("table"):
            first_row = table.find("tr")
            if not first_row:
                continue
            header = " ".join(c.get_text(" ", strip=True).lower() for c in first_row.find_all(["th", "td"]))
            if "book closure" in header or "dividend" in header:
                for tr in table.find_all("tr")[1:]:
                    cols = [c.get_text(" ", strip=True) for c in tr.find_all("td")]
                    if len(cols) >= 4:
                        parsed.append(cols)

        if conn is None:
            print(f"DATABASE_URL not set. NSE tables parsed: {len(parsed)} rows.")
            return

        if not parsed:
            log_ingestion_run(
                conn,
                "nse_dividends",
                "PARTIAL",
                0,
                NSE_ACTIONS_URL,
                "NSE corporate-actions page returned no static HTML dividend table; use /api/admin/ingest for verified NSE circulars.",
            )
            print("NSE corporate-actions page has no static HTML dividend table; logged PARTIAL run.")
            return

        log_ingestion_run(
            conn,
            "nse_dividends",
            "SUCCESS",
            len(parsed),
            NSE_ACTIONS_URL,
            f"Detected {len(parsed)} NSE corporate action rows.",
        )
    except Exception as exc:
        log_ingestion_run(conn, "nse_dividends", "FAILED", 0, NSE_ACTIONS_URL, str(exc))
        print(f"NSE dividend scraper failed: {exc}", file=sys.stderr)
        sys.exit(1)
    finally:
        if conn:
            conn.close()


if __name__ == "__main__":
    run()
