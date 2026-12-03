"""Layer B: behavior on deals (and submission/price facts from protocols), relative to the category norm."""
from __future__ import annotations

import pandas as pd

import config
from detectors.common import money, num, pct, protocol_ref, signal


def detect(d: pd.DataFrame, norms: pd.DataFrame) -> list[dict]:
    """d: deals in the alert window with pair features, anomaly_pct and (optional) bid screens merged."""
    nm = norms.set_index("norm_key")
    out = []
    for r in d.itertuples(index=False):
        n = nm.loc[r.norm_key]
        cat = n["category"]
        lot = r.lot_id

        # near_start_price: scaled down where near-start prices are normal for the category
        if pd.notna(r.ratio) and r.ratio >= config.NEAR_START_RATIO:
            share = n["share_near_start"]
            scale = (0.35 + 0.65 * (1 - share)) * (1.0 if r.ratio >= 0.995 else 0.75)
            out.append(signal(lot, "behavior", "near_start_price", scale,
                              f"Победитель взял {pct(r.ratio)} от стартовой цены; в категории «{cat}» "
                              f"обычно {pct(n['median_winner_to_start'], 0)}",
                              {"winner_to_start": r.ratio, "category_median": n["median_winner_to_start"],
                               "category_share_near_start": share}))

        # few_bidders
        med_b = n["median_bidders"]
        if pd.notna(r.n_bidders) and r.n_bidders <= 2 and r.n_bidders < med_b:
            out.append(signal(lot, "behavior", "few_bidders", max(0.3, (med_b - r.n_bidders) / med_b),
                              f"Участников: {int(r.n_bidders)}, а в категории обычно {num(med_b, 0)}",
                              {"n_bidders": int(r.n_bidders), "category_median": med_b}))

        # pair_concentration: the same supplier keeps winning this customer's lots in the category
        if (pd.notna(r.pair_lots) and r.pair_lots >= config.PAIR_MIN_LOTS and r.pair_share >= config.PAIR_MIN_SHARE
                and (pd.isna(r.category_median_share) or r.pair_share > r.category_median_share)):
            scale = min(1.0, 0.45 + 0.08 * (r.pair_lots - config.PAIR_MIN_LOTS)) * (0.6 + 0.4 * r.pair_share)
            extra = f", в среднем {pct(r.pair_avg_ratio)} от стартовой" if pd.notna(r.pair_avg_ratio) else ""
            out.append(signal(lot, "behavior", "pair_concentration", scale,
                              f"Этот поставщик выиграл {int(r.pair_lots)} из {int(r.customer_lots)} лотов заказчика "
                              f"в категории за 2 года{extra}; обычно у главного поставщика "
                              f"{pct(r.category_median_share if pd.notna(r.category_median_share) else 0, 0)}",
                              {"wins_with_customer": int(r.pair_lots), "customer_lots": int(r.customer_lots),
                               "pair_share": r.pair_share, "category_median_share": r.category_median_share,
                               "pair_avg_winner_to_start": r.pair_avg_ratio,
                               "pair_total_uzs": r.pair_total_uzs}))

        # fast_submissions (protocol times)
        gap = getattr(r, "min_gap_min", None)
        if gap is not None and pd.notna(gap) and gap <= config.FAST_SUBMIT_MIN:
            out.append(signal(lot, "behavior", "fast_submissions", 1 - 0.6 * gap / config.FAST_SUBMIT_MIN,
                              f"Заявки разных участников поданы с разницей {num(gap, 0)} мин; "
                              f"в категории обычно {num(n['median_min_gap_min'], 0)} мин",
                              {"min_gap_minutes": gap, "category_median_minutes": n["median_min_gap_min"]},
                              [protocol_ref(lot)]))

        # equal_prices (protocol prices without VAT)
        mrd = getattr(r, "min_rel_diff", None)
        if mrd is not None and pd.notna(mrd) and mrd <= config.EQUAL_PRICE_TOL:
            out.append(signal(lot, "behavior", "equal_prices", 1.0,
                              ("Цены двух участников полностью совпадают" if mrd == 0 else
                               f"Цены двух участников совпадают с точностью до {pct(mrd, 2)}"),
                              {"min_price_diff": mrd}, [protocol_ref(lot)]))

        # category_anomaly (IsolationForest within the category group)
        if pd.notna(r.anomaly_pct) and r.anomaly_pct >= 1 - config.ANOMALY_TOP:
            out.append(signal(lot, "behavior", "category_anomaly", 1.0,
                              f"Сделка нетипична для категории «{cat}»: в {pct(1 - r.anomaly_pct, 1)} самых "
                              f"необычных по цене, снижению, числу участников и истории пары "
                              f"(стартовая {money(r.start_price)})",
                              {"anomaly_percentile": r.anomaly_pct, "winner_to_start": r.ratio,
                               "n_bidders": r.n_bidders}))
    return out
