"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";

const TRAIL = "M3 27 C 8 24, 9 16, 15 15 S 22 10, 23 9";

/**
 * Tracer mark: a dotted trail leading to a dot.
 * On load the trail is "walked" once and the dot lands — the trace finds its target.
 */
export function LogoMark({ className, animate = true }: { className?: string; animate?: boolean }) {
  const reduce = useReducedMotion();
  const play = animate && !reduce;
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 32 32" className={cn("h-7 w-7", className)} aria-hidden="true">
      <defs>
        <mask id={`trail-${uid}`}>
          <motion.path
            d={TRAIL}
            fill="none"
            stroke="#fff"
            strokeWidth="5"
            strokeLinecap="round"
            initial={play ? { pathLength: 0 } : false}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.1, ease: [0.65, 0, 0.35, 1], delay: 0.2 }}
          />
        </mask>
        <radialGradient id={`glow-${uid}`}>
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path
        d={TRAIL}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="0.1 4"
        opacity="0.8"
        mask={`url(#trail-${uid})`}
      />
      <motion.circle
        cx="25.5"
        cy="7"
        r="9"
        fill={`url(#glow-${uid})`}
        initial={play ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.15, duration: 0.6 }}
      />
      <motion.circle
        cx="25.5"
        cy="7"
        r="4"
        fill="#F59E0B"
        initial={play ? { scale: 0 } : false}
        animate={{ scale: 1 }}
        style={{ transformOrigin: "25.5px 7px" }}
        transition={{ delay: 1.05, type: "spring", stiffness: 420, damping: 16 }}
      />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2 text-fg">
      <LogoMark />
      <span className="text-[17px] font-semibold tracking-[-0.02em]">Tracer</span>
    </span>
  );
}
