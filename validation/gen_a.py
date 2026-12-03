"""gen_a: synthetic cartels injected into a copy of real lots (for tuning weights; final test is Hoji's gen_b).

Each cartel = 3-6 synthetic firms ("SYN ...", fake INN starting with 9) working one category for 1-3 real
customers. Cartel lots copy real lots (customer, date, start price, description) and add typical behavior:
  rotation of winners, cover bids 1-10% above the winner, price near the start price,
  submissions minutes apart, partial participation of honest real firms, and an incomplete cartel
  (rotation_gaps) that takes turns but loses ~40% of its lots to cheaper honest outsiders.
Validation only: written to data/synth/gen_a/ with parquet metadata tracer_synthetic=gen_a; the API never reads it.

Usage: python -m validation.gen_a [--seed 1] [--cartels 30]
"""
from __future__ import annotations

import argparse
import json

import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq

import config

OUT = config.DATA / "synth" / "gen_a"
CATEGORIES = ["building_materials", "food", "repair", "equipment", "it_electronics", "furniture"]
PATTERNS = ["rotation", "cover", "near_start", "fast_submit", "mixed_honest", "rotation_gaps"]


def _write(df: pd.DataFrame, path):
    t = pa.Table.from_pandas(df, preserve_index=False)
    t = t.replace_schema_metadata({**(t.schema.metadata or {}), b"tracer_synthetic": b"gen_a"})
    pq.write_table(t, path)


def generate(seed: int = 1, n_cartels: int = 30) -> dict:
    rng = np.random.default_rng(seed)
    deals = pd.read_parquet(config.PROC / "deals.parquet")
    bids = pd.read_parquet(config.PROC / "bids.parquet")
    cg = pd.read_parquet(config.PROC / "category_groups.parquet")
    d = deals.merge(cg, on="lot_id", how="left")
    end = d["deal_date"].max()
    recent = d[(d["deal_date"] >= end - pd.Timedelta(days=360)) & (d["currency"] == "UZS")
               & ~d["winner_is_individual"].astype(bool) & (d["start_price"] > 0)]
    honest_pool = bids[~bids["is_individual"].astype(bool) & bids["participant_inn"].notna()][
        ["participant_name", "participant_inn", "company_key"]].drop_duplicates("company_key")

    new_deals, new_bids, labels = [], [], []
    next_lot = int(deals["lot_id"].max()) + 1_000_000
    next_deal = int(deals["deal_id"].max()) + 1_000_000
    inn_seq = 900_000_001
    for c in range(1, n_cartels + 1):
        cat = CATEGORIES[(c - 1) % len(CATEGORIES)]
        pool = recent[recent["category_group"] == cat]
        custs = pool["customer_inn"].value_counts()
        custs = custs[custs >= 3].index.to_numpy()
        if len(custs) == 0:
            continue
        cust = rng.choice(custs, size=min(len(custs), int(rng.integers(1, 4))), replace=False)
        size = int(rng.integers(3, 7))
        firms = []
        for k in range(size):
            firms.append({"name": f"SYN Cartel{c}-{k + 1} MCHJ", "inn": str(inn_seq)})
            inn_seq += 1
        pattern = PATTERNS[(c - 1) % len(PATTERNS)]
        base = pool[pool["customer_inn"].isin(cust)]
        n_lots = int(rng.integers(5, 13))
        src = base.sample(n=n_lots, replace=len(base) < n_lots, random_state=int(rng.integers(1e9)))
        order = rng.permutation(size)
        for j, (_, r) in enumerate(src.iterrows()):
            winner = firms[order[j % size]]                         # rotation
            ratio = rng.uniform(0.975, 0.999) if pattern != "mixed_honest" else rng.uniform(0.93, 0.995)
            if pattern == "cover":
                ratio = rng.uniform(0.95, 0.99)
            start = float(r["start_price"])
            win_p = round(start * ratio, -3)
            n_cov = int(rng.integers(1, min(size, 4)))
            covers = [f for f in firms if f is not winner]
            covers = list(rng.choice(covers, size=min(n_cov, len(covers)), replace=False))
            t0 = pd.Timestamp(r["deal_date"]) - pd.Timedelta(days=int(rng.integers(3, 10)))
            t0 = t0.normalize() + pd.Timedelta(hours=int(rng.integers(9, 17)), minutes=int(rng.integers(0, 60)))
            gap = (lambda: int(rng.integers(1, 12))) if pattern in ("fast_submit", "rotation", "mixed_honest") \
                else (lambda: int(rng.integers(20, 300)))
            lot_id = next_lot
            next_lot += 1
            rows = [(winner["name"], winner["inn"], win_p, True, False, t0)]
            t = t0
            for i, f in enumerate(covers):
                t = t + pd.Timedelta(minutes=gap())
                rows.append((f["name"], f["inn"], round(win_p * (1 + rng.uniform(0.01, 0.10)), -3), False, i == 0, t))
            if pattern == "rotation_gaps" and len(honest_pool) and rng.random() < 0.4:
                # an outsider undercuts the cartel: it wins, the cartel members stay as covers
                h = honest_pool.sample(1, random_state=int(rng.integers(1e9))).iloc[0]
                out_p = round(win_p * rng.uniform(0.85, 0.97), -3)
                rows = [(n, i, p, False, k == 0, ts) for k, (n, i, p, _, _, ts) in enumerate(rows)]
                rows.insert(0, (h["participant_name"], h["participant_inn"], out_p, True, False,
                                t0 - pd.Timedelta(minutes=int(rng.integers(30, 600)))))
                win_p = out_p
                outsider = {"name": h["participant_name"], "inn": h["participant_inn"]}
            else:
                outsider = None
            if pattern == "mixed_honest" and len(honest_pool) and rng.random() < 0.7:
                h = honest_pool.sample(1, random_state=int(rng.integers(1e9))).iloc[0]
                t = t + pd.Timedelta(minutes=int(rng.integers(30, 600)))
                rows.append((h["participant_name"], h["participant_inn"], round(win_p * (1 + rng.uniform(0.05, 0.2)), -3),
                             False, False, t))
            for name, inn, p, is_w, is_r, ts in rows:
                new_bids.append({"lot_id": lot_id, "participant_name": name, "participant_inn": inn,
                                 "company_key": f"inn:{inn}", "is_individual": False, "price_with_vat": p,
                                 "price_without_vat": round(p / 1.12, 0), "score": None, "submitted_at": ts,
                                 "is_winner": is_w, "is_reserve": is_r, "disqualified": False})
            new_deals.append({**r.drop(labels=["category_group"]).to_dict(), "deal_id": next_deal, "lot_id": lot_id,
                              "winner_inn": (outsider or winner)["inn"], "winner_name": (outsider or winner)["name"],
                              "winner_is_individual": False, "contract_price": win_p, "n_bidders": len(rows)})
            next_deal += 1
            labels.append({"lot_id": lot_id, "injected": 1, "cartel_id": f"A{c}", "pattern": pattern})

    D = pd.concat([deals, pd.DataFrame(new_deals)], ignore_index=True)
    D["n_bidders"] = D["n_bidders"].astype("Int64")
    B = pd.concat([bids, pd.DataFrame(new_bids)], ignore_index=True)
    B["submitted_at"] = pd.to_datetime(B["submitted_at"])
    OUT.mkdir(parents=True, exist_ok=True)
    _write(D, OUT / "deals.parquet")
    _write(B, OUT / "bids.parquet")
    lab = pd.DataFrame(labels)
    lab.to_csv(OUT / "labels.csv", index=False)
    info = {"seed": seed, "cartels": int(lab["cartel_id"].nunique()), "injected_lots": int(len(lab)),
            "patterns": lab["pattern"].value_counts().to_dict(), "categories": CATEGORIES}
    (OUT / "info.json").write_text(json.dumps(info, indent=2))
    return info


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--cartels", type=int, default=30)
    a = ap.parse_args()
    print(json.dumps(generate(a.seed, a.cartels), indent=2))
