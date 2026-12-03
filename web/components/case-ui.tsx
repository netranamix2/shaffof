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
  new: { dot: "bg-fg-faint", chip: "text-fg bg-paper ring-line-strong" },
  in_progress: { dot: "bg-amber", chip: "text-amber bg-amber/[0.07] ring-amber/30" },
  confirmed: { dot: "bg-ok", chip: "text-[#0B7F7E] bg-ok/[0.08] ring-ok/30" },
  false_alarm: { dot: "bg-risk-low", chip: "text-fg-muted bg-white/[0.04] ring-white/15" },
  needs_more: { dot: "bg-fg-muted", chip: "text-fg-muted bg-white/[0.04] ring-white/20" },
};

/** Workflow status chip; the label cross-fades when the status changes. */
export function StatusChip({ status, className }: { status: CaseStatus; className?: string }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-2 rounded-full px-2.5 text-[13px] font-medium ring-1 ring-inset transition-colors duration-300",
        s.chip,
        className,
      )}
    >
      <span className={cn("h-2 w-2 rounded-full transition-colors duration-300", s.dot)} />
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
export function LayerIcons({ layers, className, size = "md" }: { layers: Layer[]; className?: string; size?: "xs" | "sm" | "md" }) {
  const { t } = useSettings();
  return (
    <span className={cn("inline-flex items-center", size === "md" ? "gap-1.5" : size === "sm" ? "gap-1" : "gap-0.5", className)} aria-label="Слои улик">
      {LAYERS.map(({ id, letter }) => {
        const Icon = LAYER_ICON[id];
        const on = layers.includes(id);
        return (
          <span
            key={id}
            title={`${t(`layer.${id}` as I18nKey)} (${letter})${on ? "" : ": не сработал"}`}
            className={cn(
              "flex items-center justify-center rounded-md",
              size === "xs" ? "h-5 w-5" : size === "sm" ? "h-6 w-6 rounded-lg" : "h-7 w-7 rounded-lg",
              on ? (size === "xs" ? "text-amber" : "bg-amber/[0.08] text-amber ring-1 ring-inset ring-amber/20") : "text-decor",
            )}
          >
            <Icon className={cn("stroke-[1.9]", size === "xs" ? "h-3 w-3" : size === "sm" ? "h-[13px] w-[13px]" : "h-[15px] w-[15px]")} />
          </span>
        );
      })}
    </span>
  );
}

/** Risk number (ink) + a thin bar filled to risk/100 in the level colour. */
export function RiskCell({ risk, level, className }: { risk: number; level: Level; className?: string }) {
  const { t } = useSettings();
  return (
    <div className={cn("w-[56px]", className)} title={`${t(`level.${level}` as I18nKey)} риск`}>
      <div className="flex items-center gap-1.5">
        <span className={cn("h-2 w-2 shrink-0 rounded-full", LEVEL_BG[level])} />
        <span className="num text-[22px] font-semibold leading-none tracking-[-0.03em] text-fg">{risk}</span>
      </div>
      <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-line">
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
    <div className={cn("space-y-3", className)}>
      {LAYERS.map(({ id, letter }, i) => {
        const Icon = LAYER_ICON[id];
        const on = layers.includes(id);
        const p = pts[id];
        return (
          <div key={id} className="grid grid-cols-[18px_auto_minmax(40px,1fr)_40px] items-center gap-2.5 text-[14.5px]">
            <Icon className={cn("h-[17px] w-[17px] stroke-[1.75]", on ? "text-amber" : "text-decor")} />
            <span className={cn("flex items-center gap-1.5 whitespace-nowrap", on ? "text-fg" : "text-fg-faint")}>
              {t(`layer.${id}` as I18nKey)}
              <LayerTag letter={letter} />
            </span>
            <span className="h-2 overflow-hidden rounded-full bg-white/[0.07]">
              <motion.span
                className="bg-accent-grad block h-full rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, p)}%` }}
                transition={{ duration: 0.6, delay: 0.1 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
              />
            </span>
            <span className={cn("num text-right font-medium", on ? "text-fg" : "text-fg-faint")}>{on ? (p ? `+${p}` : "✓") : "—"}</span>
          </div>
        );
      })}
    </div>
  );
}

/** The layer letter (A–D) as a small secondary tag next to its plain name. */
export function LayerTag({ letter, className }: { letter: string; className?: string }) {
  return (
    <span className={cn("num rounded px-1 text-[11px] font-medium leading-[16px] text-fg-faint ring-1 ring-inset ring-line-strong", className)}>
      {letter}
    </span>
  );
}

/** Severity of one signal by its points → colour of the evidence strip. */
export function severityOf(points: number): Level {
  return points >= 25 ? "high" : points >= 15 ? "medium" : "low";
}
