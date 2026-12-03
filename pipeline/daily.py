"""Daily incremental update: new deals -> lot details + protocols -> processed tables -> full re-score.

  python -X utf8 -m pipeline.daily [--since YYYY-MM-DD] [--limit N] [--dry-run] [--no-retrain]

For every connected source (ingest/sources/): deals newer than the last synced date (state in
data/processed/pipeline_state.json, 2-day overlap, de-duplicated by deal_id), then GetTrade details and the
protocol for the new lots only (cached on disk, <= 1 request/second). Lots that failed on the network are kept
as `pending_lots` and retried on the next run.

Atomic: all tables are built in data/processed/.staging_<run>/ and scored there (scoring.build.run); only when
everything succeeded are the files moved into place (os.replace) and scored/ swapped. A failed run leaves the
existing data untouched. Never reads validation/ data and never writes validation/metrics.json.

Every run is recorded in SQLite (pipeline_runs); alerts get first_seen_at (alerts_seen) so the API can mark
new cases. Re-running right away finds 0 new deals and skips re-scoring.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import shutil
import sys
import time
import traceback

import pandas as pd

import config
from api import db
from ingest import build_bids
from ingest.categories import group_of
from ingest.sources import connected_sources
from pipeline import lifecycle

PROC = config.PROC
STATE = PROC / "pipeline_state.json"
LOCK = PROC / ".pipeline.lock"
LOG = config.DATA / "reports" / "pipeline.log"
OVERLAP_DAYS = 2
LOCK_STALE_S = 3 * 3600
TABLES = ["deals.parquet", "lots.parquet", "category_groups.parquet", "bids.parquet", "companies.parquet",
          "parse_failures.csv"]


def log(msg: str) -> None:
    line = f"{time.strftime('%Y-%m-%dT%H:%M:%S')} {msg}"
    print(line, flush=True)
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


# ---------------------------------------------------------------- lock + state
def _lock() -> None:
    if LOCK.exists() and time.time() - LOCK.stat().st_mtime > LOCK_STALE_S:
        LOCK.unlink(missing_ok=True)
    try:
        fd = os.open(LOCK, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError:
        raise SystemExit(f"another pipeline run holds {LOCK}; exiting")
    os.write(fd, f"{os.getpid()} {time.strftime('%Y-%m-%dT%H:%M:%S')}".encode())
    os.close(fd)


def _write_atomic(path, text: str) -> None:
    tmp = path.with_name(path.name + ".part")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, path)


def load_state() -> dict:
    if STATE.exists():
        return json.loads(STATE.read_text(encoding="utf-8"))
    return {}


def _since(st: dict, deals: pd.DataFrame, source_id: str) -> dt.date:
    base = st.get("last_deal_date")
    if not base:
        d = deals.loc[deals["portal"] == source_id, "deal_date"]
        base = d.max() if len(d) else pd.Timestamp.now() - pd.Timedelta(days=7)
    return (pd.Timestamp(base) - pd.Timedelta(days=OVERLAP_DAYS)).date()


# ---------------------------------------------------------------- staging
def _stage(staging, deals_old, collected) -> dict:
    """Builds every processed table with the new rows into `staging`. Returns small stats."""
    new_d = [c["deals"] for c in collected if len(c["deals"])]
    deals = pd.concat([deals_old] + new_d, ignore_index=True) if new_d else deals_old.copy()
    deals = deals.drop_duplicates("deal_id", keep="last").sort_values("deal_date", ascending=False)
    deals = deals.reset_index(drop=True)

    lots_old = pd.read_parquet(PROC / "lots.parquet")
    lot_rows = [r for c in collected for r in c["lots"]]
    lots = lots_old
    if lot_rows:
        nl = pd.DataFrame(lot_rows)[list(lots_old.columns)]
        nl["lot_id"] = nl["lot_id"].astype("int64")
        nl["items_count"] = nl["items_count"].astype("Int64")
        lots = pd.concat([lots_old[~lots_old["lot_id"].isin(set(nl["lot_id"]))], nl], ignore_index=True)

    cg_old = pd.read_parquet(PROC / "category_groups.parquet")
    cg = cg_old
    if new_d:
        nd = pd.concat(new_d).sort_values("deal_date").drop_duplicates("lot_id", keep="last")
        ncg = pd.DataFrame({"lot_id": nd["lot_id"].astype("int64").values,
                            "category_group": [group_of(x) for x in nd["raw_category"]]})
        cg = pd.concat([cg_old[~cg_old["lot_id"].isin(set(ncg["lot_id"]))], ncg], ignore_index=True)

    protos = [p for c in collected for p in c["protocols"]]
    handled = {int(p.lot_id) for p in protos}
    parsed = {int(p.lot_id) for p in protos if p.rows}
    bids_old = pd.read_parquet(PROC / "bids.parquet").drop(columns=["company_key"])
    b = bids_old[~bids_old["lot_id"].isin(parsed)]
    rows = [r for p in protos for r in p.rows]
    if rows:
        nb, _ = build_bids.normalize(rows)
        nb["lot_id"] = nb["lot_id"].astype("int64")
        b = pd.concat([b, nb[[c for c in bids_old.columns]]], ignore_index=True)
    b, comp, dropped = build_bids.assign_keys(b, deals[["winner_name", "winner_inn"]])

    pf_path = PROC / "parse_failures.csv"
    pf = pd.read_csv(pf_path, dtype=str, encoding="utf-8-sig") if pf_path.exists() else \
        pd.DataFrame(columns=["lot_id", "reason"])
    pf = pf[~pf["lot_id"].astype(str).isin({str(x) for x in handled})]
    newf = pd.DataFrame([{"lot_id": str(p.lot_id), "reason": p.problem} for p in protos if p.problem],
                        columns=["lot_id", "reason"])
    pf = pd.concat([pf, newf], ignore_index=True)

    staging.mkdir(parents=True, exist_ok=True)
    deals.to_parquet(staging / "deals.parquet", index=False)
    lots.to_parquet(staging / "lots.parquet", index=False)
    cg.to_parquet(staging / "category_groups.parquet", index=False)
    b.to_parquet(staging / "bids.parquet", index=False)
    comp.to_parquet(staging / "companies.parquet", index=False)
    pf.to_csv(staging / "parse_failures.csv", index=False, encoding="utf-8-sig")
    return {"deals": len(deals), "bid_rows": len(b), "bid_lots": int(b["lot_id"].nunique()),
            "companies": len(comp), "dropped_bid_rows": dropped}


def _commit(staging) -> None:
    """Move staged tables into data/processed and swap scored/ (rename-based; the old dir is restored on error)."""
    for name in TABLES:
        os.replace(staging / name, PROC / name)
    old = PROC / f".scored_old_{int(time.time())}"
    os.replace(config.OUT, old)
    try:
        os.replace(staging / "scored", config.OUT)
    except OSError:
        os.replace(old, config.OUT)
        raise
    shutil.rmtree(old, ignore_errors=True)


def _alerts(lots_path) -> list[tuple[str, str]]:
    L = pd.read_parquet(lots_path, columns=["lot_id", "level"])
    L = L[L["level"].isin(["high", "medium"])]
    return [(str(l), lv) for l, lv in zip(L["lot_id"], L["level"])]


def _seed_seen() -> None:
    """First pipeline run ever: alerts already on screen are the baseline (not 'new')."""
    if db.seen_alert_ids() or not (config.OUT / "lots.parquet").exists():
        return
    t = dt.datetime.fromtimestamp((config.OUT / "lots.parquet").stat().st_mtime, lifecycle.TZ)
    db.add_seen_alerts(_alerts(config.OUT / "lots.parquet"), 0, lifecycle.iso(t))


# ---------------------------------------------------------------- run
def run(since: dt.date | None = None, limit: int | None = None, dry_run: bool = False,
        retrain: bool = True) -> dict:
    t0 = time.time()
    _lock()
    run_id, staging = None, None
    counts = dict.fromkeys(db.RUN_FIELDS, 0)
    src_res: dict = {}
    status, error, timings = "failed", None, {}
    try:
        if not dry_run:
            db.fail_stale_runs("прервано: процесс остановлен до завершения")
            run_id = db.start_run({"since": str(since) if since else None, "limit": limit})
        log(f"run {run_id or 'dry-run'}: since={since or 'state'}, limit={limit}")
        state = load_state()
        deals_old = pd.read_parquet(PROC / "deals.parquet")
        known = set(deals_old["deal_id"].astype("int64"))
        collected = []
        t_fetch = time.time()
        for src in connected_sources():
            st = state.setdefault(src.id, {})
            r = {"status": "ok", "new_deals": 0, "new_protocols": 0, "parse_failures": 0, "retry_lots": 0,
                 "requests": 0, "error": None}
            src_res[src.id] = r
            req0 = getattr(src, "n_requests", 0)
            try:
                s_since = since or _since(st, deals_old, src.id)
                d = src.fetch_deals(s_since, log=log)
                d = d[~d["deal_id"].isin(known)].drop_duplicates("deal_id", keep="last")
                d = d.sort_values("deal_date", kind="stable")
                if limit:
                    d = d.head(limit)
                pending = [int(x) for x in st.get("pending_lots", [])]
                lot_ids = list(dict.fromkeys([int(x) for x in d["lot_id"]] + pending))
                r["new_deals"] = int(len(d))
                log(f"{src.id}: since {s_since}: {len(d)} new deals, {len(lot_ids)} lots to fetch "
                    f"({len(pending)} pending from earlier runs)")
                if dry_run:
                    r["lots_to_fetch"] = len(lot_ids)
                    continue
                lots, protos, retry = [], [], []
                for i, lid in enumerate(lot_ids, 1):
                    det = src.fetch_lot_details(lid)
                    if det and det.get("_retry"):
                        retry.append(lid)
                        continue
                    if det:
                        lots.append(det)
                    pr = src.fetch_protocol(lid)
                    if pr.retry:
                        retry.append(lid)
                        continue
                    protos.append(pr)
                    if i % 25 == 0 or i == len(lot_ids):
                        log(f"  {src.id}: {i}/{len(lot_ids)} lots, requests {getattr(src, 'n_requests', 0) - req0}")
                r["new_protocols"] = sum(1 for p in protos if p.rows)
                r["parse_failures"] = sum(1 for p in protos if p.problem)
                r["retry_lots"] = len(set(retry))
                if retry:
                    r["status"] = "partial"
                collected.append({"source": src, "deals": d, "lots": lots, "protocols": protos,
                                  "retry": sorted(set(retry))})
            except Exception as e:  # one source failing must not stop the others
                r["status"], r["error"] = "failed", f"{type(e).__name__}: {e}"[:500]
                log(f"{src.id}: FAILED {r['error']}")
            r["requests"] = getattr(src, "n_requests", 0) - req0
        timings["fetch_s"] = round(time.time() - t_fetch, 1)
        for f in ("new_deals", "new_protocols", "parse_failures"):
            counts[f] = sum(v[f] for v in src_res.values())

        if dry_run:
            status = "dry_run"
            return {"status": status, **counts, "sources": src_res, "timings": timings}

        retrained = False
        if retrain and lifecycle.retrain_due():
            log("retrain due (monthly or 50+ new investigator marks): ml.retrain")
            from ml import retrain as rt
            rt.main(rescore=False)
            lifecycle.current_version(f"Переобучение на отметках инспекторов (запуск {run_id})")
            retrained = True

        changed = any(len(c["deals"]) or c["lots"] or c["protocols"] for c in collected)
        if changed or retrained:
            staging = PROC / f".staging_{run_id}"
            shutil.rmtree(staging, ignore_errors=True)
            t = time.time()
            stats = _stage(staging, deals_old, collected)
            timings["stage_s"] = round(time.time() - t, 1)
            log(f"staged: {stats}")
            t = time.time()
            from scoring.build import run as score
            score(staging, staging / "scored", verbose=False)
            timings["rescore_s"] = round(time.time() - t, 1)
            log(f"full re-score in {timings['rescore_s']} s")
            _seed_seen()
            seen = db.seen_alert_ids()
            new = [(l, lv) for l, lv in _alerts(staging / "scored" / "lots.parquet") if l not in seen]
            _commit(staging)
            db.add_seen_alerts(new, run_id)
            counts["new_alerts"] = len(new)
            counts["new_high_risk"] = sum(lv == "high" for _, lv in new)
        else:
            log("nothing new: data and scores unchanged")

        for c in collected:     # state moves only after the data is committed
            st = state[c["source"].id]
            if len(c["deals"]):
                last = pd.Timestamp(c["deals"]["deal_date"].max())
                prev = pd.Timestamp(st["last_deal_date"]) if st.get("last_deal_date") else last
                st["last_deal_date"] = max(last, prev).isoformat()
            elif not st.get("last_deal_date"):
                d = deals_old.loc[deals_old["portal"] == c["source"].id, "deal_date"]
                if len(d):
                    st["last_deal_date"] = pd.Timestamp(d.max()).isoformat()
            st["last_sync_at"] = db.now_iso()
            st["pending_lots"] = c["retry"]
        _write_atomic(STATE, json.dumps(state, ensure_ascii=False, indent=2))

        states = [v["status"] for v in src_res.values()]
        status = ("failed" if states and all(s == "failed" for s in states)
                  else "partial" if any(s != "ok" for s in states) else "ok")
        error = "; ".join(f"{k}: {v['error']}" for k, v in src_res.items() if v["error"]) or None
    except SystemExit:
        raise
    except Exception:
        status, error = "failed", traceback.format_exc()[-2000:]
        log(f"FAILED:\n{error}")
    finally:
        timings["total_s"] = round(time.time() - t0, 1)
        if run_id is not None:
            db.finish_run(run_id, status, counts, {**src_res, "_timings": timings}, error, time.time() - t0)
        if staging is not None:
            shutil.rmtree(staging, ignore_errors=True)
        LOCK.unlink(missing_ok=True)
    res = {"run_id": run_id, "status": status, **counts, "sources": src_res, "timings": timings, "error": error}
    log(f"done: {json.dumps({k: v for k, v in res.items() if k != 'error'}, ensure_ascii=False)}")
    return res


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Shaffof daily incremental update")
    ap.add_argument("--since", type=dt.date.fromisoformat, help="fetch deals from this date (YYYY-MM-DD)")
    ap.add_argument("--limit", type=int, help="process at most N new deals (quick tests)")
    ap.add_argument("--dry-run", action="store_true", help="list new deals only; no details, protocols or writes")
    ap.add_argument("--no-retrain", action="store_true", help="skip the retrain-if-due step")
    a = ap.parse_args(argv)
    res = run(a.since, a.limit, a.dry_run, retrain=not a.no_retrain)
    return 0 if res["status"] in ("ok", "partial", "dry_run") else 1


if __name__ == "__main__":
    sys.exit(main())
