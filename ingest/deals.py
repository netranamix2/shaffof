"""Download the FULL etender DealsList (list endpoint only), resume-safe.

- pages of PAGE rows -> data/raw/etender/deals/page_<from>.json (written atomically; an existing valid page is skipped)
- <= 1 request/second, retries with backoff, every request logged to data/raw/etender/deals/_requests.jsonl
- progress lines -> data/raw/etender/deals/_progress.log
- the list is newest-first. New deals arriving during the run push rows down, which causes duplicates
  at page boundaries but never gaps. Dedupe by deal_id downstream. At the end, page 1 is re-fetched
  as page_000001_final.json to catch deals that arrived during the run.

Usage (from the repo root): python -X utf8 -m ingest.deals [data_dir=data] [page_size=500]
"""
import json
import sys
import time
from pathlib import Path

from ingest.polite import API, Polite, atomic_write

REPO = Path(__file__).resolve().parents[1]
_ARGS = sys.argv[1:] if __name__ == "__main__" else []  # importable without argv side effects
BASE = Path(_ARGS[0]).resolve() if len(_ARGS) > 0 else REPO / "data"
PAGE = int(_ARGS[1]) if len(_ARGS) > 1 else 500
OUT = BASE / "raw" / "etender" / "deals"
OUT.mkdir(parents=True, exist_ok=True)
http = Polite(OUT / "_requests.jsonl", min_interval=1.0, timeout=180)


def progress(msg):
    line = f"{time.strftime('%Y-%m-%dT%H:%M:%S')} {msg}"
    print(line, flush=True)
    with (OUT / "_progress.log").open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def valid(path):
    try:
        return isinstance(json.loads(path.read_text(encoding="utf-8")), list)
    except Exception:
        return False


def get_page(frm, name=None):
    path = OUT / (name or f"page_{frm:06d}.json")
    if path.exists() and valid(path):
        return json.loads(path.read_text(encoding="utf-8")), True
    status, data = http.request("POST", f"{API}/common/DealsList", {"From": frm, "To": frm + PAGE - 1, "System_Id": 0})
    if status != 200:
        progress(f"FAILED page from={frm}: status={status}")
        return None, False
    rows = json.loads(data.decode("utf-8"))
    atomic_write(path, data)
    return rows, False


def main():
    first, _ = get_page(1)
    if not first:
        progress("could not fetch first page; stopping")
        return
    total = first[0]["total_count"]
    starts = list(range(1, total + 1, PAGE))
    progress(f"start: total_count={total}, page_size={PAGE}, pages={len(starts)}")
    t0, fetched, failed = time.time(), 0, []
    for i, frm in enumerate(starts, 1):
        rows, cached = get_page(frm)
        if rows is None:
            failed.append(frm)
            continue
        if not cached:
            fetched += 1
        if i % 10 == 0 or i == len(starts):
            rate = (time.time() - t0) / max(fetched, 1)
            eta_min = rate * (len(starts) - i) / 60
            oldest = rows[-1]["deal_date"] if rows else "?"
            progress(f"page {i}/{len(starts)} (from={frm}) oldest deal_date={oldest} "
                     f"fetched_now={fetched} requests={http.n_requests} ETA~{eta_min:.0f} min")
        if not rows:
            progress(f"empty page at from={frm}; stopping early")
            break
    for frm in list(failed):  # one more pass over failures
        rows, _ = get_page(frm)
        if rows is not None:
            failed.remove(frm)
    get_page(1, name="page_000001_final.json")
    progress(f"DONE. failed pages: {failed or 'none'}. requests this run: {http.n_requests}")


if __name__ == "__main__":
    main()
