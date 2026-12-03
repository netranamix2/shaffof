// Presentation helpers for the tender "case file". Pure functions over the contract types:
// which bidders a signal is about, where visuals go, which category norm applies.
import { fmtInt, fmtPct } from "./format";
import type { Bid, Signal, Tender } from "./types";

const ALL = new Set(["low_bid_spread", "bid_model_high", "bid_skew", "equal_prices", "equal_scores", "few_bidders", "category_anomaly", "same_author", "close_creation_time", "same_typos"]);
const WINNER = new Set(["near_start_price", "pair_concentration", "customer_lock", "rotation_in_group", "group_wins_inside"]);
const LOSERS = new Set(["cover_bids", "perennial_loser"]);

/** Company keys a signal points at — used to highlight them on the ladder and in the table. */
export function relatedKeys(s: Signal, bids: Bid[]): Set<string> {
  const byPrice = [...bids].sort((a, b) => a.price - b.price);
  const winner = bids.find((b) => b.is_winner);
  if (ALL.has(s.code)) return new Set(bids.map((b) => b.company.key));
  if (WINNER.has(s.code)) return new Set(winner ? [winner.company.key] : []);
  if (LOSERS.has(s.code)) return new Set(bids.filter((b) => !b.is_winner).map((b) => b.company.key));
  if (s.code === "small_winner_gap") {
    const second = byPrice.find((b) => !b.is_winner);
    return new Set([winner?.company.key, second?.company.key].filter(Boolean) as string[]);
  }
  if (s.code === "fast_submissions") {
    const t = bids.filter((b) => b.submitted_at).sort((a, b) => a.submitted_at!.localeCompare(b.submitted_at!));
    let best: [Bid, Bid] | null = null;
    let min = Infinity;
    for (let i = 1; i < t.length; i++) {
      const d = new Date(t[i].submitted_at!).getTime() - new Date(t[i - 1].submitted_at!).getTime();
      if (d < min) {
        min = d;
        best = [t[i - 1], t[i]];
      }
    }
    return new Set(best ? best.map((b) => b.company.key) : []);
  }
  return new Set(bids.map((b) => b.company.key));
}

export function coefVar(xs: number[]) {
  if (xs.length < 2) return null;
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / (xs.length - 1));
  return sd / mean;
}

export interface NormRow {
  key: "winner_to_start" | "bidders" | "cv";
  label: string;
  here: string;
  norm: string;
  off: boolean;
}

/** The three category-norm comparisons ("here vs usual"). */
export function normRows(d: Tender): NormRow[] {
  // Prefer the backend's cv (evidence of low_bid_spread); fall back to ex-VAT bids.
  const cvSignal = d.signals.find((s) => typeof s.evidence.cv === "number");
  const cv = (cvSignal?.evidence.cv as number | undefined) ?? coefVar(d.bids.map((b) => b.price_no_vat));
  const w2s = d.contract_price / d.start_price;
  return [
    {
      key: "winner_to_start",
      label: "Итоговая / стартовая",
      here: fmtPct(w2s),
      norm: fmtPct(d.category_norms.median_winner_to_start),
      off: w2s > d.category_norms.median_winner_to_start,
    },
    {
      key: "bidders",
      label: "Участников",
      here: fmtInt(d.bids.length),
      norm: fmtInt(d.category_norms.median_bidders),
      off: d.bids.length < d.category_norms.median_bidders,
    },
    {
      key: "cv",
      label: "Разброс ставок",
      here: cv == null ? "—" : fmtPct(cv),
      norm: fmtPct(d.category_norms.median_cv),
      off: cv != null && cv < d.category_norms.median_cv,
    },
  ];
}

/** Which category norm (if any) belongs next to a signal. */
export function normFor(code: string): NormRow["key"] | null {
  if (["low_bid_spread", "bid_model_high", "bid_skew", "small_winner_gap", "cover_bids", "equal_prices"].includes(code)) return "cv";
  if (code === "near_start_price") return "winner_to_start";
  if (code === "few_bidders") return "bidders";
  return null;
}
