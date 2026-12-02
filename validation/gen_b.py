"""gen_b: independent synthetic-cartel generator (Hoji). Written from docs/00_API_contract.md section 5 and the
real data in data/processed/ only; it does not read validation/gen_a.py, detectors/, ml/ or scoring/.

!!! VALIDATION ONLY !!!
The output mixes SYNTHETIC cartels into copies of REAL lots, with REAL customers, dates and start prices.
It is not real data and must never be shown or used as such:
  - it is written only to data/synth/gen_b/ (gitignored) and nowhere else;
  - the API, the dossier and the UI must never load anything from data/synth/; they read data/processed/ only;
  - its numbers may appear only as validation metrics (validation/metrics.json, "synthetic_in_real");
  - every synthetic firm is named "SYN ..." and has a fake 9-digit INN starting with 9 (real legal entities
    start with 2 or 3, individuals with 4-6), and every parquet file carries schema metadata
    tracer_synthetic=gen_b, so a loader can refuse it.

What it does
  base: real UZS deals of the last 12 months in 5 category groups (category_groups.parquet; lots.parquet wins),
        plus their real bids where a protocol was parsed. Untouched lots keep their real data (pattern "real":
        not injected, NOT "proven honest").
  cartels (--n-cartels, default 20; 3-6 firms, 6-20 lots each), injected into randomly chosen base lots
  (the lot's real bids are replaced, the deal's winner/contract price/n_bidders are updated):
    rotation         the win rotates through the members in order, with random skips (soft rotation)
    cover_bids       one dominant member wins most lots; the others place cover bids
    partial          1-2 honest outsiders also bid; each undercuts the cartel with p=0.15 (cartel loses ~20-30% of lots)
    single_customer  all lots come from one real customer
    in all patterns: winner bids 0.96-0.995 of the start price, cover bids 3-12% above the winner,
    cartel bids submitted 2-40 minutes apart, 2..k members per lot.
  honest look-alikes (injected=0):
    decoy_single_supplier  one bid, close to the start price
    decoy_narrow_market    1-2 regular winners in a small market, but natural price spread (5-35%) and
                           bids submitted days apart
Output: data/synth/gen_b/deals.parquet, bids.parquet (same schema as data/processed/) and
        labels.csv (lot_id, injected, cartel_id, pattern).

Usage (from repo root): python -X utf8 -m validation.gen_b [--seed 7] [--n-cartels 20]
"""
import argparse
from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq

from ingest.companies import name_norm

REPO = Path(__file__).resolve().parents[1]
PROC = REPO / "data" / "processed"
OUT = REPO / "data" / "synth" / "gen_b"
GROUPS = ["roads", "repair", "design_survey", "construction", "services_consulting"]
PATTERNS = ["rotation", "cover_bids", "partial", "single_customer"]
VAT = 1.12


class Firms:
    """Synthetic firms: 'SYN <kind> NNN MCHJ' with a fake INN 9xxxxxxxx."""

    def __init__(self, rng):
        self.rng, self.n = rng, 0

    def new(self, kind):
        self.n += 1
        return {"name": f"SYN {kind} {self.n:03d} MCHJ", "inn": f"9{self.rng.integers(10**7, 10**8):08d}"}


def load_base():
    d = pd.read_parquet(PROC / "deals.parquet")
    b = pd.read_parquet(PROC / "bids.parquet")
    g = pd.read_parquet(PROC / "category_groups.parquet")
    lots_f = PROC / "lots.parquet"
    if lots_f.exists():  # real GetTrade category groups override the keyword guess
        lg = pd.read_parquet(lots_f, columns=["lot_id", "category_group"]).dropna()
        g = pd.concat([lg, g[~g.lot_id.isin(lg.lot_id)]])
    d = d[(d.deal_date > d.deal_date.max() - pd.Timedelta(days=365)) & (d.currency == "UZS") & (d.start_price > 0)]
    d = d.merge(g, on="lot_id", how="inner")
    d = d[d.category_group.isin(GROUPS)].drop(columns="category_group").drop_duplicates("lot_id")
    return d.reset_index(drop=True), b[b.lot_id.isin(d.lot_id)].reset_index(drop=True)


def bid_rows(lot_id, offers, deal_date, rng, honest_times=False):
    """offers: list of (firm, price_without_vat). Lowest price wins; 2nd is reserve. Returns bid dicts."""
    offers = sorted(offers, key=lambda o: o[1])
    day = pd.Timestamp(deal_date).normalize() - pd.Timedelta(days=int(rng.integers(3, 12)))
    t = day + pd.Timedelta(hours=int(rng.integers(9, 17)), minutes=int(rng.integers(0, 60)))
    rows, best = [], offers[0][1]
    order = rng.permutation(len(offers))  # submission order is not price order
    times = {}
    for i in order:
        times[i] = t
        t = t + (pd.Timedelta(days=int(rng.integers(1, 4)), minutes=int(rng.integers(0, 600))) if honest_times
                 else pd.Timedelta(minutes=int(rng.integers(2, 41))))
    for i, (f, p) in enumerate(offers):
        inn = f["inn"] if i < 2 else None  # protocols show the INN of the winner and the reserve only
        rows.append({
            "lot_id": lot_id, "participant_name": f["name"], "participant_inn": inn,
            "company_key": f"inn:{inn}" if inn else f"name:{name_norm(f['name'])}", "is_individual": False,
            "price_with_vat": round(p * VAT, 2), "price_without_vat": round(p, 2),
            "score": round(100 * best / p, 4), "submitted_at": times[i].floor("min"),
            "is_winner": i == 0, "is_reserve": i == 1, "disqualified": False,
        })
    return rows


def main(seed, n_cartels):
    rng = np.random.default_rng(seed)
    firms = Firms(rng)
    deals, bids = load_base()
    deals = deals.set_index("lot_id", drop=False)
    free = list(rng.permutation(deals.lot_id.values))
    used, new_bids = set(), []
    labels = {int(l): (0, "", "real") for l in deals.lot_id}

    def take(n, customer=None):
        pool = [l for l in free if l not in used and (customer is None or deals.at[l, "customer_inn"] == customer)]
        got = pool[:n]
        used.update(got)
        return got

    def set_deal(lot, rows):
        w = rows[0]
        deals.loc[lot, ["winner_inn", "winner_name", "winner_is_individual", "contract_price", "n_bidders"]] = \
            [w["participant_inn"], w["participant_name"], False, w["price_without_vat"], len(rows)]

    by_cust = deals.groupby("customer_inn").size().sort_values(ascending=False)
    stats = []
    for c in range(1, n_cartels + 1):
        pattern = PATTERNS[(c - 1) % len(PATTERNS)]
        cid = f"B{c:02d}"
        k, n = int(rng.integers(3, 7)), int(rng.integers(6, 21))
        members = [firms.new(f"Kartel-{cid}") for _ in range(k)]
        if pattern == "single_customer":
            cands = [cu for cu, m in by_cust.items() if m >= n + 5 and cu is not None]
            lots = take(n, cands[int(rng.integers(0, min(10, len(cands))))])
        else:
            lots = take(n)
        outsiders = [firms.new("Honest") for _ in range(int(rng.integers(1, 3)))] if pattern == "partial" else []
        dominant, turn, lost = int(rng.integers(0, k)), int(rng.integers(0, k)), 0
        for lot in lots:
            start = float(deals.at[lot, "start_price"])
            if pattern == "rotation":
                turn = (turn + 1 + (rng.random() < 0.25)) % k  # next member, sometimes skipping one
                w = turn
            elif pattern == "cover_bids":
                w = dominant if rng.random() < 0.6 else int(rng.integers(0, k))
            else:
                w = int(rng.integers(0, k))
            others = [i for i in range(k) if i != w]
            covers = list(rng.choice(others, size=int(rng.integers(1, len(others) + 1)), replace=False))
            wp = start * rng.uniform(0.96, 0.995)
            offers = [(members[w], wp)] + [(members[i], wp * rng.uniform(1.03, 1.12)) for i in covers]
            if outsiders:
                for o in outsiders:
                    if rng.random() < 0.15:
                        offers.append((o, wp * rng.uniform(0.85, 0.99)))  # outsider undercuts: cartel loses
                    else:
                        offers.append((o, wp * rng.uniform(1.01, 1.20)))  # less efficient outsider
            rows = bid_rows(lot, offers, deals.at[lot, "deal_date"], rng)
            lost += rows[0]["participant_name"] not in {m["name"] for m in members}
            new_bids += rows
            set_deal(lot, rows)
            labels[int(lot)] = (1, cid, pattern)
        stats.append((cid, pattern, k, len(lots), lost))

    # honest look-alikes
    for lot in take(40):
        f = firms.new("Single")
        rows = bid_rows(lot, [(f, float(deals.at[lot, "start_price"]) * rng.uniform(0.95, 1.0))],
                        deals.at[lot, "deal_date"], rng, honest_times=True)
        new_bids += rows
        set_deal(lot, rows)
        labels[int(lot)] = (0, "", "decoy_single_supplier")
    for m in range(3):
        regulars = [firms.new(f"Market{m + 1}-Leader") for _ in range(int(rng.integers(1, 3)))]
        pool = [firms.new(f"Market{m + 1}-Firm") for _ in range(6)]
        for lot in take(15):
            start = float(deals.at[lot, "start_price"])
            reg = regulars[int(rng.integers(0, len(regulars)))]
            lead = start * rng.uniform(0.82, 0.95)
            rest = rng.choice(len(pool), size=int(rng.integers(1, 4)), replace=False)
            offers = [(reg, lead)] + [(pool[i], lead * rng.uniform(1.05, 1.35)) for i in rest]
            if rng.random() < 0.2:  # sometimes a regular loses
                offers[0] = (reg, lead * rng.uniform(1.05, 1.2))
            rows = bid_rows(lot, offers, deals.at[lot, "deal_date"], rng, honest_times=True)
            new_bids += rows
            set_deal(lot, rows)
            labels[int(lot)] = (0, "", "decoy_narrow_market")

    touched = set(int(l) for l in used)
    out_bids = pd.concat([bids[~bids.lot_id.isin(touched)], pd.DataFrame(new_bids)], ignore_index=True)
    out_bids = out_bids.astype(bids.dtypes.to_dict())[bids.columns]
    out_deals = deals.reset_index(drop=True)
    out_deals["n_bidders"] = out_deals["n_bidders"].astype("Int64")
    lab = pd.DataFrame([(l, *v) for l, v in labels.items()], columns=["lot_id", "injected", "cartel_id", "pattern"])

    OUT.mkdir(parents=True, exist_ok=True)
    for name, df in (("deals", out_deals), ("bids", out_bids)):
        tbl = pa.Table.from_pandas(df, preserve_index=False)
        meta = dict(tbl.schema.metadata or {})
        meta.update({b"tracer_synthetic": b"gen_b", b"tracer_seed": str(seed).encode()})
        pq.write_table(tbl.replace_schema_metadata(meta), OUT / f"{name}.parquet")
    lab.to_csv(OUT / "labels.csv", index=False)

    inj = lab[lab.injected == 1].lot_id
    ratio = out_deals.set_index("lot_id").eval("contract_price / start_price")
    cb = out_bids[out_bids.lot_id.isin(inj)].sort_values(["lot_id", "submitted_at"])
    gaps = cb.groupby("lot_id").submitted_at.diff().dt.total_seconds().div(60).dropna()
    print(f"gen_b seed={seed}: {len(out_deals)} lots ({len(out_bids)} bids) -> {OUT}  [SYNTHETIC, validation only]")
    print(lab.pattern.value_counts().to_string())
    print(f"cartels: {len(stats)}, firms per cartel {min(s[2] for s in stats)}-{max(s[2] for s in stats)}, "
          f"lots per cartel {min(s[3] for s in stats)}-{max(s[3] for s in stats)}, "
          f"partial-cartel lots lost to outsiders: {sum(s[4] for s in stats)}")
    print(f"median contract/start: injected {ratio[inj].median():.3f}, real untouched "
          f"{ratio[lab[lab.pattern == 'real'].lot_id].median():.3f}; cartel submission gaps "
          f"{gaps.min():.0f}-{gaps.max():.0f} min (median {gaps.median():.0f})")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--n-cartels", type=int, default=20)
    a = ap.parse_args()
    main(a.seed, a.n_cartels)
