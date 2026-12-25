"""
Salamanda Gazette Desk - $0/mo Automated Weekly Kenya Gazette PDF Scraper
Fetches the latest Kenya Gazette issues from https://new.kenyalaw.org/gazettes/,
extracts PDF text via pypdf, splits by GAZETTE NOTICE NO., classifies commercial
notices (Auction, Winding-Up, Receivership, Charge Discharge, Estate, Appointment),
scrubs Kenyan National ID / Passport numbers before storage, and upserts idempotently
into Neon Postgres.
"""

from __future__ import annotations

import io
import os
import re
import sys
import uuid
from datetime import datetime, timezone
from urllib.parse import urljoin
from bs4 import BeautifulSoup

from db_utils import (
    DEFAULT_HEADERS,
    fetch_with_retry,
    get_connection,
    log_ingestion_run,
)

try:
    from pypdf import PdfReader  # type: ignore
except ImportError:
    PdfReader = None  # type: ignore

GAZETTE_INDEX_URL = "https://new.kenyalaw.org/gazettes/"
MAX_ISSUES = int(os.getenv("GAZETTE_MAX_ISSUES", "2"))

KENYAN_COUNTIES = [
    "Mombasa", "Kwale", "Kilifi", "Tana River", "Lamu", "Taita Taveta", "Taita-Taveta",
    "Garissa", "Wajir", "Mandera", "Marsabit", "Isiolo", "Meru", "Tharaka-Nithi",
    "Tharaka Nithi", "Embu", "Kitui", "Machakos", "Makueni", "Nyandarua", "Nyeri",
    "Kirinyaga", "Murang'a", "Muranga", "Kiambu", "Turkana", "West Pokot", "Samburu",
    "Trans-Nzoia", "Trans Nzoia", "Uasin Gishu", "Elgeyo-Marakwet", "Elgeyo Marakwet",
    "Nandi", "Baringo", "Laikipia", "Nakuru", "Narok", "Kajiado", "Kericho", "Bomet",
    "Kakamega", "Vihiga", "Bungoma", "Busia", "Siaya", "Kisumu", "Homa Bay", "Migori",
    "Kisii", "Nyamira", "Nairobi",
]

COUNTY_NORMALIZE = {
    "Taita-Taveta": "Taita Taveta",
    "Tharaka Nithi": "Tharaka-Nithi",
    "Muranga": "Murang'a",
    "Trans Nzoia": "Trans-Nzoia",
    "Elgeyo Marakwet": "Elgeyo-Marakwet",
}

# PII scrubbing patterns — applied to all titles & summaries before persistence
ID_PATTERNS = [
    re.compile(
        r"\b(?:National\s+ID|Identity\s+Card|ID)\s*(?:No\.?|Number|#|:|/)\s*[:#]?\s*\d{6,9}\b",
        re.IGNORECASE,
    ),
    re.compile(r"\bID/\d{6,9}\b", re.IGNORECASE),
    re.compile(r"\b(?:holder\s+of\s+ID\s+(?:No\.?\s*)?)\d{6,9}\b", re.IGNORECASE),
]

PASSPORT_PATTERNS = [
    re.compile(
        r"\b(?:Passport|PP)\s*(?:No\.?|Number|#|:)?\s*[:#]?\s*[A-Z]{1,2}\d{6,8}\b",
        re.IGNORECASE,
    ),
]

KRA_PIN_PATTERN = re.compile(r"\b[AP]\d{9}[A-Z]\b")

NOTICE_SPLIT_RE = re.compile(
    r"(?=GAZETTE\s+NOTICE\s+NO\.?\s*\d+)",
    re.IGNORECASE,
)

NOTICE_HEADER_RE = re.compile(
    r"GAZETTE\s+NOTICE\s+NO\.?\s*(\d+)",
    re.IGNORECASE,
)

AMOUNT_KES_RE = re.compile(
    r"(?:KShs?\.?|KES|Kenya\s+Shillings)\s*([0-9][0-9,]*(?:\.\d{1,2})?)",
    re.IGNORECASE,
)


def scrub_pii(text: str) -> str:
    """Scrub Kenyan National ID numbers, Passport numbers, and KRA PINs before storing."""
    cleaned = text
    for pat in ID_PATTERNS:
        cleaned = pat.sub("[REDACTED-ID]", cleaned)
    for pat in PASSPORT_PATTERNS:
        cleaned = pat.sub("[REDACTED-PASSPORT]", cleaned)
    cleaned = KRA_PIN_PATTERN.sub("[REDACTED-PIN]", cleaned)
    return cleaned


def classify_notice(text: str) -> str | None:
    """Classify a gazette notice into Salamanda's commercial categories."""
    lower = text.lower()

    if any(
        kw in lower
        for kw in (
            "public auction",
            "auctioneer",
            "statutory power of sale",
            "redemption notice",
            "reserve price",
            "notification of sale",
        )
    ):
        return "Auction"

    if any(
        kw in lower
        for kw in (
            "winding-up",
            "winding up",
            "insolvency cause",
            "insolvency petition",
            "liquidation",
            "official receiver",
        )
    ):
        return "Winding-Up"

    if any(
        kw in lower
        for kw in (
            "receivership",
            "receiver and manager",
            "joint receivers",
            "placed under administration",
            "administrator of",
        )
    ):
        return "Receivership"

    if any(
        kw in lower
        for kw in (
            "discharge of charge",
            "charge discharge",
            "reconveyance",
            "release of charge",
            "cancellation of charge",
        )
    ):
        return "Charge Discharge"

    if any(
        kw in lower
        for kw in (
            "succession cause",
            "letters of administration",
            "grant of probate",
            "estate of the late",
            "law of succession act",
        )
    ):
        return "Estate"

    if any(
        kw in lower
        for kw in (
            "appoints",
            "appointment of",
            "appointed to be",
            "re-appoints",
            "board of directors",
            "chairperson of the",
        )
    ):
        return "Appointment"

    return None


def detect_county(text: str) -> str:
    for county in KENYAN_COUNTIES:
        if re.search(rf"\b{re.escape(county)}\b", text, re.IGNORECASE):
            return COUNTY_NORMALIZE.get(county, county)
    return "Kenya"


def extract_amount_kes(text: str) -> int | None:
    amounts: list[int] = []
    for match in AMOUNT_KES_RE.finditer(text):
        raw = match.group(1).replace(",", "")
        try:
            val = int(float(raw))
            if val >= 10_000:
                amounts.append(val)
        except ValueError:
            continue
    return max(amounts) if amounts else None


def extract_title_and_summary(notice_body: str, notice_no: str, category: str) -> tuple[str, str]:
    # Normalize whitespace and strip leading "GAZETTE NOTICE NO. XXXX"
    normalized = re.sub(r"[ \t]+", " ", notice_body).strip()
    lines = [ln.strip() for ln in normalized.splitlines() if ln.strip()]
    body_lines = [
        ln for ln in lines if not re.match(r"^GAZETTE\s+NOTICE\s+NO\.?\s*\d+$", ln, re.IGNORECASE)
    ]

    raw_title = body_lines[0] if body_lines else f"{category} — GN {notice_no}"
    if len(raw_title) < 12 and len(body_lines) > 1:
        raw_title = f"{raw_title} — {body_lines[1]}"

    raw_summary = " ".join(body_lines[:8]) if body_lines else normalized
    clean_title = scrub_pii(raw_title)[:240].strip()
    clean_summary = scrub_pii(raw_summary)[:900].strip()
    return clean_title, clean_summary


def parse_issue_date(text: str) -> datetime:
    for fmt in ("%Y-%m-%d", "%d %B %Y", "%d %b %Y", "%d/%m/%Y"):
        try:
            return datetime.strptime(text.strip(), fmt).replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    match = re.search(r"(\d{4}-\d{2}-\d{2})", text)
    if match:
        try:
            return datetime.strptime(match.group(1), "%Y-%m-%d").replace(tzinfo=timezone.utc)
        except ValueError:
            pass
    return datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)


def discover_latest_gazette_pdfs(max_issues: int = MAX_ISSUES) -> list[dict]:
    """Fetch Kenya Law gazettes index and return up to max_issues PDF targets."""
    resp = fetch_with_retry(GAZETTE_INDEX_URL, headers=DEFAULT_HEADERS, timeout=30)
    soup = BeautifulSoup(resp.text, "html.parser")

    pdf_targets: list[dict] = []
    seen_urls: set[str] = set()
    detail_pages: list[tuple[str, str]] = []

    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        full_url = urljoin(GAZETTE_INDEX_URL, href)
        label = a.get_text(" ", strip=True)

        if ".pdf" in href.lower():
            if full_url not in seen_urls:
                seen_urls.add(full_url)
                pdf_targets.append(
                    {
                        "pdf_url": full_url,
                        "source_url": full_url,
                        "issue_ref": label[:120] or os.path.basename(href)[:120],
                        "published_at": parse_issue_date(f"{label} {href}"),
                    }
                )
        elif "/akn/ke/officialgazette/" in href.lower() or "/gazettes/" in href.lower():
            if full_url != GAZETTE_INDEX_URL and full_url not in seen_urls:
                seen_urls.add(full_url)
                detail_pages.append((full_url, label))

    # If the index links to issue detail pages rather than direct PDFs, resolve them
    for page_url, page_label in detail_pages:
        if len(pdf_targets) >= max_issues:
            break
        try:
            detail_resp = fetch_with_retry(page_url, headers=DEFAULT_HEADERS, timeout=25)
            detail_soup = BeautifulSoup(detail_resp.text, "html.parser")
            for a in detail_soup.find_all("a", href=True):
                href = a["href"].strip()
                if ".pdf" in href.lower() or "/source" in href.lower():
                    pdf_url = urljoin(page_url, href)
                    pdf_targets.append(
                        {
                            "pdf_url": pdf_url,
                            "source_url": page_url,
                            "issue_ref": (page_label or a.get_text(" ", strip=True) or "Kenya Gazette")[:120],
                            "published_at": parse_issue_date(f"{page_label} {page_url}"),
                        }
                    )
                    break
        except Exception as exc:
            print(f"[gazette] Skipping issue detail {page_url}: {exc}")

    return pdf_targets[:max_issues]


def parse_gazette_pdf(pdf_bytes: bytes, issue_ref: str, source_url: str, published_at: datetime) -> list[dict]:
    if PdfReader is None:
        return []

    reader = PdfReader(io.BytesIO(pdf_bytes))
    full_text_parts: list[str] = []
    for page in reader.pages:
        try:
            text = page.extract_text() or ""
            if text:
                full_text_parts.append(text)
        except Exception:
            continue

    full_text = "\n".join(full_text_parts)
    if not full_text.strip():
        return []

    chunks = NOTICE_SPLIT_RE.split(full_text)
    parsed_notices: list[dict] = []
    seen_numbers: set[str] = set()

    for chunk in chunks:
        header_match = NOTICE_HEADER_RE.search(chunk)
        if not header_match:
            continue

        num_digits = header_match.group(1)
        notice_number = f"GN {num_digits}"
        if notice_number in seen_numbers:
            continue

        category = classify_notice(chunk)
        if category is None:
            continue

        seen_numbers.add(notice_number)
        title, summary = extract_title_and_summary(chunk, num_digits, category)
        county = detect_county(chunk)
        amount_kes = extract_amount_kes(chunk)

        parsed_notices.append(
            {
                "notice_number": notice_number,
                "issue_ref": issue_ref,
                "category": category,
                "county": county,
                "title": title,
                "summary": summary,
                "amount_kes": amount_kes,
                "source_url": source_url,
                "published_at": published_at,
            }
        )

    return parsed_notices


def run():
    conn = get_connection()
    try:
        if PdfReader is None:
            msg = "pypdf is not installed; install pypdf to enable Kenya Gazette PDF parsing."
            print(f"[gazette] {msg}")
            log_ingestion_run(conn, "kenya_gazette", "PARTIAL", 0, GAZETTE_INDEX_URL, msg)
            return

        try:
            targets = discover_latest_gazette_pdfs(MAX_ISSUES)
        except Exception as exc:
            msg = f"Kenya Law gazettes index unavailable or blocked: {exc}"
            print(f"[gazette] {msg}")
            log_ingestion_run(conn, "kenya_gazette", "PARTIAL", 0, GAZETTE_INDEX_URL, msg)
            return

        if not targets:
            msg = "No Gazette PDF links discovered on new.kenyalaw.org/gazettes/."
            print(f"[gazette] {msg}")
            log_ingestion_run(conn, "kenya_gazette", "PARTIAL", 0, GAZETTE_INDEX_URL, msg)
            return

        all_notices: list[dict] = []
        for target in targets:
            try:
                pdf_resp = fetch_with_retry(
                    target["pdf_url"],
                    headers={**DEFAULT_HEADERS, "Accept": "application/pdf,*/*;q=0.8"},
                    timeout=45,
                )
                content_type = (pdf_resp.headers.get("Content-Type") or "").lower()
                if "pdf" not in content_type and not pdf_resp.content.startswith(b"%PDF"):
                    print(f"[gazette] Skipping non-PDF response at {target['pdf_url']} ({content_type})")
                    continue

                notices = parse_gazette_pdf(
                    pdf_resp.content,
                    target["issue_ref"],
                    target["source_url"],
                    target["published_at"],
                )
                print(f"[gazette] Parsed {len(notices)} commercial notices from {target['issue_ref']}")
                all_notices.extend(notices)
            except Exception as exc:
                print(f"[gazette] Failed to process {target['pdf_url']}: {exc}")

        if conn is None:
            print(f"DATABASE_URL not set. Dry-run parsed {len(all_notices)} commercial gazette notices.")
            return

        upserted = 0
        with conn.cursor() as cur:
            upsert_sql = """
                INSERT INTO gazette_notices (
                    id, notice_number, issue_ref, category, county, title, summary,
                    amount_kes, source_url, published_at, scraped_at
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
                ON CONFLICT (notice_number, issue_ref) DO UPDATE SET
                    category = EXCLUDED.category,
                    county = EXCLUDED.county,
                    title = EXCLUDED.title,
                    summary = EXCLUDED.summary,
                    amount_kes = COALESCE(EXCLUDED.amount_kes, gazette_notices.amount_kes),
                    source_url = EXCLUDED.source_url,
                    published_at = EXCLUDED.published_at,
                    scraped_at = NOW()
            """
            for n in all_notices:
                cur.execute(
                    upsert_sql,
                    (
                        str(uuid.uuid4()),
                        n["notice_number"],
                        n["issue_ref"],
                        n["category"],
                        n["county"],
                        n["title"],
                        n["summary"],
                        n["amount_kes"],
                        n["source_url"],
                        n["published_at"],
                    ),
                )
                upserted += 1

        conn.commit()
        status = "SUCCESS" if upserted > 0 else "PARTIAL"
        log_ingestion_run(
            conn,
            "kenya_gazette",
            status,
            upserted,
            GAZETTE_INDEX_URL,
            f"Processed {len(targets)} Gazette issue(s); upserted {upserted} redacted commercial notices.",
        )
        print(f"Kenya Gazette synced: {upserted} commercial notices upserted.")
    except Exception as exc:
        log_ingestion_run(conn, "kenya_gazette", "FAILED", 0, GAZETTE_INDEX_URL, str(exc))
        print(f"Kenya Gazette scraper failed: {exc}", file=sys.stderr)
        sys.exit(1)
    finally:
        if conn:
            conn.close()


if __name__ == "__main__":
    run()
