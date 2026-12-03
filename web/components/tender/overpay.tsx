"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { CountUp } from "@/components/fx/count-up";
import { fmtMoney } from "@/lib/format";
import type { Tender } from "@/lib/types";

/** Overpay estimate: a neutral range line with the point estimate marked on it. */
export function Overpay({ overpay, compact }: { overpay: NonNullable<Tender["overpay"]>; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const play = inView || !!reduce;
  const [lo, hi] = overpay.range;
  const at = Math.min(100, Math.max(0, ((overpay.uzs - lo) / Math.max(hi - lo, 1)) * 100));

  return (
    <div ref={ref} className="space-y-3">
      <div className="num text-[28px] leading-none tracking-[-0.02em] text-fg">
        <CountUp value={overpay.uzs} format={(n) => fmtMoney(n)} duration={1.4} />
      </div>
      <div className="pt-1">
        <div className="relative h-3">
          <motion.div
            className="absolute inset-x-0 top-1/2 h-px origin-left bg-white/30"
            initial={reduce ? false : { scaleX: 0 }}
            animate={play ? { scaleX: 1 } : {}}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          />
          <span className="absolute left-0 top-0 h-3 w-px bg-white/30" />
          <span className="absolute right-0 top-0 h-3 w-px bg-white/30" />
          <motion.span
            className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg"
            initial={reduce ? false : { left: "0%", opacity: 0 }}
            animate={play ? { left: `${at}%`, opacity: 1 } : {}}
            style={reduce ? { left: `${at}%` } : undefined}
            transition={{ left: { type: "spring", stiffness: 70, damping: 14, delay: 0.4 }, opacity: { delay: 0.4 } }}
          />
        </div>
        <div className="num mt-1.5 flex justify-between text-[14.5px] text-fg-faint">
          <span>{fmtMoney(lo)}</span>
          <span>{fmtMoney(hi)}</span>
        </div>
      </div>
      {!compact && <p className="text-[15.5px] leading-relaxed text-fg-muted">{overpay.explanation}</p>}
    </div>
  );
}
