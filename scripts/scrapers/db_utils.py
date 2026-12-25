"""
Shared Postgres, Kenyan WHT math, and ingestion-run logging utilities for Salamanda scrapers.
"""

import os
import re
import time
import uuid
import pathlib
import psycopg2
import requests
from datetime import datetime, timezone

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
DEFAULT_HEADERS = {"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"}
RETRYABLE_STATUS_CODES = {408, 429, 500, 502, 503, 504}


def fetch_with_retry(
    url: str,
    headers: dict | None = None,
    timeout: int = 25,
    max_attempts: int = 3,
    backoff_seconds: float = 1.5,
) -> requests.Response:
    """HTTP GET with exponential backoff for transient upstream failures."""
    req_headers = headers if headers is not None else DEFAULT_HEADERS
    last_exc: Exception | None = None

    for attempt in range(1, max_attempts + 1):
        try:
            resp = requests.get(url, headers=req_headers, timeout=timeout)
            if resp.status_code in RETRYABLE_STATUS_CODES and attempt < max_attempts:
                wait = backoff_seconds * (2 ** (attempt - 1))
                print(
                    f"[retry] {url} returned HTTP {resp.status_code} (attempt {attempt}/{max_attempts}); sleeping {wait:.1f}s"
                )
                time.sleep(wait)
                continue
            resp.raise_for_status()
            return resp
        except requests.RequestException as exc:
            last_exc = exc
            if attempt >= max_attempts:
                break
            wait = backoff_seconds * (2 ** (attempt - 1))
            print(
                f"[retry] {url} failed ({exc}) on attempt {attempt}/{max_attempts}; sleeping {wait:.1f}s"
            )
            time.sleep(wait)

    raise RuntimeError(f"Failed to fetch {url} after {max_attempts} attempts: {last_exc}") from last_exc


def load_database_url() -> str | None:
    if os.getenv("DATABASE_URL"):
        return os.getenv("DATABASE_URL")
    repo_root = pathlib.Path(__file__).resolve().parents[2]
    for env_candidate in [repo_root / "packages" / "database" / ".env", repo_root / "apps" / "web" / ".env"]:
        if env_candidate.exists():
            for line in env_candidate.read_text(encoding="utf-8").splitlines():
                match = re.match(r"^([^#=]+)=(.*)$", line.strip())
                if match and match.group(1).strip() == "DATABASE_URL":
                    val = match.group(2).strip().strip('"').strip("'")
                    if val:
                        return val
    return None


def get_connection():
    db_url = load_database_url()
    if not db_url:
        return None
    return psycopg2.connect(db_url)


def get_kenyan_bond_wht_percent(bond_type: str, original_tenor_years: float, is_tax_exempt: bool = False) -> float:
    if is_tax_exempt or bond_type.upper() == "IFB":
        return 0.0
    if bond_type.upper() == "FXD" and original_tenor_years >= 10.0:
        return 10.0
    return 15.0


def calculate_net_yield(gross_yield: float, wht_percent: float) -> float:
    return round(gross_yield * (1.0 - wht_percent / 100.0), 2)


def calculate_tax_equivalent_yield(gross_yield: float, wht_percent: float, benchmark_wht: float = 15.0) -> float:
    net_yield = gross_yield * (1.0 - wht_percent / 100.0)
    return round(net_yield / (1.0 - benchmark_wht / 100.0), 2)


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s[:64]


def log_ingestion_run(conn, pipeline: str, status: str, records_upserted: int, source_url: str, notes: str = ""):
    if conn is None:
        return
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO ingestion_runs (id, pipeline, status, records_upserted, source_url, notes, ran_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                str(uuid.uuid4()),
                pipeline,
                status,
                records_upserted,
                source_url,
                notes[:1000],
                datetime.now(timezone.utc),
            ),
        )
    conn.commit()
