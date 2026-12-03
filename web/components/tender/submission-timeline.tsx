"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { fmtDateTime, fmtInterval } from "@/lib/format";
import type { Bid } from "@/lib/types";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Submissions in order. Steps are evenly spaced (not to scale); the time between
 * neighbours is written on the step, amber when suspiciously close.
 */
export function SubmissionTimeline({
  bids,
  fastMinutes,
  highlight,
}: {
  bids: Bid[];
  fastMinutes: number;
  highlight?: Set<string> | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const reduce = useReducedMotion();
  const play = inView || !!reduce;

  const sorted = [...bids]
    .filter((b) => b.submitted_at)
    .sort((a, b) => a.submitted_at!.localeCompare(b.submitted_at!));
  if (sorted.length < 2) return null;
  const n = sorted.length;
  const pos = (i: number) => 14 + (i * 72) / (n - 1);
  const dim = (k: string) => !!highlight && !highlight.has(k);

  return (
    <div ref={ref} className="relative h-[96px]">
      <motion.div
        className="absolute left-[14%] right-[14%] top-6 h-px origin-left bg-white/20"
        initial={reduce ? false : { scaleX: 0 }}
        animate={play ? { scaleX: 1 } : {}}
        transition={{ duration: 0.8, ease: EASE }}
      />
      {sorted.map((b, i) => {
        const prev = sorted[i - 1];
        const gap = prev
          ? (new Date(b.submitted_at!).getTime() - new Date(prev.submitted_at!).getTime()) / 60000
          : null;
        const fast = gap != null && gap <= fastMinutes;
        return (
          <div key={b.company.key} className={cn("transition-opacity duration-300", dim(b.company.key) && "opacity-35")}>
            {prev && (
              <motion.div
                className={cn("absolute top-6 h-px -translate-y-1/2", fast ? "h-[2px] bg-amber" : "bg-transparent")}
                style={{ left: `${pos(i - 1)}%`, width: `${pos(i) - pos(i - 1)}%` }}
                initial={reduce ? false : { opacity: 0 }}
                animate={play ? { opacity: 1 } : {}}
                transition={{ delay: 0.45 + i * 0.18, duration: 0.4 }}
              >
                <span
                  className={cn(
                    "num absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[14.5px]",
                    fast ? "text-amber" : "text-fg-faint",
                  )}
                >
                  +{fmtInterval(gap!)}
                </span>
              </motion.div>
            )}
            <motion.span
              className={cn(
                "absolute top-6 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full",
                b.is_winner ? "bg-fg" : "border-2 border-fg-muted bg-[#0a1428]",
              )}
              style={{ left: `${pos(i)}%` }}
              initial={reduce ? false : { opacity: 0 }}
              animate={play ? { opacity: 1 } : {}}
              transition={{ delay: 0.25 + i * 0.18, duration: 0.3 }}
            />
            <div className="absolute top-10 w-28 -translate-x-1/2 text-center" style={{ left: `${pos(i)}%` }}>
              <div className="truncate text-[15.5px] text-fg">{b.company.name}</div>
              <div className="num text-[14.5px] text-fg-faint">{fmtDateTime(b.submitted_at)}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
