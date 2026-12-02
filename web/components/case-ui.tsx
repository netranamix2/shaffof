"use client";

import { AnimatePresence, motion } from "motion/react";
import { LAYER_ICON, LEVEL_BG, LEVEL_TEXT } from "@/components/risk";
import { useSettings } from "@/components/providers";
import { STATUS_LABEL, type CaseStatus } from "@/lib/cases";
import type { I18nKey } from "@/lib/i18n";
import { LAYERS } from "@/lib/labels";
import type { Layer, Level, Signal } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Status colours: workflow only (never reused for risk levels). */
export const STATUS_STYLE: Record<CaseStatus, { dot: string; chip: string }> = {
  new: { dot: "bg-[#6ea8fe]", chip: "text-[#a9cbff] bg-[#6ea8fe]/10 ring-[#6ea8fe]/25" },
  in_progress: { dot: "bg-amber", chip: "text-amber bg-amber/10 ring-amber/30" },
  confirmed: { dot: "bg-risk-high", chip: "text-[#ff8a7e] bg-risk-high/10 ring-risk-high/30" },
  false_alarm: { dot: "bg-risk-low", chip: "text-fg-muted bg-white/[0.05] ring-white/15" },
  needs_more: { dot: "bg-[#a78bfa]", chip: "text-[#c4b5fd] bg-[#a78bfa]/10 ring-[#a78bfa]/25" },
};

/** Workflow status chip; the label cross-fades when the status changes. */
export function StatusChip({ status, className }: { status: CaseStatus; className?: string }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className={cn(
        "inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-md px-2 text-[12px] font-medium ring-1 ring-inset transition-colors duration-300",
        s.chip,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full transition-colors duration-300", s.dot)} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={status}
          initial={{ opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -3 }}
          transition={{ duration: 0.18 }}
          className="whitespace-nowrap"
        >
          {STATUS_LABEL[status]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Four layer icons A–D: lit when the layer fired. */
export function LayerIcons({ layers, className }: { layers: Layer[]; className?: string }) {
  const { t } = useSettings();
  return (
    <span className={cn("inline-flex items-center gap-1", className)} aria-label="Слои улик">
      {LAYERS.map(({ id, letter }) => {
        const Icon = LAYER_ICON[id];
        const on = layers.includes(id);
        return (
          <span
            key={id}
            title={`${letter} · ${t(`layer.${id}` as I18nKey)}${on ? "" : ": не сработал"}`}
            className={cn(
              "flex h-[18px] w-[18px] items-center justify-center rounded",
              on ? "bg-white/[0.09] text-fg" : "text-decor",
            )}
          >
            <Icon className="h-3 w-3 stroke-[2]" />
          </span>
        );
      })}
    </span>
  );
}

/** Risk number + a thin bar filled to risk/100 in the level colour. */
export function RiskCell({ risk, level, className }: { risk: number; level: Level; className?: string }) {
  const { t } = useSettings();
  return (
    <div className={cn("w-[52px]", className)} title={`${t(`level.${level}` as I18nKey)} риск`}>
      <div className={cn("num text-[15px] font-semibold leading-none", LEVEL_TEXT[level])}>{risk}</div>
      <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-white/[0.08]">
        <div className={cn("h-full rounded-full", LEVEL_BG[level])} style={{ width: `${risk}%` }} />
      </div>
    </div>
  );
}

/** Points per layer from the signals. */
export function layerPoints(signals: Signal[]) {
  return Object.fromEntries(
    LAYERS.map(({ id }) => [id, signals.filter((s) => s.layer === id).reduce((a, s) => a + s.points, 0)]),
  ) as Record<Layer, number>;
}

/** Risk breakdown: one row per layer, bar = points of 100. */
export function LayerBreakdown({ signals, layers, className }: { signals: Signal[]; layers: Layer[]; className?: string }) {
  const { t } = useSettings();
  const pts = layerPoints(signals);
  return (
    <div className={cn("space-y-2", className)}>
      {LAYERS.map(({ id, letter }, i) => {
        const Icon = LAYER_ICON[id];
        const on = layers.includes(id);
        const p = pts[id];
        return (
          <div key={id} className="grid grid-cols-[18px_minmax(0,1fr)_minmax(60px,1.2fr)_36px] items-center gap-2 text-[12.5px]">
            <Icon className={cn("h-3.5 w-3.5 stroke-[1.75]", on ? "text-fg" : "text-decor")} />
            <span className={cn("truncate", on ? "text-fg-muted" : "text-fg-faint")}>
              {letter} · {t(`layer.${id}` as I18nKey)}
            </span>
            <span className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
              <motion.span
                className="block h-full rounded-full bg-fg"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, p)}%` }}
                transition={{ duration: 0.6, delay: 0.1 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
              />
            </span>
            <span className={cn("num text-right", on ? "text-fg" : "text-fg-faint")}>{on ? (p ? `+${p}` : "✓") : "—"}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Severity of one signal by its points → colour of the evidence strip. */
export function severityOf(points: number): Level {
  return points >= 25 ? "high" : points >= 15 ? "medium" : "low";
}
