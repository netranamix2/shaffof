"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { fmtInt, fmtMoney, fmtPct } from "@/lib/format";
import type { Bid } from "@/lib/types";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;
/** Gaps between neighbouring bids below this share are drawn as evidence (amber). */
const TIGHT_GAP = 0.02;
const LANE = 56; // px per participant lane

/**
 * Bid ladder: a price track from the lowest bid to the start price.
 * Each participant gets a lane; dots slide in and settle at their price,
 * the gap to the previous (cheaper) bid is bracketed, the start price is a glowing line.
 * Tight brackets right under the start line are what collusion looks like.
 */
export function BidLadder({ bids, startPrice }: { bids: Bid[]; startPrice: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-15% 0px" });
  const reduce = useReducedMotion();
  const play = inView || !!reduce;

  const rows = [...bids].sort((a, b) => a.price - b.price);
  const prices = rows.map((b) => b.price);
  const lo0 = Math.min(...prices);
  const hi0 = Math.max(startPrice, ...prices);
  const pad = Math.max((hi0 - lo0) * 0.18, startPrice * 0.002);
  const lo = lo0 - pad;
  const hi = hi0 + pad * 0.6;
  const x = (p: number) => ((p - lo) / (hi - lo)) * 100;
  const startX = x(startPrice);
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4);
  const settle = (i: number) => (reduce ? 0 : 0.2 + i * 0.16);
  const afterDots = reduce ? 0 : 0.2 + rows.length * 0.16 + 0.35;

  return (
    <div ref={ref} className="grid grid-cols-[minmax(88px,140px)_1fr] gap-x-3 sm:gap-x-5">
      {/* names */}
      <div className="pt-12">
        {rows.map((b) => (
          <div key={b.company.key} className="flex flex-col justify-center" style={{ height: LANE }}>
            <div className={cn("truncate text-[13px]", b.is_winner ? "font-medium text-fg" : "text-fg-muted")}>
              {b.company.name}
            </div>
            <div className="text-[10px] uppercase tracking-[0.14em] text-fg-faint">
              {b.is_winner ? "победитель" : b.is_reserve ? "запасной" : "участник"}
            </div>
          </div>
        ))}
      </div>

      {/* track */}
      <div className="relative pt-12">
        {/* start price: glowing vertical line */}
        <motion.div
          className="absolute bottom-6 top-6 z-10 w-px"
          style={{ left: `${startX}%` }}
          initial={reduce ? false : { opacity: 0, scaleY: 0 }}
          animate={play ? { opacity: 1, scaleY: 1 } : {}}
          transition={{ duration: 0.8, ease: EASE }}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-amber via-amber/70 to-amber/10 shadow-[0_0_14px_2px_rgba(245,158,11,0.55)]" />
          <div className="num absolute -top-0.5 left-1/2 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-amber/40 bg-[#1a1408]/80 px-1.5 py-0.5 text-[10px] text-amber backdrop-blur">
            старт {fmtMoney(startPrice)}
          </div>
        </motion.div>

        {rows.map((b, i) => {
          const bx = x(b.price);
          const prev = rows[i - 1];
          const gap = prev ? (b.price - prev.price) / prev.price : null;
          const tight = gap != null && gap < TIGHT_GAP;
          return (
            <div key={b.company.key} className="relative" style={{ height: LANE }}>
              {/* lane rail */}
              <div className="absolute inset-x-0 top-1/2 h-px bg-white/[0.07]" />

              {/* gap bracket to the previous (cheaper) bid */}
              {prev && (
                <motion.div
                  className="absolute top-[calc(50%-14px)] h-[10px] origin-left"
                  style={{ left: `${x(prev.price)}%`, width: `${bx - x(prev.price)}%` }}
                  initial={reduce ? false : { scaleX: 0, opacity: 0 }}
                  animate={play ? { scaleX: 1, opacity: 1 } : {}}
                  transition={{ duration: 0.5, delay: afterDots + i * 0.12, ease: EASE }}
                >
                  <div
                    className={cn(
                      "absolute inset-x-0 bottom-0 h-full rounded-t-[3px] border-x border-t",
                      tight ? "border-amber/80 bg-amber/10" : "border-white/20",
                    )}
                  />
                  <div
                    className={cn(
                      "num absolute bottom-full left-1/2 mb-0.5 -translate-x-1/2 whitespace-nowrap text-[10.5px]",
                      tight ? "text-amber" : "text-fg-faint",
                    )}
                  >
                    +{fmtPct(gap!, 2)}
                  </div>
                </motion.div>
              )}

              {/* participant dot */}
              <motion.div
                className="absolute top-1/2 z-20 -translate-x-1/2 -translate-y-1/2"
                initial={reduce ? false : { left: "0%", opacity: 0 }}
                animate={play ? { left: `${bx}%`, opacity: 1 } : {}}
                transition={{
                  left: { type: "spring", stiffness: 90, damping: 15, delay: settle(i) },
                  opacity: { duration: 0.3, delay: settle(i) },
                }}
                style={reduce ? { left: `${bx}%` } : undefined}
                title={`${b.company.name}: ${fmtInt(b.price)} сум (${fmtPct(b.price / startPrice, 2)} от стартовой)`}
              >
                <span
                  className={cn(
                    "block rounded-full",
                    b.is_winner
                      ? "h-4 w-4 bg-amber shadow-[0_0_0_4px_rgba(245,158,11,0.18),0_0_18px_3px_rgba(245,158,11,0.65)]"
                      : b.is_reserve
                        ? "h-3 w-3 bg-fg shadow-[0_0_12px_rgba(232,238,247,0.45)]"
                        : "h-3 w-3 bg-fg-muted",
                  )}
                />
                <span className="num absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap text-[10.5px] text-fg-muted">
                  {fmtPct(b.price / startPrice, 2)}
                </span>
              </motion.div>
            </div>
          );
        })}

        {/* axis */}
        <div className="relative mt-1 h-6 border-t border-white/[0.08]">
          {ticks.map((v, i) => (
            <span
              key={v}
              className={cn(
                "num absolute top-1.5 -translate-x-1/2 whitespace-nowrap text-[10px] text-fg-faint",
                i % 2 === 1 && "hidden sm:block",
              )}
              style={{ left: `${x(v)}%` }}
            >
              {fmtMoney(v, "").trim()}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
