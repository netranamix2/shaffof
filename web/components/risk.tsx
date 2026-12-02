"use client";

import { Activity, FileText, Network, Rows3, type LucideIcon } from "lucide-react";
import { useSettings } from "@/components/providers";
import type { I18nKey } from "@/lib/i18n";
import { LAYERS } from "@/lib/labels";
import type { Layer, Level } from "@/lib/types";
import { cn } from "@/lib/utils";

const LEVEL_CLASS: Record<Level, string> = {
  high: "bg-risk-high text-white",
  medium: "bg-risk-medium text-navy",
  low: "bg-risk-low text-white",
};

export function RiskBadge({ level, risk, size = "sm" }: { level: Level; risk?: number; size?: "sm" | "lg" }) {
  const { t } = useSettings();
  if (size === "lg") {
    return (
      <div className={cn("flex min-w-28 flex-col items-center rounded-lg px-5 py-3", LEVEL_CLASS[level])}>
        <span className="num text-4xl font-bold leading-none">{risk ?? "—"}</span>
        <span className="mt-1 text-xs font-semibold uppercase tracking-wider">{t(`level.${level}` as I18nKey)}</span>
      </div>
    );
  }
  return (
    <span
      className={cn(
        "num inline-flex min-w-10 items-center justify-center rounded-md px-2 py-0.5 text-xs font-bold",
        LEVEL_CLASS[level],
      )}
      title={t(`level.${level}` as I18nKey)}
    >
      {risk ?? t(`level.${level}` as I18nKey)}
    </span>
  );
}

export const LAYER_ICON: Record<Layer, LucideIcon> = {
  bids: Rows3,
  behavior: Activity,
  graph: Network,
  documents: FileText,
};

/** Four small A/B/C/D icons; fired layers are navy, the rest faded. */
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
              "inline-flex h-6 w-6 items-center justify-center rounded",
              on ? "bg-navy text-white" : "bg-muted text-muted-foreground/40",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </span>
        );
      })}
    </span>
  );
}
