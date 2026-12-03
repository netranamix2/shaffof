"use client";

import { Coins, FileSearch, Gavel, Link2 } from "lucide-react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { CountUp } from "@/components/fx/count-up";
import { Reveal } from "@/components/fx/reveal";
import { cn } from "@/lib/utils";

/**
 * How bid rigging works, as an animated scheme (illustration, not data):
 * three bidders, the winner just under two "cover" bids, then the next lot the win rotates.
 */
const BIDDERS = ["Компания А", "Компания Б", "Компания В"];
// Price as a share of the start price for [winner, cover 1, cover 2].
const PRICES = [0.991, 0.995, 0.998];
const MIN = 0.95;

export function RiggingScheme() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const reduce = useReducedMotion();
  const [lot, setLot] = useState(0);

  useEffect(() => {
    if (!inView || reduce) return;
    const id = window.setInterval(() => setLot((l) => (l + 1) % 3), 2600);
    return () => window.clearInterval(id);
  }, [inView, reduce]);

  const winner = lot % 3;
  // covers: the other two, in fixed order
  const rank = (i: number) => (i === winner ? 0 : ((i - winner + 3) % 3));

  return (
    <div ref={ref} className="glass-card p-6 sm:p-7">
      <div className="flex items-center justify-between">
        <div className="text-[13px] uppercase tracking-[0.08em] text-fg-faint">Схема сговора</div>
        <div className="flex gap-1.5">
          {[0, 1, 2].map((k) => (
            <span
              key={k}
              className={cn(
                "num rounded-md px-2 py-0.5 text-[12.5px] transition-colors",
                k === lot ? "bg-amber/10 font-medium text-amber ring-1 ring-inset ring-amber/20" : "text-fg-faint",
              )}
            >
              Лот {k + 1}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-6 space-y-4">
        {BIDDERS.map((b, i) => {
          const r = rank(i);
          const p = PRICES[r];
          const win = r === 0;
          return (
            <div key={b} className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[110px_minmax(0,1fr)]">
              <div className={cn("text-[14px] transition-colors", win ? "font-medium text-fg" : "text-fg-muted")}>{b}</div>
              <div className="relative h-9 rounded-full bg-[#EEF1F7]">
                <motion.div
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-full transition-[background-color,box-shadow] duration-500",
                    win ? "bg-accent-grad shadow-[0_6px_16px_-6px_rgba(59,91,253,0.6)]" : "bg-[#DCE1EC]",
                  )}
                  initial={reduce ? false : { width: "6%" }}
                  animate={inView || reduce ? { width: `${((p - MIN) / (1 - MIN)) * 100}%` } : undefined}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: inView && lot === 0 ? 0.1 + i * 0.12 : 0 }}
                />
                <div className="absolute inset-y-0 left-4 flex items-center gap-2 text-[13px]">
                  <span className={cn("num font-medium", win ? "text-on-accent" : "text-fg")}>
                    {(p * 100).toLocaleString("ru-RU", { minimumFractionDigits: 1 })}%
                  </span>
                  <span className={cn(win ? "text-on-accent/85" : "text-fg-muted")}>{win ? "победитель" : "ставка «для вида»"}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 grid grid-cols-[96px_minmax(0,1fr)] gap-3 sm:grid-cols-[110px_minmax(0,1fr)]">
        <span />
        <div className="num flex justify-between text-[12px] text-fg-faint">
          <span>95% стартовой</span>
          <span>100% · стартовая цена</span>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-4 border-t border-line pt-5">
        <span className="text-[13px] text-fg-faint">Кто выиграл:</span>
        <div className="flex gap-2">
          {[0, 1, 2].map((k) => (
            <span
              key={k}
              className={cn(
                "grid h-8 w-8 place-items-center rounded-full text-[12.5px] font-medium transition-all duration-500",
                k === lot
                  ? "bg-accent-grad text-on-accent shadow-[0_4px_12px_-4px_rgba(59,91,253,0.55)]"
                  : k < lot
                    ? "bg-amber/[0.08] text-amber ring-1 ring-inset ring-amber/20"
                    : "text-fg-faint ring-1 ring-inset ring-line",
              )}
            >
              {"АБВ"[k]}
            </span>
          ))}
        </div>
        <span className="ml-auto text-right text-[13px] text-fg-muted">по очереди — и всегда почти по стартовой</span>
      </div>
    </div>
  );
}

const STATS = [
  { icon: FileSearch, v: 23, suffix: " тыс.", label: "закупок проверено" },
  { icon: Coins, v: 18.8, suffix: " трлн", label: "сумов в этих закупках", dec: 1 },
  { icon: Link2, v: 685, label: "случаев аффилированности" },
];

export function ProblemStats() {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Reveal className="glass-card p-6 sm:col-span-3 sm:p-7">
        <div className="flex items-start gap-5">
          <span className="bg-accent-grad grid h-12 w-12 shrink-0 place-items-center rounded-xl text-on-accent shadow-[0_8px_20px_-8px_rgba(59,91,253,0.6)]">
            <Gavel className="h-6 w-6" />
          </span>
          <div>
            <div className="num text-[64px] leading-none tracking-[-0.04em] text-fg sm:text-[84px]">
              <CountUp value={1145} duration={2} />
            </div>
            <div className="mt-3 max-w-sm text-[17px] text-fg">случаев согласованных действий участников торгов в 2025 году</div>
          </div>
        </div>
      </Reveal>
      {STATS.map((s, i) => (
        <Reveal key={s.label} delay={0.08 * (i + 1)} className="glass-card p-5">
          <s.icon className="h-5 w-5 text-fg-muted" strokeWidth={1.6} />
          <div className="num mt-4 text-[30px] leading-none tracking-[-0.03em] text-fg">
            <CountUp
              value={s.v}
              format={(n) => n.toLocaleString("ru-RU", { minimumFractionDigits: s.dec ?? 0, maximumFractionDigits: s.dec ?? 0 })}
            />
            <span className="text-[20px] text-fg-muted">{s.suffix}</span>
          </div>
          <div className="mt-2 text-[14px] leading-snug text-fg-muted">{s.label}</div>
        </Reveal>
      ))}
      <div className="text-[13px] text-fg-faint sm:col-span-3">Источник: статистика Комитета по конкуренции за 2025 год (kun.uz)</div>
    </div>
  );
}
