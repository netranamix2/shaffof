"use client";

import { Activity, FileText, Network, Rows3, type LucideIcon } from "lucide-react";
import { animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useSettings } from "@/components/providers";
import type { I18nKey } from "@/lib/i18n";
import { LAYERS } from "@/lib/labels";
import type { Layer, Level, Signal } from "@/lib/types";
import { cn } from "@/lib/utils";

export const LEVEL_TEXT: Record<Level, string> = {
  high: "text-risk-high",
  medium: "text-risk-medium",
  low: "text-risk-low",
};
export const LEVEL_BG: Record<Level, string> = {
  high: "bg-risk-high",
  medium: "bg-risk-medium",
  low: "bg-risk-low",
};

/** Risk chip colours: level text on its soft background. The only place risk colour is used at size. */
export const LEVEL_CHIP: Record<Level, string> = {
  high: "bg-risk-high-bg text-risk-high ring-risk-high/20",
  medium: "bg-risk-medium-bg text-risk-medium ring-risk-medium/20",
  low: "bg-risk-low-bg text-risk-low ring-risk-low/15",
};

/**
 * Compact risk chip: dot + level word + score. Big numbers stay ink; risk colour lives here
 * and in the thin bar (`bar`).
 */
export function RiskChip({
  level,
  risk,
  bar,
  className,
  size = "md",
}: {
  level: Level;
  risk?: number;
  bar?: boolean;
  className?: string;
  size?: "sm" | "md";
}) {
  const { t } = useSettings();
  return (
    <span className={cn("inline-flex shrink-0 flex-col items-stretch gap-1", className)}>
      <span
        className={cn(
          "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium ring-1 ring-inset",
          size === "sm" ? "h-6 px-2 text-[12px]" : "h-7 px-2.5 text-[13px]",
          LEVEL_CHIP[level],
        )}
        title={`${t(`level.${level}` as I18nKey)} риск${risk != null ? `: ${risk} из 100` : ""}`}
      >
        <span className={cn("h-1.5 w-1.5 rounded-full", LEVEL_BG[level])} />
        {t(`level.${level}` as I18nKey)}
        {risk != null && <span className="num font-semibold">{risk}</span>}
      </span>
      {bar && risk != null && (
        <span className="h-[3px] overflow-hidden rounded-full bg-line">
          <span className={cn("block h-full rounded-full", LEVEL_BG[level])} style={{ width: `${risk}%` }} />
        </span>
      )}
    </span>
  );
}

export const LAYER_ICON: Record<Layer, LucideIcon> = {
  bids: Rows3,
  behavior: Activity,
  graph: Network,
  documents: FileText,
};

/** Feed row risk: mono number coloured by level. The coloured tick is drawn by the row. */
export function RiskNumber({ level, risk, className }: { level: Level; risk: number; className?: string }) {
  const { t } = useSettings();
  return (
    <span className={cn("num font-medium", LEVEL_TEXT[level], className)} title={t(`level.${level}` as I18nKey)}>
      {risk}
    </span>
  );
}

/** Four dots A/B/C/D: filled = layer fired. Neutral colour; the risk colour lives on the tick. */
export function LayerDots({ layers }: { layers: Layer[] }) {
  const { t } = useSettings();
  return (
    <span className="inline-flex items-center gap-1.5" aria-label="Слои улик">
      {LAYERS.map(({ id, letter }) => {
        const on = layers.includes(id);
        return (
          <span
            key={id}
            title={`${t(`layer.${id}` as I18nKey)} (${letter})${on ? "" : " — не сработал"}`}
            className={cn(
              "h-2 w-2 rounded-full transition-colors",
              on ? "bg-fg" : "border border-decor",
            )}
          />
        );
      })}
    </span>
  );
}

/**
 * Case-file risk: a large number that counts up, plus a 4-segment bar A/B/C/D.
 * Each segment shows the points its layer's signals contributed; a fired layer without
 * scored signals is marked but empty.
 */
export function RiskScore({
  level,
  risk,
  layers,
  signals,
  size = "lg",
}: {
  level: Level;
  risk: number;
  layers: Layer[];
  signals: Signal[];
  size?: "lg" | "md";
}) {
  const { t } = useSettings();
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? risk : 0);

  useEffect(() => {
    if (reduce) {
      setN(risk);
      return;
    }
    const a = animate(0, risk, { duration: 1.4, delay: 0.2, ease: [0.16, 1, 0.3, 1], onUpdate: setN });
    return () => a.stop();
  }, [risk, reduce]);

  const pts = Object.fromEntries(LAYERS.map(({ id }) => [id, signals.filter((s) => s.layer === id).reduce((a, s) => a + s.points, 0)])) as Record<Layer, number>;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span
          className={cn(
            "num font-semibold leading-none tracking-[-0.045em] text-fg",
            size === "lg" ? "text-[56px] sm:text-[64px]" : "text-[44px]",
          )}
        >
          {Math.round(n)}
        </span>
        <span className="flex flex-col gap-1.5">
          <RiskChip level={level} />
          <span className="text-[13px] text-fg-faint">риск из 100</span>
        </span>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-line">
        <motion.div
          className={cn("h-full origin-left rounded-full", LEVEL_BG[level])}
          style={{ width: `${risk}%` }}
          initial={reduce ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.9, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
      <div className="mt-5 grid grid-cols-4 gap-1.5">
        {LAYERS.map(({ id, letter }, i) => {
          const on = layers.includes(id);
          const p = pts[id];
          return (
            <div key={id} title={`${t(`layer.${id}` as I18nKey)} (${letter})`}>
              <div className={cn("relative h-1.5 overflow-hidden rounded-full", on ? "bg-amber/10" : "bg-white/[0.06]")}>
                {on && (
                  <motion.div
                    className="bg-accent-grad absolute inset-0 origin-left rounded-full"
                    initial={reduce ? false : { scaleX: 0 }}
                    animate={{ scaleX: p > 0 ? 1 : 0.35 }}
                    transition={{ duration: 0.7, delay: reduce ? 0 : 0.5 + i * 0.15, ease: [0.16, 1, 0.3, 1] }}
                  />
                )}
              </div>
              <div className="mt-2 text-[13px] leading-tight">
                <span className={on ? "text-fg" : "text-fg-faint"}>{t(`layer.${id}` as I18nKey)}</span>
                <span className={cn("num ml-1.5", on ? "text-fg-muted" : "text-fg-faint")}>
                  {on ? (p > 0 ? `+${p}` : "сработал") : "—"}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
