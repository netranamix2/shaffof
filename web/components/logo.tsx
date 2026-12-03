"use client";

import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

// Geometry of the mark (32×32): a magnifier whose lens is a network ring.
// Three companies sit on the ring; the edges between them close into a cartel triangle,
// one node (the winner) is amber.
const C = { x: 13.5, y: 13.5, r: 9.5 };
const NODES = [
  { x: 13.5, y: 4 }, // top
  { x: 5.3, y: 18.25 }, // lower left
  { x: 23, y: 13.5 }, // right: the amber one
];
const EDGES = [
  [0, 1],
  [1, 2],
  [2, 0],
] as const;

/**
 * Shaffof mark. On load the cartel triangle is drawn inside the lens and the amber node lands.
 * `animate={false}` renders the final state (footer, favicon-like uses).
 */
export function LogoMark({ className, animate = true }: { className?: string; animate?: boolean }) {
  const reduce = useReducedMotion();
  const play = animate && !reduce;
  return (
    <svg viewBox="0 0 32 32" className={cn("h-7 w-7", className)} aria-hidden="true" fill="none">
      {/* handle */}
      <path d="M20.6 20.6 L28 28" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
      {/* lens ring */}
      <circle cx={C.x} cy={C.y} r={C.r} stroke="currentColor" strokeWidth="2.2" opacity="0.9" />
      {/* cartel triangle */}
      {EDGES.map(([a, b], i) => (
        <motion.path
          key={i}
          d={`M${NODES[a].x} ${NODES[a].y} L${NODES[b].x} ${NODES[b].y}`}
          stroke="#1D4ED8"
          strokeWidth="1.5"
          strokeLinecap="round"
          initial={play ? { pathLength: 0, opacity: 0 } : false}
          animate={{ pathLength: 1, opacity: 0.85 }}
          transition={{ duration: 0.5, delay: 0.25 + i * 0.18, ease: [0.65, 0, 0.35, 1] }}
        />
      ))}
      {NODES.map((n, i) => (
        <motion.circle
          key={i}
          cx={n.x}
          cy={n.y}
          r={i === 2 ? 3.6 : 2.6}
          fill={i === 2 ? "#1D4ED8" : "currentColor"}
          stroke="#ffffff"
          strokeWidth="1.4"
          initial={play ? { scale: 0 } : false}
          animate={{ scale: 1 }}
          style={{ transformOrigin: `${n.x}px ${n.y}px` }}
          transition={{ delay: i === 2 ? 0.95 : 0.1 + i * 0.1, type: "spring", stiffness: 420, damping: 16 }}
        />
      ))}
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5 text-fg", className)}>
      <LogoMark />
      <span className="text-[18px] font-semibold tracking-[-0.02em]">Shaffof</span>
    </span>
  );
}
