"""Builds contract-shaped responses (docs/00_API_contract.md, section 4) from the store."""
from __future__ import annotations

import json
from collections import deque

import pandas as pd

import config
from api import db
from api.store import Store, clean

TZ = "+05:00"


def _iso(ts) -> str | None:
    if ts is None or pd.isna(ts):
        return None
    return pd.Timestamp(ts).strftime("%Y-%m-%dT%H:%M:%S") + TZ


def _date(ts) -> str | None:
    if ts is None or pd.isna(ts):
        return None
    return pd.Timestamp(ts).strftime("%Y-%m-%d")


def _int(x) -> int:
    x = clean(x)
    return int(round(x)) if x is not None else 0


def _region(x) -> str:
    x = clean(x)
    return x if x else "Не указан"


def _list(x) -> list:
    return list(x) if x is not None and not isinstance(x, str) else []


# ---------------------------------------------------------------- alerts
def alert_item(s: Store, r, mask: bool, fb: dict, new_ids: set | None = None) -> dict:
    return {
        "tender_id": r.lot_id, "date": _date(r.deal_date), "category": r.category_ru, "region": _region(r.region),
        "customer": s.party(r.customer_key, mask, customer=True, name=r.customer_name),
        "winner": s.party(r.winner_key, mask, name=r.winner_name),
        "start_price": _int(r.start_price), "contract_price": _int(r.contract_price),
        "n_bidders": _int(r.n_bidders), "risk": int(r.risk), "level": r.level,
        "layers": _list(r.layers), "top_signals": _list(r.top_signals),
        "overpay_uzs": _int(r.overpay_uzs) if r.level != "low" else 0,
        "group_id": clean(r.group_id), "feedback": fb.get(r.lot_id),
        # first seen in the latest pipeline run that brought new deals (api.db.new_alert_ids)
        "is_new": r.lot_id in (new_ids or ()),
    }


def alerts(s: Store, mask: bool, level=None, category=None, region=None, date_from=None, date_to=None,
           sort="-risk", limit=50, offset=0) -> dict:
    a = s.alert_lots
    if level:
        a = a[a["level"] == level]
    else:
        a = a[a["level"].isin(["high", "medium"])]
    if category:
        a = a[(a["category_ru"] == category) | (a["category_group"] == category)]
    if region:
        a = a[a["region"].fillna("Не указан") == region]
    if date_from:
        a = a[a["deal_date"] >= pd.Timestamp(date_from)]
    if date_to:
        a = a[a["deal_date"] < pd.Timestamp(date_to) + pd.Timedelta(days=1)]
    field = (sort or "-risk").lstrip("-+")
    col = {"risk": "risk", "overpay_uzs": "overpay_uzs", "overpay": "overpay_uzs", "date": "deal_date",
           "start_price": "start_price", "contract_price": "contract_price", "n_bidders": "n_bidders"}.get(field, "risk")
    asc = not (sort or "-risk").startswith("-")
    a = a.sort_values([col, "risk"], ascending=[asc, False], na_position="last")
    fb = db.latest_feedback()
    new_ids = db.new_alert_ids()
    page = a.iloc[offset: offset + limit]
    return {"total": int(len(a)),
            "items": [alert_item(s, r, mask, fb, new_ids) for r in page.itertuples(index=False)]}


# ---------------------------------------------------------------- tender card
def signals_for(s: Store, lot_id: str) -> list[dict]:
    g = s.sig_by_lot.get(lot_id)
    if g is None:
        return []
    g = g.sort_values("points", ascending=False)
    return [{"layer": r.layer, "code": r.code, "points": int(r.points), "reason": r.reason,
             "evidence": json.loads(r.evidence), "refs": json.loads(r.refs)} for r in g.itertuples(index=False)]


def bids_for(s: Store, lot_id: str, mask: bool) -> list[dict]:
    b = s.bids_by_lot.get(lot_id)
    if b is None:
        return []
    b = b[~b["disqualified"].astype(bool) & b["price_with_vat"].notna()]
    b = b.sort_values("price_without_vat")
    return [{"company": s.party(r.company_key, mask, name=r.participant_name),
             "price": _int(r.price_with_vat), "price_no_vat": _int(r.price_without_vat),
             "score": clean(r.score), "submitted_at": _iso(r.submitted_at),
             "is_winner": bool(r.is_winner), "is_reserve": bool(r.is_reserve)} for r in b.itertuples(index=False)]


def group_brief(s: Store, gid) -> dict | None:
    gid = clean(gid)
    if not gid or not len(s.groups) or gid not in s.groups.index:
        return None
    g = s.groups.loc[gid]
    return {"id": gid, "size": int(g["size"]), "rotation": round(float(g["rotation"]), 3),
            "wins_inside": round(float(g["wins_inside"]), 3)}


def tender(s: Store, lot_id: str, mask: bool) -> dict | None:
    if lot_id not in s.lots_idx.index:
        return None
    r = s.lots_idx.loc[lot_id]
    key = r.get("norm_key")
    if not isinstance(key, str) or key not in s.norms.index:
        key = r["category_group"]
    n = s.norms.loc[key] if key in s.norms.index else None
    norms = {"median_winner_to_start": clean(n["median_winner_to_start"]) if n is not None else None,
             "median_bidders": clean(n["median_bidders"]) if n is not None else None,
             "median_cv": clean(n["median_cv"]) if n is not None else None}
    over = None
    if clean(r["overpay_uzs"]) is not None:
        over = {"uzs": _int(r["overpay_uzs"]), "range": [_int(r["overpay_lo"]), _int(r["overpay_hi"])],
                "explanation": r["overpay_explanation"] or ""}
    pair = None
    if clean(r["pair_lots"]) and r["pair_lots"] >= 2:
        pair = {"lots": _int(r["pair_lots"]), "avg_winner_to_start": round(float(r["pair_avg_ratio"]), 4),
                "total_uzs": _int(r["pair_total_uzs"])}
    fb = db.latest_feedback().get(lot_id)
    return {
        "tender_id": lot_id, "portal": "etender", "url": config.LOT_URL.format(lot_id=lot_id),
        "date": _date(r["deal_date"]), "category": r["category_ru"], "region": _region(r["region"]),
        "method": clean(r.get("method")) or "", "financing": clean(r.get("financing")) or "",
        "customer": s.party(r["customer_key"], mask, customer=True, name=r["customer_name"]),
        "winner": s.party(r["winner_key"], mask, name=r["winner_name"]),
        "description": r["raw_category"],
        "start_price": _int(r["start_price"]), "contract_price": _int(r["contract_price"]),
        "currency": r["currency"], "n_bidders": _int(r["n_bidders"]),
        "bids": bids_for(s, lot_id, mask),
        "risk": int(r["risk"]), "level": r["level"], "layers": _list(r["layers"]),
        "signals": signals_for(s, lot_id),
        "category_norms": norms, "overpay": over, "group": group_brief(s, r["group_id"]),
        "pair_history": pair, "dossier_id": db.latest_dossier_id(lot_id), "feedback": fb,
    }


# ---------------------------------------------------------------- groups, graph, companies
def group(s: Store, gid: str, mask: bool) -> dict | None:
    if not len(s.groups) or gid not in s.groups.index:
        return None
    g = s.groups.loc[gid]
    st = s.company_stats
    mem = s.members[s.members["group_id"] == gid]
    members = []
    for k in mem["company_key"]:
        if s.is_individual(k):
            continue
        p = s.party(k, mask)
        p["participations"] = int(st["participations"].get(k, 0))
        p["wins"] = int(st["wins"].get(k, 0))
        members.append(p)
    edges = [{"source": e.source, "target": e.target, "shared_tenders": int(e.shared_tenders)}
             for e in s.group_edges[s.group_edges["group_id"] == gid].itertuples(index=False)
             if not (s.is_individual(e.source) or s.is_individual(e.target))]
    tenders = []
    for lot in g["lots"]:
        b = s.bids_by_lot.get(lot)
        w = b[b["is_winner"].astype(bool)]["company_key"].iloc[0] if b is not None and b["is_winner"].any() else ""
        risk = int(s.lots_idx.loc[lot, "risk"]) if lot in s.lots_idx.index else 0
        date = _date(s.lots_idx.loc[lot, "deal_date"]) if lot in s.lots_idx.index else None
        level = s.lots_idx.loc[lot, "level"] if lot in s.lots_idx.index else "low"
        tenders.append({"tender_id": lot, "winner_key": w, "risk": risk, "level": level, "date": date})
    tenders.sort(key=lambda t: t["date"] or "", reverse=True)
    tc = [{**s.party(c["key"], mask, customer=True), "lots": c["lots"]} for c in g["top_customers"]]
    return {"id": gid, "members": members, "edges": edges, "shared_tenders": int(g["shared_tenders"]),
            "wins_inside": round(float(g["wins_inside"]), 3), "rotation": round(float(g["rotation"]), 3),
            "perennial_losers": [k for k in g["perennial_losers"] if not s.is_individual(k)],
            "top_customers": tc, "tenders": tenders, "overpay_uzs": _int(g.get("overpay_uzs", 0))}


def _flagged(s: Store) -> set:
    a = s.alert_lots
    keys = set(a.loc[a["level"].isin(["high", "medium"]), "winner_key"].dropna())
    hot = set(a.loc[a["level"] == "high", "group_id"].dropna())
    keys |= set(s.members.loc[s.members["group_id"].isin(hot), "company_key"])
    return keys


def graph(s: Store, center: str, depth: int, min_shared: int, mask: bool, max_nodes: int = 150) -> dict | None:
    e = s.graph_edges[s.graph_edges["shared_tenders"] >= max(min_shared, 1)]
    adj: dict[str, list] = {}
    for a, b, w in zip(e["source"], e["target"], e["shared_tenders"]):
        adj.setdefault(a, []).append((b, w))
        adj.setdefault(b, []).append((a, w))
    if center not in adj and center not in s.company_stats.index:
        return None
    seen = {center: 0}
    q = deque([center])
    while q and len(seen) < max_nodes:
        u = q.popleft()
        if seen[u] >= depth:
            continue
        for v, _ in sorted(adj.get(u, []), key=lambda t: -t[1]):
            if v not in seen and not s.is_individual(v):
                seen[v] = seen[u] + 1
                q.append(v)
                if len(seen) >= max_nodes:
                    break
    st, mg, fl = s.company_stats, s.member_groups, _flagged(s)
    nodes = [{"id": k, "name": s.party(k, mask)["name"], "group_id": (mg.get(k) or [None])[0],
              "wins": int(st["wins"].get(k, 0)), "participations": int(st["participations"].get(k, 0)),
              "is_flagged": k in fl} for k in seen]
    edges = [{"source": a, "target": b, "shared_tenders": int(w)} for a, b, w in
             zip(e["source"], e["target"], e["shared_tenders"]) if a in seen and b in seen]
    return {"nodes": nodes, "edges": edges}


def company(s: Store, key: str, mask: bool) -> dict | None:
    if s.is_individual(key):
        return None
    st = s.company_stats
    if key not in st.index and key not in s.companies.index:
        return None
    parts = int(st["participations"].get(key, 0))
    wins = int(st["wins"].get(key, 0))
    inn = key[4:] if key.startswith("inn:") else None
    won = s.deals[s.deals["winner_inn"].astype(str) == inn] if inn else s.deals.iloc[0:0]
    tc = won.groupby("customer_inn").size().sort_values(ascending=False).head(5)
    top_customers = [{**s.party(f"inn:{c}", mask, customer=True), "lots": int(n)} for c, n in tc.items()]
    e = s.graph_edges
    nb = pd.concat([e.loc[e["source"] == key, ["target", "shared_tenders"]].rename(columns={"target": "k"}),
                    e.loc[e["target"] == key, ["source", "shared_tenders"]].rename(columns={"source": "k"})])
    nb = nb[~nb["k"].isin(s.individual)].sort_values("shared_tenders", ascending=False).head(10)
    co = [{**s.party(k, mask), "shared_tenders": int(w)} for k, w in zip(nb["k"], nb["shared_tenders"])]
    lots = set(s.bids.loc[s.bids["company_key"] == key, "lot_id"]) | set(won["lot_id"])
    won_set = set(won["lot_id"]) | set(s.bids.loc[(s.bids["company_key"] == key) & s.bids["is_winner"].astype(bool), "lot_id"])
    dd = s.deals[s.deals["lot_id"].isin(lots)].drop_duplicates("lot_id").set_index("lot_id")["deal_date"]
    tenders = []
    for lot in lots:
        risk = int(s.lots_idx.loc[lot, "risk"]) if lot in s.lots_idx.index else 0
        level = s.lots_idx.loc[lot, "level"] if lot in s.lots_idx.index else "low"
        tenders.append({"tender_id": lot, "date": _date(dd.get(lot)), "is_winner": lot in won_set, "risk": risk,
                        "level": level})
    tenders.sort(key=lambda t: t["date"] or "", reverse=True)
    name = s.party(key, mask)["name"]
    return {"key": key, "name": name, "inn": None if mask else inn, "is_individual": False,
            "participations": parts, "wins": wins, "win_rate": round(wins / parts, 3) if parts else 0.0,
            "groups": s.member_groups.get(key, []), "top_customers": top_customers, "co_bidders": co,
            "tenders": tenders[:100]}


# ---------------------------------------------------------------- dashboard, market, health
def _window_deals(s: Store) -> pd.DataFrame:
    """Deals of the last WINDOW_DAYS before the newest deal: the same definition as real_data in
    validation/metrics.json (deals_last_12m, share_near_start, share_1_2_bidders), so the numbers match."""
    d = pd.to_datetime(s.deals["deal_date"], errors="coerce")
    return s.deals[d >= d.max() - pd.Timedelta(days=config.WINDOW_DAYS)]


def health(s: Store) -> dict:
    return {"status": "ok", "data_until": _date(s.deals["deal_date"].max()), "deals": int(len(s.deals)),
            "protocols_parsed": int(s.bids["lot_id"].nunique()),
            # lots of the alert window with a real GetTrade category (lots.parquet or matched by description)
            "lots_with_category": int(s.lots["category"].notna().sum()) if "category" in s.lots else 0}


def dashboard(s: Store) -> dict:
    w = _window_deals(s)
    a = s.alert_lots
    hm = a[a["level"].isin(["high", "medium"])]
    r = (w["contract_price"] / w["start_price"]).where(w["start_price"] > 0)
    lv = a["level"].value_counts()
    top = (a[a["level"] == "high"].groupby("category_ru").size().sort_values(ascending=False).head(8))
    return {
        "period": {"from": s.summary["window_from"], "to": s.summary["window_to"]},
        "deals": int(len(w)), "tenders_with_bids": int(s.lots["has_bids"].sum()),
        # low = every scored lot of the window below medium (as in metrics.json), not only lots with a signal
        "alerts": {"high": int(lv.get("high", 0)), "medium": int(lv.get("medium", 0)),
                   "low": int((s.lots["level"] == "low").sum())},
        "overpay_total_uzs": _int(hm["overpay_uzs"].sum()),
        "overpay_range_uzs": [_int(hm["overpay_lo"].sum()), _int(hm["overpay_hi"].sum())],
        "share_near_start": round(float((r >= config.NEAR_START_RATIO).mean()), 4),
        "share_1_2_bidders": round(float((w["n_bidders"] <= 2).mean()), 4),
        "top_categories": [{"category": c, "alerts_high": int(n)} for c, n in top.items()],
        # high/medium alerts first seen in the latest pipeline run that brought new deals
        "new_since_last_run": int(hm["lot_id"].isin(db.new_alert_ids()).sum()),
    }


def pipeline_status(s: Store) -> dict:
    """GET /pipeline/status: last run, schedule, sources (no network calls), last 7 runs."""
    from ingest.sources import all_sources
    from pipeline import daily, lifecycle
    runs = db.runs(7)
    last = None
    if runs:
        r = runs[0]
        last = {"started_at": r["started_at"], "finished_at": r["finished_at"], "status": r["status"],
                **{f: int(r[f] or 0) for f in db.RUN_FIELDS}}
    state = daily.load_state()
    portals = s.deals["portal"].value_counts().to_dict() if "portal" in s.deals else {}
    sources = []
    for src in all_sources():
        total = int(portals.get(src.id, 0)) if src.connected else None
        sources.append(src.status(state.get(src.id), total).as_dict())
    return {
        "last_run": last,
        "next_run_at": lifecycle.iso(lifecycle.next_run_at()) if lifecycle.scheduler_enabled() else None,
        "schedule": lifecycle.SCHEDULE_TEXT,
        "sources": sources,
        "history": [{"started_at": r["started_at"], "status": r["status"], "new_deals": int(r["new_deals"] or 0),
                     "new_alerts": int(r["new_alerts"] or 0)} for r in runs],
    }


BUCKETS = [(0, 0.8, "<0.80"), (0.8, 0.9, "0.80-0.90"), (0.9, 0.95, "0.90-0.95"), (0.95, 0.98, "0.95-0.98"),
           (0.98, 10, "0.98-1.00")]


def market(s: Store, mask: bool, category: str | None = None) -> dict:
    L = s.lots
    if category:
        L = L[(L["category_ru"] == category) | (L["category_group"] == category)]
    cats = []
    for g, d in L.groupby("category_group"):
        n = s.norms.loc[g]
        cats.append({"category": n["category"], "deals": int(len(d)),
                     "median_winner_to_start": round(float(d["ratio"].median()), 4),
                     "share_near_start": round(float((d["ratio"] >= config.NEAR_START_RATIO).mean()), 4),
                     "median_bidders": float(d["n_bidders"].median()),
                     "alerts_high": int((d["level"] == "high").sum()),
                     "alerts_medium": int((d["level"] == "medium").sum())})
    cats.sort(key=lambda c: -c["deals"])
    r = L["ratio"].dropna()
    hist = [{"bucket": lab, "share": round(float(((r >= lo) & (r < hi)).mean()), 4) if len(r) else 0}
            for lo, hi, lab in BUCKETS]
    p = L.dropna(subset=["pair_lots"])
    p = p[(p["pair_lots"] >= config.PAIR_MIN_LOTS) & (p["pair_avg_ratio"] >= config.NEAR_START_RATIO)]
    p = p.drop_duplicates(["customer_key", "winner_key", "category_group"]).sort_values(
        ["pair_lots", "pair_total_uzs"], ascending=False).head(10)
    pairs = [{"customer": s.party(x.customer_key, mask, True, x.customer_name)["name"],
              "supplier": s.party(x.winner_key, mask, name=x.winner_name)["name"],
              "customer_key": x.customer_key, "supplier_key": x.winner_key, "category": x.category_ru,
              "lots": int(x.pair_lots), "avg_winner_to_start": round(float(x.pair_avg_ratio), 4)}
             for x in p.itertuples(index=False)]
    return {"categories": cats, "near_start_hist": hist, "top_pairs": pairs}
