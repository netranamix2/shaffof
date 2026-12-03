"""A sample of recent etender lots -> lot details + protocol PDFs -> bids.csv. Resume-safe.

Steps
 0. Parse protocols already cached in a legacy location (if any) so bids.csv exists right away.
 1. Wait until the DealsList pages from ingest.deals (contiguous from page 1) reach back past the
    12-month cutoff (or ingest.deals logged DONE).
 2. Build the 12-month pool (dedupe by deal_id, one row per trade_id) and pick the sample:
      - 'repeat_pair' stratum: lots whose (customer_inn, winner_inn) pair won >= 2 times in 12 months,
        strongest pairs first, at most 20 lots per pair (so one pair can't dominate), up to 2/3 of N
      - 'baseline' stratum: uniform random (seed 42) from the remaining pool lots, to compare against
    DealsList has no product category (it lives in GetTrade), so prioritisation is by repeated pair
    directly. Category is recorded per lot from the details for later analysis.
    The sample is saved once to sample_lots.csv and reused on resume.
 3. For each lot (shuffled so partial results mix both strata): GetTrade -> data/raw/etender/lots/,
    protocol PDF (same keyword as the site's own button) -> data/raw/etender/protocols/,
    text -> data/raw/etender/protocols_text/, parse -> data/raw/etender/protocols_parsed/.
 4. Every 25 lots and at the end: rebuild data/processed/{bids.csv, sample_lot_details.csv, parse_failures.csv}.

<= 1 request/second, retries, every request logged. Progress: data/raw/etender/protocols/_progress.log
The site's RSA public key (from its JS bundle) is stored in ingest/etender_pubkey.pem.

Usage (from the repo root): python -X utf8 -m ingest.protocols [data_dir=data] [n=3000]
"""
import base64
import csv
import datetime as dt
import json
import random
import re
import shutil
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

import pypdf
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import padding

from ingest.parse_protocols import parse_text
from ingest.polite import API, Polite, atomic_write

REPO = Path(__file__).resolve().parents[1]
_ARGS = sys.argv[1:] if __name__ == "__main__" else []  # importable (ingest.sources.etender) without argv side effects
BASE = Path(_ARGS[0]).resolve() if len(_ARGS) > 0 else REPO / "data"
N = int(_ARGS[1]) if len(_ARGS) > 1 else 3000
RAW = BASE / "raw" / "etender"
DEALS = RAW / "deals"
LOTS = RAW / "lots"
PDFS = RAW / "protocols"
TEXT = RAW / "protocols_text"
PARSED = RAW / "protocols_parsed"
OUT = BASE / "processed"
PUBKEY = Path(__file__).resolve().parent / "etender_pubkey.pem"
for d in (LOTS, PDFS, TEXT, PARSED, OUT):
    d.mkdir(parents=True, exist_ok=True)
CUTOFF = (dt.date.today() - dt.timedelta(days=365)).isoformat()
http = Polite(PDFS / "_requests.jsonl", min_interval=1.0, timeout=120)
BID_COLS = ["lot_id", "participant_name", "participant_inn", "price_with_vat", "price_without_vat",
            "score", "submitted_at", "is_winner", "is_reserve"]


def progress(msg):
    line = f"{time.strftime('%Y-%m-%dT%H:%M:%S')} {msg}"
    print(line, flush=True)
    with (PDFS / "_progress.log").open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def load(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


# ---------- keyword (same as the site's protocol download button) ----------
def _public_key():
    # Public RSA key embedded in etender.uzex.uz's JS bundle (main.*.js), copied to ingest/etender_pubkey.pem.
    # If downloads start failing after a site update, re-extract it from the current bundle.
    return serialization.load_pem_public_key(PUBKEY.read_bytes())


KEY = _public_key()


def keyword(trade_id):
    return base64.b64encode(KEY.encrypt(str(trade_id).encode(), padding.PKCS1v15())).decode()


# ---------- per-lot work ----------
def get_trade(tid):
    p = LOTS / f"trade_{tid}.json"
    old = RAW / f"trade_{tid}.json"  # from the first 50-lot check
    if not p.exists() and old.exists():
        shutil.copy2(old, p)
    if p.exists():
        return load(p)
    status, data = http.request("GET", f"{API}/common/GetTrade/{tid}/0")
    if status != 200:
        return None
    atomic_write(p, data)
    return json.loads(data.decode("utf-8"))


def get_pdf(tid):
    p, bad = PDFS / f"protocol_{tid}.pdf", PDFS / f"protocol_{tid}.notpdf"
    old = RAW / f"protocol_{tid}.pdf"
    if not p.exists() and old.exists():
        shutil.copy2(old, p)
    if p.exists():
        return p
    if bad.exists():
        return None
    status, data = http.request("POST", f"{API}/Protocol/DownloadPDF/", {"keyword": keyword(tid), "lang": 2})
    if status == 200 and data[:4] == b"%PDF":
        atomic_write(p, data)
        return p
    atomic_write(bad, (data or b"")[:5000])
    progress(f"lot {tid}: protocol not a PDF (status={status}, {len(data or b'')} bytes)")
    return None


def parse_lot(tid, pdf):
    out = PARSED / f"{tid}.json"
    if out.exists():
        return load(out)
    try:
        r = pypdf.PdfReader(str(pdf))
        text = "\n\n".join(f"=== page {i + 1} ===\n{pg.extract_text() or ''}" for i, pg in enumerate(r.pages))
    except Exception as e:  # broken PDF
        res = {"rows": [], "problem": f"pdf read error: {e}"[:300]}
        atomic_write(out, json.dumps(res, ensure_ascii=False).encode())
        return res
    (TEXT / f"{tid}.txt").write_text(text, encoding="utf-8")
    rows, problem = parse_text(tid, text)
    res = {"rows": rows, "problem": problem}
    atomic_write(out, json.dumps(res, ensure_ascii=False).encode())
    return res


# ---------- outputs ----------
def rebuild(deal_rows):
    parsed = {p.stem: load(p) for p in PARSED.glob("*.json")}
    bids, fails = [], []
    for tid, res in sorted(parsed.items()):
        bids += res["rows"]
        if res["problem"]:
            fails.append({"lot_id": tid, "reason": res["problem"]})
    for bad in PDFS.glob("*.notpdf"):
        fails.append({"lot_id": bad.stem.replace("protocol_", ""), "reason": "protocol download not a PDF"})
    tmp = OUT / "bids.csv.part"
    with tmp.open("w", newline="", encoding="utf-8-sig") as fh:
        w = csv.DictWriter(fh, fieldnames=BID_COLS, extrasaction="ignore")
        w.writeheader()
        w.writerows(bids)
    tmp.replace(OUT / "bids.csv")
    with (OUT / "parse_failures.csv").open("w", newline="", encoding="utf-8-sig") as fh:
        w = csv.DictWriter(fh, fieldnames=["lot_id", "reason"])
        w.writeheader()
        w.writerows(fails)
    det = []
    for tid in parsed:
        tp = LOTS / f"trade_{tid}.json"
        t = load(tp) if tp.exists() else {}
        bp = t.get("budget_products")
        bp = json.loads(bp) if isinstance(bp, str) and bp else (bp or [])
        d = deal_rows.get(int(tid), {})
        det.append({
            "lot_id": tid, "display_no": t.get("display_no"), "type_name": t.get("type_name"),
            "valuation": t.get("valuation_name"), "region": t.get("customer_region_name"),
            "category": " | ".join(sorted({p.get("Category_Name") for p in bp if p.get("Category_Name")})),
            "product_code": " | ".join(sorted({p.get("Product_Code") for p in bp if p.get("Product_Code")})),
            "start_cost": t.get("start_cost"), "deal_cost": d.get("deal_cost"), "deal_date": d.get("deal_date"),
            "customer_inn": d.get("customer_inn"), "customer_name": d.get("customer_name"),
            "winner_inn": d.get("provider_inn"), "winner_name": d.get("provider_name"),
            "participants_count": d.get("participants_count"), "stratum": d.get("_stratum", ""),
        })
    with (OUT / "sample_lot_details.csv").open("w", newline="", encoding="utf-8-sig") as fh:
        w = csv.DictWriter(fh, fieldnames=list(det[0]) if det else ["lot_id"])
        w.writeheader()
        w.writerows(det)
    return len(bids), len(parsed), len(fails)


# ---------- pool + sample ----------
def contiguous_pages():
    pages = sorted(DEALS.glob("page_[0-9]*.json"), key=lambda p: int(re.findall(r"\d+", p.stem)[0]))
    pages = [p for p in pages if "final" not in p.stem]
    out, expect = [], 1
    for p in pages:
        frm = int(re.findall(r"\d+", p.stem)[0])
        if frm != expect:
            break
        rows = load(p)
        out += rows
        expect = frm + 500
    return out


def wait_for_list():
    while True:
        rows = contiguous_pages()
        oldest = min((r["deal_date"] for r in rows), default="9999")
        done = (DEALS / "_progress.log").exists() and "DONE" in (DEALS / "_progress.log").read_text(encoding="utf-8")
        if oldest[:10] < CUTOFF or done:
            progress(f"list ready: {len(rows)} rows, oldest {oldest}, cutoff {CUTOFF}")
            return rows
        progress(f"waiting for job 1: {len(rows)} rows so far, oldest {oldest}, need < {CUTOFF}")
        time.sleep(120)


def build_sample(rows):
    path = OUT / "sample_lots.csv"
    by_deal = {}
    for r in rows:
        if r["deal_date"][:10] >= CUTOFF:
            by_deal[r["deal_id"]] = r
    by_trade = {}
    for r in sorted(by_deal.values(), key=lambda r: r["deal_date"]):
        by_trade[r["trade_id"]] = r  # latest deal per trade
    if path.exists():
        with path.open(encoding="utf-8-sig") as fh:
            sample = list(csv.DictReader(fh))
        progress(f"reusing existing sample_lots.csv ({len(sample)} lots)")
        return sample, by_trade
    pool = list(by_trade.values())
    pair = Counter((r["customer_inn"], r["provider_inn"]) for r in pool if r["customer_inn"] and r["provider_inn"])
    groups = defaultdict(list)
    for r in pool:
        k = (r["customer_inn"], r["provider_inn"])
        if r["customer_inn"] and r["provider_inn"] and pair[k] >= 2:
            groups[k].append(r)
    prio = []
    for k in sorted(groups, key=lambda k: -pair[k]):
        prio += sorted(groups[k], key=lambda r: r["deal_date"], reverse=True)[:20]
        if len(prio) >= (2 * N) // 3:
            break
    prio = prio[: (2 * N) // 3]
    taken = {r["trade_id"] for r in prio}
    rest = [r for r in pool if r["trade_id"] not in taken]
    rng = random.Random(42)
    base = rng.sample(rest, min(len(rest), N - len(prio)))
    sample = ([{"lot_id": r["trade_id"], "stratum": "repeat_pair", "pair_wins_12m": pair[(r["customer_inn"], r["provider_inn"])]} for r in prio]
              + [{"lot_id": r["trade_id"], "stratum": "baseline",
                  "pair_wins_12m": pair.get((r["customer_inn"], r["provider_inn"]), 0)} for r in base])
    rng.shuffle(sample)
    for s in sample:
        r = by_trade[s["lot_id"]]
        s.update(display_no=r["display_no"], deal_date=r["deal_date"], customer_inn=r["customer_inn"],
                 winner_inn=r["provider_inn"], participants_count=r["participants_count"])
    with path.open("w", newline="", encoding="utf-8-sig") as fh:
        w = csv.DictWriter(fh, fieldnames=list(sample[0]))
        w.writeheader()
        w.writerows(sample)
    progress(f"sample built: pool={len(pool)} lots in 12 months, repeated pairs={len(groups)}, "
             f"repeat_pair={len(prio)}, baseline={len(base)}")
    return sample, by_trade


def main():
    # 0) protocols already cached in the legacy flat layout (from the first feasibility check), if present
    legacy = RAW / "dealslist_1_50.json"
    first50 = {d["trade_id"]: d for d in load(legacy)} if legacy.exists() else {}
    for pdf in sorted(RAW.glob("protocol_*.pdf")):
        tid = int(pdf.stem.replace("protocol_", ""))
        get_trade(tid)
        parse_lot(tid, get_pdf(tid))
    nb, nl, nf = rebuild(first50)
    progress(f"step 0: bids.csv from cached protocols: {nb} bids, {nl} lots, {nf} problems")

    # 1-2) list + sample
    rows = wait_for_list()
    sample, by_trade = build_sample(rows)
    deal_rows = dict(first50)
    for s in sample:
        r = dict(by_trade.get(int(s["lot_id"]), {}))
        r["_stratum"] = s["stratum"]
        deal_rows[int(s["lot_id"])] = r

    # 3) per lot
    t0, done_now = time.time(), 0
    for i, s in enumerate(sample, 1):
        tid = int(s["lot_id"])
        if (PARSED / f"{tid}.json").exists():
            continue
        req0 = http.n_requests
        if get_trade(tid) is None:
            progress(f"lot {tid}: GetTrade failed")
        pdf = get_pdf(tid)
        if pdf:
            parse_lot(tid, pdf)
        if http.n_requests > req0:
            done_now += 1
        if i % 25 == 0 or i == len(sample):
            nb, nl, nf = rebuild(deal_rows)
            per = (time.time() - t0) / max(done_now, 1)
            left = sum(1 for x in sample if not (PARSED / f"{x['lot_id']}.json").exists())
            progress(f"{i}/{len(sample)} lots | parsed lots={nl} bids={nb} problems={nf} | "
                     f"requests={http.n_requests} | ~{per:.1f}s/lot, ETA~{per * left / 60:.0f} min")
    nb, nl, nf = rebuild(deal_rows)
    progress(f"DONE: parsed lots={nl}, bids={nb}, problems={nf}, requests this run={http.n_requests}")


if __name__ == "__main__":
    main()
