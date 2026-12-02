"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { fmtDateTime, fmtInterval } from "@/lib/format";
import type { Bid } from "@/lib/types";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Submissions in order. Steps are evenly spaced (not to scale); the minutes between
 * neighbours are written on the step, amber when they are suspiciously close.
 */
export function SubmissionTimeline({ bids, fastMinutes }: { bids: Bid[]; fastMinutes: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  const reduce = useReducedMotion();
  const play = inView || !!reduce;

  const sorted = [...bids]
    .filter((b) => b.submitted_at)
    .sort((a, b) => a.submitted_at!.localeCompare(b.submitted_at!));
  if (sorted.length < 2) return null;
  const n = sorted.length;
  const pos = (i: number) => (n === 1 ? 50 : 12 + (i * 76) / (n - 1));

  return (
    <div ref={ref} className="relative h-[92px]">
      <motion.div
        className="absolute left-[12%] right-[12%] top-5 h-px origin-left bg-white/15"
        initial={reduce ? false : { scaleX: 0 }}
        animate={play ? { scaleX: 1 } : {}}
        transition={{ duration: 0.9, ease: EASE }}
      />
      {sorted.map((b, i) => {
        const prev = sorted[i - 1];
        const gap = prev
          ? (new Date(b.submitted_at!).getTime() - new Date(prev.submitted_at!).getTime()) / 60000
          : null;
        const fast = gap != null && gap <= fastMinutes;
        return (
          <div key={b.company.key}>
            {prev && (
              <motion.div
                className={cn(
                  "absolute top-5 h-[2px] -translate-y-1/2",
                  fast ? "bg-amber shadow-[0_0_10px_rgba(245,158,11,0.8)]" : "bg-transparent",
                )}
                style={{ left: `${pos(i - 1)}%`, width: `${pos(i) - pos(i - 1)}%` }}
                initial={reduce ? false : { opacity: 0 }}
                animate={play ? { opacity: 1 } : {}}
                transition={{ delay: 0.5 + i * 0.2, duration: 0.4 }}
              >
                <span
                  className={cn(
                    "num absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-1.5 text-[11px]",
                    fast ? "bg-amber/15 font-medium text-amber" : "text-fg-faint",
                  )}
                >
                  +{fmtInterval(gap!)}
                </span>
              </motion.div>
            )}
            <motion.div
              className="absolute top-5 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
              style={{ left: `${pos(i)}%` }}
              initial={reduce ? false : { opacity: 0, scale: 0.4 }}
              animate={play ? { opacity: 1, scale: 1 } : {}}
              transition={{ delay: 0.3 + i * 0.2, type: "spring", stiffness: 380, damping: 20 }}
            >
              <span
                className={cn(
                  "h-2.5 w-2.5 rounded-full ring-4 ring-[#0b1628]",
                  b.is_winner ? "bg-amber" : "bg-fg-muted",
                )}
              />
            </motion.div>
            <div
              className="absolute top-9 w-24 -translate-x-1/2 text-center sm:w-28"
              style={{ left: `${pos(i)}%` }}
            >
              <div className="truncate text-[12px] text-fg">{b.company.name}</div>
              <div className="num text-[10.5px] text-fg-faint">{fmtDateTime(b.submitted_at)}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
