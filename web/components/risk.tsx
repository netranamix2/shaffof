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
      <div className="flex items-baseline gap-3">
        <span
          className={cn(
            "num font-medium leading-none tracking-[-0.05em]",
            LEVEL_TEXT[level],
            size === "lg" ? "text-[64px] sm:text-[80px]" : "text-[48px]",
          )}
        >
          {Math.round(n)}
        </span>
        <span className="text-[14px] text-fg-muted">
          из 100 · {t(`level.${level}` as I18nKey).toLowerCase()} риск
        </span>
      </div>
      <div className="mt-5 grid grid-cols-4 gap-1.5">
        {LAYERS.map(({ id, letter }, i) => {
          const on = layers.includes(id);
          const p = pts[id];
          return (
            <div key={id} title={`${t(`layer.${id}` as I18nKey)} (${letter})`}>
              <div className={cn("relative h-1.5 overflow-hidden rounded-full", on ? "bg-amber/20" : "bg-white/[0.07]")}>
                {on && (
                  <motion.div
                    className="absolute inset-0 origin-left rounded-full bg-fg"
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
