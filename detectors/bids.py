"""Layer A: bid statistics from protocols, each compared with the category norm."""
from __future__ import annotations

import pandas as pd

import config
from detectors.common import money, num, pct, protocol_ref, signal


def detect(s: pd.DataFrame, norms: pd.DataFrame) -> list[dict]:
    """s: per-lot screens with category_group, norm_key and p_collusion columns."""
    nm = norms.set_index("norm_key")
    out = []
    for r in s.itertuples(index=False):
        if r.n_bids < 2 or pd.isna(r.cv):
            continue
        n = nm.loc[r.norm_key] if r.norm_key in nm.index else nm.loc[r.category_group]
        cat = n["category"]
        ref = [protocol_ref(r.lot_id)]

        # bid_model_high: classifier trained on labeled cartels
        if pd.notna(r.p_collusion) and r.p_collusion >= config.BID_MODEL_P:
            out.append(signal(r.lot_id, "bids", "bid_model_high", (r.p_collusion - 0.5) / 0.5,
                              f"Модель, обученная на раскрытых картелях Швейцарии и Японии, оценивает профиль "
                              f"ставок как картельный: вероятность {pct(r.p_collusion, 0)}",
                              {"p_collusion": r.p_collusion, "cv": r.cv, "winner_gap": r.diffp, "n_bids": r.n_bids}, ref))

        # low_bid_spread: cv below absolute threshold and below the category 10th percentile
        q10, med, sd = n["q10_cv"], n["median_cv"], n["std_cv"]
        if r.cv < config.LOW_CV_ABS and (pd.isna(q10) or r.cv <= q10):
            z = (r.cv - med) / sd if sd and sd > 0 else None
            out.append(signal(r.lot_id, "bids", "low_bid_spread", 0.5 + 0.5 * (1 - r.cv / config.LOW_CV_ABS),
                              f"Ставки участников отличаются на {pct(r.cv)}, а в категории «{cat}» обычно на {pct(med)}",
                              {"cv": r.cv, "category_median_cv": med, "z": z, "n_bids": r.n_bids}, ref))

        # small_winner_gap
        gq10, gmed = n["q10_diffp"], n["median_diffp"]
        if r.diffp < config.SMALL_GAP_ABS and (pd.isna(gq10) or r.diffp <= gq10) and r.n_bids >= 2:
            out.append(signal(r.lot_id, "bids", "small_winner_gap", 0.5 + 0.5 * (1 - r.diffp / config.SMALL_GAP_ABS),
                              f"Второе место дороже победителя всего на {pct(r.diffp, 2)}, "
                              f"в категории обычно на {pct(gmed)}",
                              {"winner_gap": r.diffp, "category_median_gap": gmed}, ref))

        # cover_bids: 3+ bids, all losers 0-10% above the winner and clustered (gap to winner >= losers' spread)
        if (r.n_bids >= 3 and r.winner_is_lowest and r.spd <= config.COVER_MAX_ABOVE
                and pd.notna(r.rd) and r.rd >= 1.0):
            out.append(signal(r.lot_id, "bids", "cover_bids", min(1.0, 0.6 + 0.1 * r.rd),
                              f"{r.n_bids - 1} проигравших ставки лежат кучно в пределах {pct(r.spd)} выше победителя: "
                              f"похоже на заявки «для вида»",
                              {"n_bids": r.n_bids, "spread_above_winner": r.spd, "rd": r.rd}, ref))

        # equal_scores: identical technical scores (strongest with an identical price: identical bids)
        n_eq = getattr(r, "eq_score_n", 0)
        if pd.notna(n_eq) and n_eq >= 2:
            if r.eq_score_same_price:
                reason = (f"У {int(n_eq)} участников совпадают и балл ({num(r.eq_score, 5)}), и цена "
                          f"({money(r.eq_score_price)}): заявки идентичны")
            else:
                reason = f"У {int(n_eq)} участников совпадает балл до 4 знаков ({num(r.eq_score, 5)}) при разных ценах"
            out.append(signal(r.lot_id, "bids", "equal_scores", 1.0 if r.eq_score_same_price else 0.7, reason,
                              {"bidders_same_score": int(n_eq), "score": r.eq_score,
                               "same_price": bool(r.eq_score_same_price), "price": r.eq_score_price}, ref))

        # bid_skew: unusual asymmetry for the category (3+ bids)
        if pd.notna(r.skew) and pd.notna(n["std_skew"]) and n["std_skew"] > 0:
            z = (r.skew - n["median_skew"]) / n["std_skew"]
            if abs(z) >= 2:
                out.append(signal(r.lot_id, "bids", "bid_skew", min(1.0, abs(z) / 3),
                                  f"Необычная асимметрия ставок: {num(r.skew, 2)} при медиане категории "
                                  f"{num(n['median_skew'], 2)}",
                                  {"skew": r.skew, "category_median_skew": n["median_skew"], "z": z}, ref))
    return out


def detect_coalitions(C: pd.DataFrame, window_lots: set) -> list[dict]:
    """bid_model_high from the coalition model: a 3-firm group whose bids over its shared lots look like the
    labeled cartels. One signal per lot (the strongest coalition), only for lots in the alert window."""
    if C is None or not len(C) or "p_coalition" not in C:
        return []
    best = {}
    for r in C[C["p_coalition"] >= config.BID_MODEL_P].itertuples(index=False):
        for lot in r.lots:
            if lot in window_lots and (lot not in best or r.p_coalition > best[lot].p_coalition):
                best[lot] = r
    out = []
    for lot, r in best.items():
        out.append(signal(lot, "bids", "bid_model_high", (r.p_coalition - 0.5) / 0.5,
                          f"Три компании подавали заявки вместе в {r.n_tenders} лотах; по профилю их ставок модель, "
                          f"обученная на раскрытых картелях Швейцарии и Японии, оценивает тройку как картель: "
                          f"вероятность {pct(r.p_coalition, 0)}",
                          {"p_coalition": r.p_coalition, "shared_lots": r.n_tenders,
                           "median_cv_pct": r.median3cvbid, "median_winner_gap_pct": r.median3Diffperc,
                           "members": len(r.members), "model": "coalition"},
                          [protocol_ref(lot)] + [{"type": "protocol", "id": str(x), "label": f"Протокол лота {x}"}
                                                 for x in r.lots if x != lot][:4]))
    return out
