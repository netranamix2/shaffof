"""Risk 0-100 from signal points; 'high' only when 2+ layers fire."""
from __future__ import annotations

import pandas as pd

import config

LAYER_ORDER = ["bids", "behavior", "graph", "documents"]
# one layer cannot carry a lot to 'high' on its own: correlated signals of a layer are capped
LAYER_CAP = 45
# equal_prices is shown in the behavior layer (contract) but is read off the same protocol prices as the bid
# screens: two equal bids would otherwise fire low_bid_spread + small_winner_gap + equal_prices and count as
# two independent layers.
EVIDENCE_SOURCE = {"equal_prices": "bids"}


def level_of(risk: int, n_layers: int) -> str:
    if risk >= config.LEVEL_HIGH and n_layers >= config.MIN_LAYERS_HIGH:
        return "high"
    if risk >= config.LEVEL_MEDIUM:
        return "medium"
    return "low"


def score(signals: pd.DataFrame) -> pd.DataFrame:
    """signals: lot_id, layer, code, points -> per lot: risk, level, layers, top_signals."""
    if signals.empty:
        return pd.DataFrame(columns=["lot_id", "risk", "level", "layers", "top_signals"])
    # independence: signals read off the same facts share one cap and count as one layer for the high rule
    src = signals.assign(source=signals["code"].map(EVIDENCE_SOURCE).fillna(signals["layer"]))
    per_src = src.groupby(["lot_id", "source"])["points"].sum().clip(upper=LAYER_CAP).reset_index()
    risk = per_src.groupby("lot_id")["points"].sum().clip(upper=100).astype(int)
    n_src = per_src.groupby("lot_id")["source"].nunique()
    layers = signals.groupby("lot_id")["layer"].apply(lambda s: [x for x in LAYER_ORDER if x in set(s)])
    top = (signals.sort_values("points", ascending=False).groupby("lot_id")["code"]
           .apply(lambda s: list(dict.fromkeys(s))[:3]))
    out = pd.DataFrame({"risk": risk, "layers": layers, "top_signals": top}).reset_index()
    out["n_layers"] = out["lot_id"].map(n_src).astype(int)     # independent layers (see EVIDENCE_SOURCE)
    # one-layer lots stay below the high threshold: the rule is part of the score, not just the label
    one = (out["n_layers"] < config.MIN_LAYERS_HIGH) & (out["risk"] >= config.LEVEL_HIGH)
    out.loc[one, "risk"] = config.LEVEL_HIGH - 1
    out["level"] = [level_of(r, n) for r, n in zip(out["risk"], out["n_layers"])]
    return out


# Signals without a built-in category comparison get one here. near_start_price, few_bidders and
# category_anomaly already compare with the category inside their detectors.
PROTOCOL_CODES = {"bid_model_high", "equal_scores", "low_bid_spread", "small_winner_gap", "cover_bids", "bid_skew",
                  "equal_prices", "fast_submissions", "rotation_in_group", "group_wins_inside", "perennial_loser"}
DEAL_CODES = {"pair_concentration", "customer_lock"}
BASE_RATE_FLOOR = 0.3
# only well-sampled categories: in a thin category a few cartel lots would raise the rate and discount themselves
BASE_RATE_MIN_LOTS = 100


def _pct(x: float) -> str:
    return f"{x * 100:.0f}%"


def adjust_base_rates(signals: pd.DataFrame, lots: pd.DataFrame, bid_lots: set) -> pd.DataFrame:
    """Category base rate: a signal that fires in a large share of its category's lots is how that market
    normally looks (e.g. a few appraisers serving the same customers), so it is worth less there.
    points *= sqrt(overall rate / category rate), floor 0.3, only when the category rate is higher.
    Rates: protocol signals over lots with protocols, deal signals over all lots of the window."""
    if signals.empty:
        return signals
    S = signals.copy()
    key = lots.set_index("lot_id")["norm_key"]
    S["_key"] = S["lot_id"].map(key)
    lots = lots.assign(_bids=lots["lot_id"].isin(bid_lots))
    den_all = lots.groupby("norm_key").size()
    den_bid = lots[lots["_bids"]].groupby("norm_key").size()
    fired = S.drop_duplicates(["lot_id", "code"]).groupby(["code", "_key"]).size()
    factors = {}
    for code in PROTOCOL_CODES | DEAL_CODES:
        if code not in fired.index.get_level_values(0):
            continue
        den = den_bid if code in PROTOCOL_CODES else den_all
        f = fired.loc[code]
        overall = f.sum() / den.sum()
        for k, n in f.items():
            d = den.get(k, 0)
            if d < BASE_RATE_MIN_LOTS:
                continue
            rate = n / d
            if rate > overall:
                factors[(code, k)] = (max(BASE_RATE_FLOOR, (overall / rate) ** 0.5), rate, overall)
    for i, (code, k) in enumerate(zip(S["code"], S["_key"])):
        fx = factors.get((code, k))
        if fx is None:
            continue
        f, rate, overall = fx
        idx = S.index[i]
        before = S.at[idx, "points"]
        S.at[idx, "points"] = max(1, int(round(before * f)))
        if S.at[idx, "points"] == before:           # rounding left the points as they were: say nothing
            continue
        S.at[idx, "reason"] = (f"{S.at[idx, 'reason']}. В этой категории признак встречается в {_pct(rate)} лотов "
                               f"(в среднем {_pct(overall)}), поэтому баллы снижены")
        ev = dict(S.at[idx, "evidence"])
        ev.update({"category_signal_rate": round(float(rate), 4), "overall_signal_rate": round(float(overall), 4),
                   "base_rate_factor": round(float(f), 3)})
        S.at[idx, "evidence"] = ev
    return S.drop(columns="_key")
