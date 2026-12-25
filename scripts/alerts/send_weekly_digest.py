"""
Salamanda Capital - Weekly Fixed-Income Yield Digest Dispatcher
Reads active subscribers from Neon Postgres `alert_subscriptions` and live top yields
from `bonds`, `mmf_rates`, and `macro_benchmarks`. Sends clean email digests via Resend
if RESEND_API_KEY is configured, or runs in safe dry-run mode otherwise.
"""

import os
import sys
import pathlib
import requests

sys.path.append(str(pathlib.Path(__file__).resolve().parents[1] / "scrapers"))
from db_utils import get_connection


def build_digest_html(macro, top_ifbs, top_mmfs) -> str:
    ifb_rows = "".join(
        f"<li><strong>{b[0]}</strong> — Coupon {b[1]}% · Tax-Equivalent Yield <strong>{b[2]}%</strong> (0% WHT)</li>"
        for b in top_ifbs
    )
    mmf_rows = "".join(
        f"<li><strong>{m[0]}</strong> — Gross {m[1]}% · Net <strong>{m[2]}%</strong> (after 15% WHT)</li>"
        for m in top_mmfs
    )
    cbr = f"{macro[0]}%" if macro and macro[0] is not None else "N/A"
    tbill91 = f"{macro[1]}%" if macro and macro[1] is not None else "N/A"
    return f"""
    <div style="font-family: sans-serif; color: #0f172a; max-width: 640px;">
      <h2>Salamanda Weekly Kenyan Fixed-Income Digest</h2>
      <p><strong>CBK Policy Rate (CBR):</strong> {cbr} &nbsp;|&nbsp; <strong>91-Day T-Bill:</strong> {tbill91}</p>
      <h3>Top Tax-Free Infrastructure Bonds (IFBs)</h3>
      <ul>{ifb_rows or '<li>No active IFBs ingested yet.</li>'}</ul>
      <h3>Top CMA Money Market Funds (KES)</h3>
      <ul>{mmf_rows or '<li>No MMF rates ingested yet.</li>'}</ul>
      <p style="font-size: 12px; color: #64748b;">
        All figures are sourced from Central Bank of Kenya &amp; published Kenyan MMF disclosures. Verify live quotes before execution.
      </p>
    </div>
    """


def run():
    conn = get_connection()
    if conn is None:
        print("DATABASE_URL not set. Exiting.")
        return

    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT email, investor_type FROM alert_subscriptions WHERE is_active = TRUE"
            )
            subscribers = cur.fetchall()

            cur.execute(
                "SELECT cbk_rate, tbill_91d FROM macro_benchmarks ORDER BY record_date DESC LIMIT 1"
            )
            macro = cur.fetchone()

            cur.execute(
                """
                SELECT issue_number, coupon_rate, tax_equivalent_yield
                FROM bonds WHERE is_active = TRUE AND bond_type = 'IFB'
                ORDER BY tax_equivalent_yield DESC LIMIT 3
                """
            )
            top_ifbs = cur.fetchall()

            cur.execute(
                """
                SELECT DISTINCT ON (fund_slug) fund_name, effective_annual_rate, net_effective_rate
                FROM mmf_rates WHERE currency = 'KES'
                ORDER BY fund_slug, rate_date DESC
                """
            )
            top_mmfs = sorted(cur.fetchall(), key=lambda r: float(r[1]), reverse=True)[:5]

        html = build_digest_html(macro, top_ifbs, top_mmfs)
        api_key = os.getenv("RESEND_API_KEY")
        from_email = os.getenv("RESEND_FROM_EMAIL", "digest@salamanda.co.ke")

        if not api_key:
            print(f"RESEND_API_KEY not set. Dry-run ready for {len(subscribers)} active subscribers.")
            return

        sent = 0
        for email, _ in subscribers:
            res = requests.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "from": from_email,
                    "to": [email],
                    "subject": "Salamanda Weekly Kenyan Yield Digest (CBK Bonds & MMFs)",
                    "html": html,
                },
                timeout=15,
            )
            if res.ok:
                sent += 1
            else:
                print(f"Failed sending to {email}: {res.status_code} {res.text}", file=sys.stderr)

        print(f"Weekly digest dispatched to {sent}/{len(subscribers)} subscribers.")
    finally:
        conn.close()


if __name__ == "__main__":
    run()
