"use client";

import { Download, Info, Maximize2, Minimize2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { downloadCsv, type CsvRow } from "@/lib/csv";
import { cn } from "@/lib/utils";

/**
 * Workstation panel: solid surface, 1px border, 10px radius.
 * Header = title + info tooltip + actions (filter slot, CSV export, expand).
 */
export function Panel({
  title,
  info,
  actions,
  csv,
  expandable,
  className,
  bodyClassName,
  children,
  id,
  delay = 0,
}: {
  title?: React.ReactNode;
  info?: React.ReactNode;
  actions?: React.ReactNode;
  csv?: () => { filename: string; rows: CsvRow[] };
  expandable?: boolean;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
  id?: string;
  delay?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const [mounted, setMounted] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  const header = (title || actions || csv || expandable) && (
    <div className="flex min-h-11 items-center gap-2 border-b border-line px-4 py-2">
      <h2 className="truncate text-[13px] font-medium text-fg">{title}</h2>
      {info && <InfoTip>{info}</InfoTip>}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {actions}
        {csv && (
          <IconButton
            label="Экспорт CSV"
            onClick={() => {
              const { filename, rows } = csv();
              downloadCsv(filename, rows);
            }}
          >
            <Download />
          </IconButton>
        )}
        {expandable && (
          <IconButton label={expanded ? "Свернуть" : "Развернуть"} onClick={() => setExpanded((x) => !x)}>
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </IconButton>
        )}
      </div>
    </div>
  );

  const body = <div className={cn("min-w-0 p-4", expanded && "flex-1 overflow-auto", bodyClassName)}>{children}</div>;

  return (
    <>
      <motion.section
        id={id}
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35, delay }}
        className={cn("panel min-w-0 scroll-mt-28", className)}
      >
        {header}
        {expanded ? <div className="flex h-40 items-center justify-center text-[13px] text-fg-faint">Открыто во весь экран</div> : body}
      </motion.section>
      {mounted &&
        createPortal(
          <AnimatePresence>
            {expanded && (
              <motion.div
                className="fixed inset-0 z-[70] flex bg-[#030712]/70 p-3 backdrop-blur-sm sm:p-8"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={(e) => e.target === e.currentTarget && setExpanded(false)}
              >
                <motion.div
                  className="panel flex w-full flex-col overflow-hidden"
                  initial={reduce ? false : { scale: 0.98, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.98, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {header}
                  {body}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}

export function IconButton({
  label,
  onClick,
  children,
  active,
}: {
  label: string;
  onClick?: () => void;
  children: React.ReactNode;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-md text-fg-faint transition-colors hover:bg-white/[0.06] hover:text-fg [&_svg]:h-3.5 [&_svg]:w-3.5 [&_svg]:stroke-[1.75]",
        active && "bg-white/[0.08] text-fg",
      )}
    >
      {children}
    </button>
  );
}

/** Small "i" with a popover on hover/focus. */
export function InfoTip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("group/tip relative inline-flex", className)}>
      <button type="button" aria-label="Пояснение" className="text-fg-faint transition-colors hover:text-fg focus:text-fg focus:outline-none">
        <Info className="h-3.5 w-3.5 stroke-[1.75]" />
      </button>
      <span
        role="tooltip"
        className="glass pointer-events-none !absolute left-1/2 top-full z-50 mt-2 w-64 -translate-x-1/2 !rounded-lg px-3 py-2 text-[12.5px] font-normal leading-relaxed text-fg-muted opacity-0 transition-opacity duration-150 group-focus-within/tip:opacity-100 group-hover/tip:opacity-100"
      >
        {children}
      </span>
    </span>
  );
}

/** 12-column grid for panels. */
export function Grid({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("grid grid-cols-12 gap-3 lg:gap-4", className)}>{children}</div>;
}

/** Compact page header inside the app shell (sans). */
export function ViewHeader({
  title,
  meta,
  actions,
  children,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-[-0.01em] text-fg">{title}</h1>
        {meta && <div className="mt-1 text-[13px] text-fg-faint">{meta}</div>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** KPI tiles in one row of a panel grid. */
export function Kpis({
  items,
  className,
}: {
  items: { label: React.ReactNode; value: React.ReactNode; note?: React.ReactNode; hot?: boolean; spark?: React.ReactNode }[];
  className?: string;
}) {
  return (
    <div className={cn("panel grid grid-cols-2 overflow-hidden sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]", className)}>
      {items.map((k, i) => (
        <div key={i} className="kpi-cell min-w-0 px-4 py-3.5">
          <div className="text-[12.5px] leading-snug text-fg-faint sm:truncate">{k.label}</div>
          <div className="mt-1 flex items-end justify-between gap-3">
            <div className={cn("num truncate text-[17px] font-medium leading-tight tracking-[-0.02em] sm:text-[22px]", k.hot ? "text-amber" : "text-fg")}>
              {k.value}
            </div>
            {k.spark && <span className="hidden sm:block">{k.spark}</span>}
          </div>
          {k.note && <div className="num mt-0.5 text-[12px] leading-snug text-fg-faint sm:truncate">{k.note}</div>}
        </div>
      ))}
    </div>
  );
}

/** Tiny trend line; last point marked. */
export function Sparkline({
  values,
  width = 72,
  height = 22,
  className,
}: {
  values: number[];
  width?: number;
  height?: number;
  className?: string;
}) {
  if (values.length < 2) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (width - 4) + 2, height - 3 - ((v - lo) / span) * (height - 6)]);
  const last = pts[pts.length - 1];
  return (
    <svg width={width} height={height} className={cn("shrink-0 overflow-visible", className)} aria-hidden>
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="rgba(232,238,247,0.55)" strokeWidth={1.5} strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={2.25} fill="#e8eef7" />
    </svg>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  className,
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-10 text-center", className)}>
      {icon && <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-line text-fg-faint [&_svg]:h-[18px] [&_svg]:w-[18px] [&_svg]:stroke-[1.5]">{icon}</div>}
      <div className="text-[14px] font-medium text-fg">{title}</div>
      {children && <div className="mt-1 max-w-md text-[13px] leading-relaxed text-fg-faint">{children}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-white/[0.05]", className)} />;
}

/** Skeleton of a panel grid while a view loads. */
export function ViewSkeleton() {
  return (
    <div role="status" aria-label="Загрузка" className="space-y-4">
      <Skeleton className="h-7 w-72" />
      <Skeleton className="h-[74px] w-full rounded-[10px]" />
      <div className="grid grid-cols-12 gap-4">
        <Skeleton className="col-span-12 h-72 rounded-[10px] lg:col-span-8" />
        <Skeleton className="col-span-12 h-72 rounded-[10px] lg:col-span-4" />
      </div>
    </div>
  );
}

/** Underlined tabs. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: { id: T; label: React.ReactNode; count?: number }[];
  value: T;
  onChange: (t: T) => void;
  className?: string;
}) {
  return (
    <div role="tablist" className={cn("no-scrollbar flex gap-1 overflow-x-auto border-b border-line", className)}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={on}
            onClick={() => onChange(t.id)}
            className={cn(
              "relative flex shrink-0 items-center gap-1.5 px-3 pb-2.5 pt-2 text-[13.5px] transition-colors",
              on ? "text-fg" : "text-fg-faint hover:text-fg",
            )}
          >
            {t.label}
            {t.count != null && <span className="num rounded bg-white/[0.07] px-1.5 text-[11.5px] text-fg-muted">{t.count}</span>}
            {on && <motion.span layoutId="tab-underline" className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-amber" />}
          </button>
        );
      })}
    </div>
  );
}
