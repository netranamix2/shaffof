"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { CountUp } from "@/components/fx/count-up";
import { fmtMoney } from "@/lib/format";
import type { Tender } from "@/lib/types";

/** Overpay estimate: the range fills in, then the point estimate slides into place on it. */
export function Overpay({ overpay }: { overpay: NonNullable<Tender["overpay"]> }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  const reduce = useReducedMotion();
  const play = inView || !!reduce;
  const [lo, hi] = overpay.range;
  const at = Math.min(100, Math.max(0, ((overpay.uzs - lo) / Math.max(hi - lo, 1)) * 100));

  return (
    <div ref={ref} className="space-y-5">
      <div>
        <div className="num text-[38px] font-semibold leading-none tracking-[-0.04em] text-glow">
          <CountUp value={overpay.uzs} format={(n) => fmtMoney(n)} duration={1.6} />
        </div>
        <div className="mt-2 text-[12px] text-fg-faint">оценка, середина диапазона</div>
      </div>
      <div className="pt-2">
        <div className="relative h-2.5">
          <div className="absolute inset-0 rounded-full bg-white/[0.06]" />
          <motion.div
            className="absolute inset-0 origin-left rounded-full bg-gradient-to-r from-amber/20 via-amber/60 to-amber/20"
            initial={reduce ? false : { scaleX: 0 }}
            animate={play ? { scaleX: 1 } : {}}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          />
          <motion.div
            className="absolute top-1/2 h-6 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg shadow-[0_0_14px_3px_rgba(245,158,11,0.75)]"
            initial={reduce ? false : { left: "0%", opacity: 0 }}
            animate={play ? { left: `${at}%`, opacity: 1 } : {}}
            style={reduce ? { left: `${at}%` } : undefined}
            transition={{ left: { type: "spring", stiffness: 70, damping: 14, delay: 0.6 }, opacity: { delay: 0.6 } }}
          />
        </div>
        <div className="num mt-2.5 flex justify-between text-[11px] text-fg-faint">
          <span>{fmtMoney(lo)}</span>
          <span>{fmtMoney(hi)}</span>
        </div>
      </div>
      <p className="text-[13px] leading-relaxed text-fg-muted">{overpay.explanation}</p>
    </div>
  );
}
