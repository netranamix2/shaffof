"use client";

import { Download, Info, Maximize2, Minimize2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { PageGuide } from "@/components/help";
import { downloadCsv, type CsvRow } from "@/lib/csv";
import { cn } from "@/lib/utils";

/**
 * Workstation panel: solid surface, 1px border, 10px radius.
 * Header = title + info tooltip + actions (filter slot, CSV export, expand).
 */
export function Panel({
  title,
  icon,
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
  /** Small icon before the title. */
  icon?: React.ReactNode;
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
    <div className="flex min-h-[60px] items-center gap-2.5 border-b border-line px-4 py-3 sm:px-6">
      {icon && (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-amber/[0.07] text-amber ring-1 ring-inset ring-amber/[0.12] [&_svg]:h-[17px] [&_svg]:w-[17px] [&_svg]:stroke-[1.75]">
          {icon}
        </span>
      )}
      <h2 className="min-w-0 text-[16px] font-semibold tracking-[-0.015em] text-fg">{title}</h2>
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

  const body = <div className={cn("min-w-0 p-4 sm:p-6", expanded && "flex-1 overflow-auto", bodyClassName)}>{children}</div>;

  return (
    <>
      <motion.section
        id={id}
        initial={reduce ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }}
        transition={{ duration: 0.4, delay, ease: [0.16, 1, 0.3, 1] }}
        className={cn("panel min-w-0 scroll-mt-28", className)}
      >
        {header}
        {expanded ? <div className="flex h-40 items-center justify-center text-[14px] text-fg-faint">Открыто во весь экран</div> : body}
      </motion.section>
      {mounted &&
        createPortal(
          <AnimatePresence>
            {expanded && (
              <motion.div
                className="fixed inset-0 z-[70] flex bg-[#0b1220]/30 p-3 backdrop-blur-sm sm:p-8"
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
        "flex h-9 w-9 items-center justify-center rounded-lg text-fg-faint transition-colors hover:bg-white/[0.07] hover:text-fg [&_svg]:h-[17px] [&_svg]:w-[17px] [&_svg]:stroke-[1.75]",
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
        <Info className="h-4 w-4 stroke-[1.75]" />
      </button>
      <span
        role="tooltip"
        className="glass glass-pop pointer-events-none !absolute left-1/2 top-full z-50 mt-2 w-72 -translate-x-1/2 !rounded-xl px-3.5 py-2.5 text-[13.5px] font-normal leading-relaxed text-fg-muted hidden group-focus-within/tip:block group-hover/tip:block"
      >
        {children}
      </span>
    </span>
  );
}

/** 12-column grid for panels. */
export function Grid({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("grid grid-cols-12 gap-4 lg:gap-6", className)}>{children}</div>;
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
    <div className="mb-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-fg sm:text-[32px]">{title}</h1>
          <PageGuide />
          {meta && <div className="mt-1 text-[14.5px] text-fg-faint">{meta}</div>}
          {children}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** KPI tiles in one row of a panel grid. */
export function Kpis({
  items,
  className,
}: {
  items: {
    label: React.ReactNode;
    value: React.ReactNode;
    note?: React.ReactNode;
    hot?: boolean;
    spark?: React.ReactNode;
    icon?: React.ReactNode;
    /** One plain-language line under the number: what this figure means. */
    explain?: React.ReactNode;
  }[];
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-[repeat(auto-fit,minmax(190px,1fr))] lg:gap-5", className)}>
      {items.map((k, i) => (
        <motion.div
          key={i}
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }}
          transition={{ duration: 0.45, delay: 0.04 + i * 0.06, ease: [0.16, 1, 0.3, 1] }}
          className={cn(
            "panel lift relative flex min-w-0 flex-col overflow-hidden px-4 py-4 sm:px-5 sm:py-5",
            // an odd last tile fills the two-column mobile/tablet row
            "[&:last-child:nth-child(odd)]:col-span-2 lg:[&:last-child:nth-child(odd)]:col-span-1",
          )}
        >
          <div className="flex items-center gap-2.5">
            {k.icon && (
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] [&_svg]:h-4 [&_svg]:w-4 [&_svg]:stroke-[1.75]",
                  k.hot ? "bg-accent-grad text-on-accent shadow-[0_4px_12px_-4px_rgba(59,91,253,0.5)]" : "bg-amber/[0.07] text-amber",
                )}
              >
                {k.icon}
              </span>
            )}
            <div className="line-clamp-2 min-w-0 text-[13.5px] font-medium leading-snug text-fg-muted sm:text-[14px]">{k.label}</div>
          </div>

          <div className="mt-3 flex items-end justify-between gap-3">
            <div className="num min-w-0 text-[26px] font-semibold leading-[1.05] tracking-[-0.035em] text-fg [overflow-wrap:anywhere] sm:text-[32px]">
              {k.value}
            </div>
            {k.spark && <div className="hidden h-10 w-[96px] shrink-0 sm:block">{k.spark}</div>}
          </div>
          {k.note && <div className="num mt-1.5 text-[12.5px] leading-snug text-fg-faint sm:text-[13px]">{k.note}</div>}
          {k.explain && (
            <div className="mt-auto pt-3">
              <div className="border-t border-line pt-2.5 text-[13px] leading-snug text-fg-muted">{k.explain}</div>
            </div>
          )}
        </motion.div>
      ))}
    </div>
  );
}

/**
 * A formatted amount ("412,0 млн сум") with the number large and the unit small,
 * so money fits a KPI tile without truncation.
 */
export function Money({ text }: { text: string }) {
  const i = text.indexOf(" ");
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      {/* the unit never splits: it stays on the line or moves below as a whole */}
      <span className="ml-1.5 inline-block whitespace-nowrap font-sans text-[0.5em] font-normal tracking-normal text-fg-muted">
        {text.slice(i + 1)}
      </span>
    </>
  );
}

/** Tiny trend line; last point marked. */
export function Sparkline({
  values,
  width = 96,
  height = 32,
  className,
  stretch,
}: {
  values: number[];
  width?: number;
  height?: number;
  className?: string;
  /** Fill the parent box (non-uniform scale); used for background micro-charts. */
  stretch?: boolean;
}) {
  if (values.length < 2) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (width - 4) + 2, height - 3 - ((v - lo) / span) * (height - 6)]);
  const last = pts[pts.length - 1];
  return (
    <svg
      width={stretch ? "100%" : width}
      height={stretch ? "100%" : height}
      viewBox={stretch ? `0 0 ${width} ${height}` : undefined}
      preserveAspectRatio={stretch ? "none" : undefined}
      className={cn("shrink-0 overflow-visible", className)}
      aria-hidden
    >
      <defs>
        <linearGradient id="spark-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="rgba(59,91,253,0.16)" />
          <stop offset="100%" stopColor="rgba(59,91,253,0)" />
        </linearGradient>
      </defs>
      <polygon points={`${pts[0][0]},${height} ${pts.map((p) => p.join(",")).join(" ")} ${last[0]},${height}`} fill="url(#spark-fill)" />
      <polyline
        points={pts.map((p) => p.join(",")).join(" ")}
        fill="none"
        stroke="#3B5BFD"
        strokeWidth={1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect={stretch ? "non-scaling-stroke" : undefined}
      />
      {!stretch && <circle cx={last[0]} cy={last[1]} r={3} fill="#3B5BFD" />}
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
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      {icon && <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-white/[0.03] text-fg-faint [&_svg]:h-[22px] [&_svg]:w-[22px] [&_svg]:stroke-[1.5]">{icon}</div>}
      <div className="text-[16px] font-medium text-fg">{title}</div>
      {children && <div className="mt-1.5 max-w-md text-[14.5px] leading-relaxed text-fg-faint">{children}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-[#EDF0F7]", className)} />;
}

/** Skeleton of a panel grid while a view loads. */
export function ViewSkeleton() {
  return (
    <div role="status" aria-label="Загрузка" className="space-y-4">
      <Skeleton className="h-9 w-80" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[120px] rounded-[12px]" />
        ))}
      </div>
      <div className="grid grid-cols-12 gap-4 lg:gap-6">
        <Skeleton className="col-span-12 h-80 rounded-[12px] lg:col-span-8" />
        <Skeleton className="col-span-12 h-80 rounded-[12px] lg:col-span-4" />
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
    <div role="tablist" className={cn("no-scrollbar flex gap-1 overflow-x-auto border-b border-line-strong", className)}>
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
              "relative flex h-12 shrink-0 items-center gap-2 rounded-t-lg px-4 text-[15px] transition-colors",
              on ? "font-medium text-fg" : "text-fg-faint hover:text-fg",
            )}
          >
            {t.label}
            {t.count != null && (
              <span className={cn("num rounded-md px-1.5 py-px text-[12.5px]", on ? "bg-amber/10 text-amber" : "bg-white/[0.06] text-fg-muted")}>{t.count}</span>
            )}
            {on && (
              <motion.span
                layoutId="tab-underline"
                className="bg-accent-grad absolute inset-x-3 -bottom-px h-[3px] rounded-full"
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
