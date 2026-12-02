"""Lot details (GetTrade) -> data/raw/etender/details/ -> data/processed/lots.parquet

fetch: GET api/common/GetTrade/<lot_id>/0 for every lot with a deal in the last N days (default 365,
       counted back from the newest deal in deals.parquet), newest first.
       - one file per lot: details/trade_<lot_id>.json, written atomically; existing files are skipped (resume)
       - --seed DIR copies trade_*.json already downloaded elsewhere (no network) before fetching
       - <= 1 request/second, retries (ingest.polite), requests logged to details/_requests.jsonl,
         progress to details/_progress.log, lots that keep failing to details/_failed.txt (retried next run)
build: whatever is cached -> lots.parquet. Can run any time, also while fetch is running.
       lot_id, category, category_group, region, method, financing, items_count, description
       - category: most frequent budget_products[].Category_Name (ties: by total cost)
       - category_group: ingest.categories rule on the category, else on the description
       - region: delivering_region_name, else customer_region_name
       - method: type_name; financing: financing_source; items_count: len(budget_products)
       - description: addon_description, else the first product description

Usage (from repo root):
  python -X utf8 -m ingest.details fetch [--days 365] [--seed DIR] [--part i --parts n]
     (lots that have parsed bids go first; n processes with --part 0..n-1 share the cache, 1 req/s each)
  python -X utf8 -m ingest.details build
"""
import argparse
import json
import shutil
import time
from collections import Counter
from pathlib import Path

import pandas as pd

from ingest.polite import API, Polite, atomic_write

REPO = Path(__file__).resolve().parents[1]
OUT = REPO / "data" / "raw" / "etender" / "details"
PROC = REPO / "data" / "processed"


def progress(msg):
    line = f"{time.strftime('%Y-%m-%dT%H:%M:%S')} {msg}"
    print(line, flush=True)
    with (OUT / "_progress.log").open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def _valid(p):
    try:
        return isinstance(json.loads(p.read_text(encoding="utf-8")), dict)
    except Exception:
        return False


def lot_ids(days):
    """Lots with parsed bids first (any date), then the deals of the last `days` days, newest first."""
    d = pd.read_parquet(PROC / "deals.parquet", columns=["lot_id", "deal_date"])
    d = d[d.deal_date > d.deal_date.max() - pd.Timedelta(days=days)].sort_values("deal_date", ascending=False)
    first = []
    if (PROC / "bids.parquet").exists():
        first = [int(x) for x in pd.read_parquet(PROC / "bids.parquet", columns=["lot_id"]).lot_id.unique()]
    return list(dict.fromkeys(first + [int(x) for x in d.lot_id]))


def fetch(days, seed, part=0, parts=1):
    """parts > 1: this process takes the remaining lots with lot_id % parts == part (order kept), so several
    processes can share the cache; each keeps its own 1 req/s limit and its own request log."""
    OUT.mkdir(parents=True, exist_ok=True)
    ids = lot_ids(days)
    if seed:
        n = 0
        for tid in ids:
            src, dst = Path(seed) / f"trade_{tid}.json", OUT / f"trade_{tid}.json"
            if src.exists() and not dst.exists() and _valid(src):
                shutil.copy2(src, dst)
                n += 1
        progress(f"seeded {n} files from {seed}")
    remaining = [t for t in ids if not (OUT / f"trade_{t}.json").exists()]
    todo = [t for t in remaining if t % parts == part]  # by lot id, so the split never depends on cache timing
    tag = f"[part {part + 1}/{parts}] " if parts > 1 else ""
    progress(f"{tag}start: {len(ids)} lots, {len(ids) - len(remaining)} cached, {len(remaining)} remaining, "
             f"{len(todo)} for this process")
    http = Polite(OUT / (f"_requests_{part}.jsonl" if parts > 1 else "_requests.jsonl"), min_interval=1.0, timeout=120)
    failed, t0 = [], time.time()
    for i, tid in enumerate(todo, 1):
        if (OUT / f"trade_{tid}.json").exists():  # another process got it
            continue
        status, data = http.request("GET", f"{API}/common/GetTrade/{tid}/0")
        ok = False
        if status == 200:
            try:
                ok = isinstance(json.loads(data.decode("utf-8")), dict)
            except ValueError:
                pass
        if ok:
            atomic_write(OUT / f"trade_{tid}.json", data)
        else:
            failed.append(f"{tid}\t{status}")
        if i % 100 == 0 or i == len(todo):
            rate = (time.time() - t0) / i
            progress(f"{tag}{i}/{len(todo)} fetched, failed={len(failed)}, requests={http.n_requests}, "
                     f"~{rate:.2f}s/lot, ETA~{rate * (len(todo) - i) / 60:.0f} min")
    ff = OUT / (f"_failed_{part}.txt" if parts > 1 else "_failed.txt")
    ff.write_text("\n".join(failed) + ("\n" if failed else ""), encoding="utf-8")
    progress(f"{tag}DONE. failed: {len(failed)} (see {ff.name}; re-run fetch to retry)")


def _row(t):
    bp = t.get("budget_products")
    bp = json.loads(bp) if isinstance(bp, str) and bp else (bp or [])
    cnt, cost = Counter(), Counter()
    for p in bp:
        c = (p.get("Category_Name") or "").strip()
        if c:
            cnt[c] += 1
            cost[c] += p.get("Cost") or 0
    category = max(cnt, key=lambda c: (cnt[c], cost[c])) if cnt else None
    first_desc = next(((p.get("Description") or "").strip() for p in bp if (p.get("Description") or "").strip()), None)
    desc = (t.get("addon_description") or "").strip() or first_desc
    return {
        "lot_id": int(t["id"]),
        "category": category,
        "region": (t.get("delivering_region_name") or t.get("customer_region_name") or "").strip() or None,
        "method": (t.get("type_name") or "").strip() or None,
        "financing": (t.get("financing_source") or "").strip() or None,
        "items_count": len(bp),
        "description": desc,
    }


def build():
    from ingest.categories import group_of
    rows, bad = [], 0
    for f in sorted(OUT.glob("trade_*.json")):
        try:
            rows.append(_row(json.loads(f.read_text(encoding="utf-8"))))
        except Exception:
            bad += 1
    df = pd.DataFrame(rows)
    df["category_group"] = [group_of(c) if c else None for c in df.category]
    miss = df.category_group.isna() | (df.category_group == "other")
    df.loc[miss, "category_group"] = [group_of(x) for x in df.loc[miss, "description"]]
    df["items_count"] = df["items_count"].astype("Int64")
    df = df[["lot_id", "category", "category_group", "region", "method", "financing", "items_count", "description"]]
    PROC.mkdir(parents=True, exist_ok=True)
    df.to_parquet(PROC / "lots.parquet", index=False)
    print(f"{len(df)} lots ({bad} unreadable files) -> {PROC / 'lots.parquet'}")
    print(f"  with category: {int(df.category.notna().sum())}, with region: {int(df.region.notna().sum())}, "
          f"category_group 'other': {int((df.category_group == 'other').sum())}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("step", choices=["fetch", "build"])
    ap.add_argument("--days", type=int, default=365)
    ap.add_argument("--seed")
    ap.add_argument("--part", type=int, default=0, help="0-based index of this process")
    ap.add_argument("--parts", type=int, default=1, help="number of processes sharing the cache")
    a = ap.parse_args()
    fetch(a.days, a.seed, a.part, a.parts) if a.step == "fetch" else build()
