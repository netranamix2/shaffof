import { fmtPct, plural } from "@/lib/format";
import type { Signal, Tender } from "@/lib/types";

const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const ev = (t: Tender, code: string) => t.signals.find((s) => s.code === code)?.evidence as Signal["evidence"] | undefined;

/** "20 128 146" → "около 20 млн сум". */
function approxMoney(uzs: number) {
  if (uzs >= 1e9) return `около ${(uzs / 1e9).toLocaleString("ru-RU", { maximumFractionDigits: 1 })} млрд сум`;
  if (uzs >= 1e6) return `около ${Math.round(uzs / 1e6).toLocaleString("ru-RU")} млн сум`;
  return `около ${Math.round(uzs / 1e3).toLocaleString("ru-RU")} тыс. сум`;
}

/**
 * Two or three plain sentences on why a lot is suspicious, built only from the case data
 * (signal evidence, group, overpay estimate). Nothing is added that the API did not return.
 */
export function whySentences(t: Tender): string[] {
  const out: string[] = [];

  // 1. Who wins this customer's lots.
  const lock = ev(t, "customer_lock");
  const pair = ev(t, "pair_concentration");
  if (lock && num(lock.group_lots) && num(lock.customer_lots)) {
    const n = t.group?.size;
    const who = n ? `${n} ${plural(n, ["компания", "компании", "компаний"])} одной группы` : "Компании одной группы";
    out.push(`${who} выиграли ${lock.group_lots} из ${lock.customer_lots} закупок этого заказчика.`);
  } else if (pair && num(pair.wins_with_customer) && num(pair.customer_lots)) {
    out.push(`Один поставщик выиграл ${pair.wins_with_customer} из ${pair.customer_lots} закупок этого заказчика.`);
  }

  // 2. How close the bids are (or the price to the start price).
  const spread = ev(t, "low_bid_spread");
  const equal = ev(t, "equal_prices");
  const near = ev(t, "near_start_price");
  if (spread && num(spread.cv) && num(spread.category_median_cv)) {
    out.push(`Цены участников отличаются всего на ${fmtPct(spread.cv, 1)}, а обычно в этой категории — на ${fmtPct(spread.category_median_cv, 1)}.`);
  } else if (equal && num(equal.min_price_diff)) {
    out.push(`Цены двух участников совпадают с точностью до ${fmtPct(equal.min_price_diff, 2)}.`);
  } else if (near && num(near.winner_to_start) && num(near.category_median)) {
    out.push(`Победитель взял ${fmtPct(near.winner_to_start, 1)} стартовой цены, а обычно в этой категории — ${fmtPct(near.category_median, 0)}.`);
  }
  if (out.length < 2 && near && num(near.winner_to_start) && num(near.category_median) && !out.some((s) => s.includes("стартовой"))) {
    out.push(`Победитель взял ${fmtPct(near.winner_to_start, 1)} стартовой цены, а обычно в этой категории — ${fmtPct(near.category_median, 0)}.`);
  }
  if (out.length < 2 && t.group && num(t.group.wins_inside) && t.group.wins_inside >= 0.8) {
    out.push(`В совместных торгах группы победа в ${fmtPct(t.group.wins_inside, 0)} случаев остаётся внутри неё.`);
  }

  // 3. What it may have cost.
  if (t.overpay && t.overpay.uzs > 0) out.push(`Возможная переплата — ${approxMoney(t.overpay.uzs)}.`);

  // Fallback: the reasons of the two strongest signals as given by the backend.
  if (!out.length) {
    out.push(...[...t.signals].sort((a, b) => b.points - a.points).slice(0, 2).map((s) => s.reason.replace(/\.?$/, ".")));
  }
  return out.slice(0, 3);
}
