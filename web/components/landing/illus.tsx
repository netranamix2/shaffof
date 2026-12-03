"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * One illustration system for the landing diagrams: 2px strokes with round caps,
 * the accent gradient (+ soft accent shadow) for the highlighted element, soft grey for context.
 * Every diagram here is schematic, not data.
 */
export const IL = {
  a1: "#3B5BFD",
  a2: "#6D5BFF",
  ctx: "#DCE1EC", // context fills
  ctxLine: "#C9D0DF", // context strokes
  ink: "#0B1220",
  muted: "#8391A7",
  paper: "#FFFFFF",
  sw: 2,
} as const;

export const EASE = [0.16, 1, 0.3, 1] as const;
export const VIEW = { once: true, amount: 0.5 } as const;

/** Unique ids for one SVG's gradient and shadow (several diagrams share the page). */
export function useIllusIds() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return { grad: `g${id}`, gradV: `gv${id}`, shadow: `s${id}`, fill: (k: "grad" | "gradV") => `url(#${k === "grad" ? `g${id}` : `gv${id}`})`, filter: `url(#s${id})` };
}

export function IllusDefs({ ids }: { ids: ReturnType<typeof useIllusIds> }) {
  return (
    <defs>
      <linearGradient id={ids.grad} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor={IL.a1} />
        <stop offset="100%" stopColor={IL.a2} />
      </linearGradient>
      <linearGradient id={ids.gradV} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={IL.a1} />
        <stop offset="100%" stopColor={IL.a2} />
      </linearGradient>
      <filter id={ids.shadow} x="-40%" y="-60%" width="180%" height="220%">
        <feDropShadow dx="0" dy="2" stdDeviation="2.4" floodColor={IL.a1} floodOpacity="0.28" />
      </filter>
    </defs>
  );
}

/** The frame every diagram sits in: soft vertical wash + faint dot grid. */
export function Stage({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl bg-[linear-gradient(180deg,#F7F8FD_0%,#FFFFFF_100%)] ring-1 ring-inset ring-line",
        "before:pointer-events-none before:absolute before:inset-0 before:bg-[radial-gradient(#DCE1EC_1px,transparent_1px)] before:[background-size:14px_14px] before:opacity-60 before:[mask-image:linear-gradient(180deg,#000,transparent)]",
        className,
      )}
    >
      <div className="relative h-full">{children}</div>
    </div>
  );
}
