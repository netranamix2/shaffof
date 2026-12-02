"use client";

import { Activity, FileText, Network, Rows3, type LucideIcon } from "lucide-react";
import { animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useSettings } from "@/components/providers";
import type { I18nKey } from "@/lib/i18n";
import { LAYERS } from "@/lib/labels";
import type { Layer, Level } from "@/lib/types";
import { cn } from "@/lib/utils";

const BADGE_CLASS: Record<Level, string> = {
  // high: amber → red, glowing, softly pulsing (the only thing on the feed that pulses)
  high: "bg-gradient-to-r from-[#F59E0B] to-[#EF4444] text-[#1A0704] risk-pulse",
  medium: "bg-[#B4862F]/20 text-[#E0B25C] ring-1 ring-[#B4862F]/45",
  low: "bg-slate-500/15 text-slate-300 ring-1 ring-slate-500/30",
};

export function RiskBadge({ level, risk }: { level: Level; risk?: number }) {
  const { t } = useSettings();
  return (
    <span
      className={cn(
        "num inline-flex min-w-11 items-center justify-center rounded-lg px-2 py-1 text-[13px] font-semibold",
        BADGE_CLASS[level],
      )}
      title={t(`level.${level}` as I18nKey)}
    >
      {risk ?? t(`level.${level}` as I18nKey)}
    </span>
  );
}

const RING: Record<Level, { from: string; to: string; glow: string }> = {
  high: { from: "#F59E0B", to: "#EF4444", glow: "rgba(239,68,68,0.55)" },
  medium: { from: "#B4862F", to: "#D9A441", glow: "rgba(180,134,47,0.35)" },
  low: { from: "#64748B", to: "#94A3B8", glow: "rgba(100,116,139,0.25)" },
};

/** Large risk ring: the arc sweeps to the score while the number counts up. */
export function RiskRing({ level, risk, size = 132 }: { level: Level; risk: number; size?: number }) {
  const { t } = useSettings();
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? risk : 0);
  const stroke = 9;
  const r = (size - stroke) / 2 - 4;
  const c = 2 * Math.PI * r;
  const col = RING[level];
  const gid = `ring-${level}`;

  useEffect(() => {
    if (reduce) return setN(risk);
    const a = animate(0, risk, { duration: 1.6, delay: 0.25, ease: [0.16, 1, 0.3, 1], onUpdate: setN });
    return () => a.stop();
  }, [risk, reduce]);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={col.from} />
            <stop offset="100%" stopColor={col.to} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} />
        {/* 100 ticks of the scale */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r + 9}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={2}
          strokeDasharray={`1 ${(2 * Math.PI * (r + 9)) / 50 - 1}`}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gid})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={reduce ? false : { strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - risk / 100) }}
          transition={{ duration: 1.6, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
          style={{ filter: `drop-shadow(0 0 10px ${col.glow})` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="num text-[40px] font-semibold leading-none tracking-[-0.04em]"
          style={{ textShadow: level === "high" ? `0 0 28px ${col.glow}` : undefined }}
        >
          {Math.round(n)}
        </span>
        <span className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-fg-muted">
          {t(`level.${level}` as I18nKey)}
        </span>
      </div>
    </div>
  );
}

export const LAYER_ICON: Record<Layer, LucideIcon> = {
  bids: Rows3,
  behavior: Activity,
  graph: Network,
  documents: FileText,
};

/**
 * Four small A/B/C/D icons. Fired layers are lit; on row hover (`group`) they glow amber,
 * so the investigator sees which evidence layers back the score.
 */
export function LayerIcons({ layers }: { layers: Layer[] }) {
  const { t } = useSettings();
  return (
    <span className="inline-flex gap-1">
      {LAYERS.map(({ id, letter }) => {
        const Icon = LAYER_ICON[id];
        const on = layers.includes(id);
        return (
          <span
            key={id}
            title={`${letter} · ${t(`layer.${id}` as I18nKey)}`}
            className={cn(
              "inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-all duration-300",
              on
                ? "border-white/15 bg-white/[0.07] text-fg group-hover:border-amber/50 group-hover:bg-amber/15 group-hover:text-amber group-hover:shadow-[0_0_14px_-3px_rgba(245,158,11,0.7)]"
                : "border-white/[0.04] text-fg-faint/40",
            )}
          >
            <Icon className="h-3.5 w-3.5 stroke-[1.5]" />
          </span>
        );
      })}
    </span>
  );
}
