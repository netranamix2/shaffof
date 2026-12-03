"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { fmtInt, fmtMoney, fmtPct } from "@/lib/format";
import type { Bid } from "@/lib/types";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;
/** Gaps between neighbouring bids below this share are the evidence (amber). */
const TIGHT_GAP = 0.02;
const LANE = 52;

/**
 * Bid ladder: a price track from the lowest bid to the start price.
 * One lane per participant; dots slide in and settle at their price; the gap to the
 * previous (cheaper) bid is bracketed; the start price is a vertical line.
 * `highlight` dims bidders the hovered exhibit is not about.
 */
export function BidLadder({
  bids,
  startPrice,
  highlight,
}: {
  bids: Bid[];
  startPrice: number;
  highlight?: Set<string> | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const reduce = useReducedMotion();
  const play = inView || !!reduce;

  const rows = [...bids].sort((a, b) => a.price - b.price);
  const prices = rows.map((b) => b.price);
  const lo0 = Math.min(...prices);
  const hi0 = Math.max(startPrice, ...prices);
  const pad = Math.max((hi0 - lo0) * 0.2, startPrice * 0.002);
  const lo = lo0 - pad;
  const hi = hi0 + pad * 0.5;
  const x = (p: number) => ((p - lo) / (hi - lo)) * 100;
  const startX = x(startPrice);
  const settle = (i: number) => (reduce ? 0 : 0.15 + i * 0.14);
  const afterDots = reduce ? 0 : 0.15 + rows.length * 0.14 + 0.3;
  const dim = (k: string) => !!highlight && !highlight.has(k);

  return (
    <div ref={ref} className="grid grid-cols-[minmax(84px,128px)_1fr] gap-x-3 sm:gap-x-5">
      {/* names */}
      <div className="pt-9">
        {rows.map((b) => (
          <div
            key={b.company.key}
            className={cn("flex flex-col justify-center transition-opacity duration-300", dim(b.company.key) && "opacity-35")}
            style={{ height: LANE }}
          >
            <div className={cn("truncate text-[15.5px]", b.is_winner ? "text-fg" : "text-fg-muted")}>{b.company.name}</div>
            <div className="text-[14.5px] text-fg-faint">
              {b.is_winner ? "победитель" : b.is_reserve ? "запасной" : "участник"}
            </div>
          </div>
        ))}
      </div>

      {/* track */}
      <div className="relative pt-9">
        <div
          className="absolute bottom-7 top-6 z-10 border-l border-dashed border-white/45"
          style={{ left: `${startX}%` }}
        >
          <span className="num absolute -top-1 -translate-x-1/2 -translate-y-full whitespace-nowrap text-[14.5px] text-fg-muted">
            старт
          </span>
        </div>

        {rows.map((b, i) => {
          const bx = x(b.price);
          const prev = rows[i - 1];
          const gap = prev ? (b.price - prev.price) / prev.price : null;
          const tight = gap != null && gap < TIGHT_GAP;
          const isDim = dim(b.company.key);
          const isLit = !!highlight && !isDim;
          return (
            <div
              key={b.company.key}
              className={cn("relative transition-opacity duration-300", isDim && "opacity-35")}
              style={{ height: LANE }}
            >
              <div className="absolute inset-x-0 top-1/2 h-px bg-hairline" />

              {prev && (
                <motion.div
                  className="absolute top-[calc(50%-12px)] h-[9px] origin-left"
                  style={{ left: `${x(prev.price)}%`, width: `${bx - x(prev.price)}%` }}
                  initial={reduce ? false : { scaleX: 0, opacity: 0 }}
                  animate={play ? { scaleX: 1, opacity: 1 } : {}}
                  transition={{ duration: 0.5, delay: afterDots + i * 0.1, ease: EASE }}
                >
                  <div
                    className={cn(
                      "absolute inset-0 rounded-t-[2px] border-x border-t",
                      tight ? "border-amber" : "border-white/25",
                    )}
                  />
                  <div
                    className={cn(
                      "num absolute bottom-full left-1/2 mb-0.5 -translate-x-1/2 whitespace-nowrap text-[14.5px]",
                      tight ? "text-amber" : "text-fg-faint",
                    )}
                  >
                    +{fmtPct(gap!, 2)}
                  </div>
                </motion.div>
              )}

              <motion.div
                className="absolute top-1/2 z-20 -translate-x-1/2 -translate-y-1/2"
                initial={reduce ? false : { left: "0%", opacity: 0 }}
                animate={play ? { left: `${bx}%`, opacity: 1 } : {}}
                transition={{
                  left: { type: "spring", stiffness: 90, damping: 16, delay: settle(i) },
                  opacity: { duration: 0.3, delay: settle(i) },
                }}
                style={reduce ? { left: `${bx}%` } : undefined}
                title={`${b.company.name}: ${fmtInt(b.price)} сум (${fmtPct(b.price / startPrice, 2)} от стартовой)`}
              >
                <span
                  className={cn(
                    "block rounded-full transition-all duration-300",
                    b.is_winner ? "h-3.5 w-3.5 bg-fg" : "h-3 w-3 border-2 border-fg-muted bg-[#0a1428]",
                    isLit && "ring-4 ring-white/15",
                  )}
                />
                <span className="num absolute left-1/2 top-full mt-1 hidden -translate-x-1/2 whitespace-nowrap text-[14.5px] text-fg-muted sm:block">
                  {fmtPct(b.price / startPrice, 2)}
                </span>
              </motion.div>
            </div>
          );
        })}

        <div className="relative mt-2 flex h-6 justify-between border-t border-hairline pt-1.5">
          <span className="num text-[14.5px] text-fg-faint">{fmtMoney(lo, "").trim()}</span>
          <span className="num hidden text-[14.5px] text-fg-faint sm:inline">{fmtMoney((lo + hi) / 2, "").trim()}</span>
          <span className="num text-[14.5px] text-fg-faint">{fmtMoney(hi, "").trim()}</span>
        </div>
      </div>
    </div>
  );
}
