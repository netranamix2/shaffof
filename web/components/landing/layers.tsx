"use client";

import { Activity, FileText, Network, Rows3 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Term } from "@/components/help";
import type { Layer } from "@/lib/types";
import { cn } from "@/lib/utils";

const LAYERS: {
  id: Layer;
  letter: string;
  title: string;
  source: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  text: string;
  points: string[];
}[] = [
  {
    id: "bids",
    letter: "A",
    title: "Ставки",
    source: "протоколы итогов",
    icon: Rows3,
    text: "При честной конкуренции ставки разбросаны. При сговоре они подозрительно близки, а «прикрывающие» стоят чуть выше победителя.",
    points: ["разброс ставок", "отрыв победителя", "цена к стартовой"],
  },
  {
    id: "behavior",
    letter: "B",
    title: "Поведение",
    source: "все сделки",
    icon: Activity,
    text: "Почти нулевое снижение цены раз за разом, мало участников там, где их обычно много, пары «заказчик — поставщик», заявки с разницей в минуты.",
    points: ["цена у стартовой", "заявки в минуты", "одинаковые цены"],
  },
  {
    id: "graph",
    letter: "C",
    title: "Связи",
    source: "граф совместных торгов",
    icon: Network,
    text: "Компании — точки, совместное участие — линии. Алгоритм выделяет группы, которые всегда ходят вместе, и смотрит, как они делят победы.",
    points: ["ротация побед", "«вечные проигравшие»", "закрепление за заказчиком"],
  },
  {
    id: "documents",
    letter: "D",
    title: "Документы",
    source: "метаданные заявок · демо",
    icon: FileText,
    text: "В каждом Word- и PDF-файле записано, кто и когда его создал. Один автор у трёх «конкурентов» — сильная улика.",
    points: ["один автор", "создание в минуты", "одинаковые опечатки"],
  },
];

/** 2×2 cards, one per layer. Hover or tap a card: it expands with a plain explanation. */
export function LayersDiagram() {
  const [active, setActive] = useState<Layer>("bids");

  return (
    <div>
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        {LAYERS.map((l) => {
          const on = active === l.id;
          return (
            <div
              key={l.id}
              data-on={on}
              role="button"
              tabIndex={0}
              aria-expanded={on}
              onMouseEnter={() => setActive(l.id)}
              onFocus={() => setActive(l.id)}
              onClick={() => setActive(l.id)}
              className="glass-card hoverable cursor-pointer p-5 outline-none sm:p-6"
            >
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "grid h-10 w-10 place-items-center rounded-xl transition-colors",
                    on ? "bg-amber text-on-accent" : "bg-amber/10 text-amber",
                  )}
                >
                  <l.icon className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[18px] font-medium text-fg">
                    {l.title}
                    <span className="num rounded px-1 text-[11px] font-medium leading-[16px] text-fg-faint ring-1 ring-inset ring-line-strong">
                      {l.letter}
                    </span>
                  </div>
                  <div className="text-[13px] text-fg-faint">{l.source}</div>
                </div>
              </div>
              <div className="mt-4 h-[120px] rounded-xl border border-line bg-surface-2 p-3">
                <Illustration id={l.id} on={on} />
              </div>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <p className="pt-4 text-[15px] leading-relaxed text-fg-muted">{l.text}</p>
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {l.points.map((p) => (
                  <span key={p} className="rounded-full border border-white/10 px-2.5 py-1 text-[12.5px] text-fg-muted">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-8 flex justify-center">
        <div className="inline-flex items-center gap-3 rounded-full border border-amber/30 bg-amber/[0.06] px-5 py-2.5 text-[15px] text-fg">
          <span className="h-2 w-2 shrink-0 rounded-full bg-amber" />
          <span>
            Высокий <Term k="risk">риск</Term> — только когда совпадают сигналы из двух и более <Term k="layer">слоёв</Term>
          </span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Illustrations (schematic, not data). */

function Illustration({ id, on }: { id: Layer; on: boolean }) {
  if (id === "bids") return <BidLadder on={on} />;
  if (id === "behavior") return <PriceHistogram on={on} />;
  if (id === "graph") return <MiniGraph on={on} />;
  return <Files on={on} />;
}

const spring = { type: "spring", stiffness: 110, damping: 16 } as const;

function BidLadder({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  // honest spread vs collusive: bars converge when active
  const honest = [0.48, 0.63, 0.78, 0.9];
  const rigged = [0.84, 0.86, 0.875, 0.9];
  const w = on || reduce ? rigged : honest;
  return (
    <svg viewBox="0 0 300 96" className="h-full w-full" preserveAspectRatio="none" aria-hidden="true">
      {w.map((f, i) => (
        <motion.rect
          key={i}
          x="0"
          y={4 + i * 23}
          height="15"
          rx="4"
          fill={i === 0 ? "#1D4ED8" : "#CBD5E1"}
          initial={false}
          animate={{ width: f * 290 }}
          transition={{ ...spring, delay: i * 0.05 }}
        />
      ))}
      <line x1="261" x2="261" y1="0" y2="96" stroke="#64748B" strokeDasharray="3 3" />
    </svg>
  );
}

function PriceHistogram({ on }: { on: boolean }) {
  // share of deals by "final / start price" bin, 80…100%: a spike in the last bin
  const h = [0.18, 0.22, 0.26, 0.3, 0.34, 0.38, 0.42, 0.46, 0.55, 1];
  return (
    <div className="flex h-full flex-col">
      <svg viewBox="0 0 300 80" className="w-full flex-1" preserveAspectRatio="none" aria-hidden="true">
        {h.map((v, i) => {
          const last = i === h.length - 1;
          return (
            <motion.rect
              key={i}
              x={i * 30 + 3}
              width="24"
              rx="3"
              fill={last ? (on ? "#1D4ED8" : "rgba(29,78,216,0.55)") : "#CBD5E1"}
              initial={{ height: 0, y: 80 }}
              whileInView={{ height: v * 76, y: 80 - v * 76 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
            />
          );
        })}
      </svg>
      <div className="num mt-1 flex justify-between text-[10.5px] text-fg-faint">
        <span>80%</span>
        <span className={on ? "text-amber" : ""}>98–100% стартовой</span>
      </div>
    </div>
  );
}

const GN = [
  [30, 22], [70, 70], [110, 30], [150, 78], [60, 48], [250, 26], [270, 74], [130, 56],
  [200, 40], [212, 70], [232, 52],
];
const GE = [
  [0, 4], [4, 1], [4, 2], [2, 7], [7, 3], [1, 7], [7, 8], [3, 9], [8, 5], [5, 10], [6, 10], [8, 10], [9, 10], [8, 9],
];
const CLUSTER = [8, 9, 10];

function MiniGraph({ on }: { on: boolean }) {
  const inC = (i: number) => CLUSTER.includes(i);
  return (
    <svg viewBox="0 0 300 96" className="h-full w-full" aria-hidden="true">
      {GE.map(([a, b], i) => {
        const hot = inC(a) && inC(b);
        return (
          <line
            key={i}
            x1={GN[a][0]}
            y1={GN[a][1]}
            x2={GN[b][0]}
            y2={GN[b][1]}
            stroke={hot && on ? "#1D4ED8" : "#CBD5E1"}
            strokeWidth={hot && on ? 2 : 1}
            style={{ transition: "stroke .4s" }}
          />
        );
      })}
      {on && <circle cx="215" cy="54" r="30" fill="none" stroke="rgba(29,78,216,0.45)" strokeDasharray="3 5" className="flow-dash" />}
      {GN.map(([x, y], i) => (
        <motion.circle
          key={i}
          cx={x}
          cy={y}
          initial={false}
          animate={{ r: inC(i) && on ? 6 : 4.5 }}
          fill={inC(i) && on ? "#1D4ED8" : "#94A3B8"}
          stroke="#F8FAFC"
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}

function Files({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  return (
    <div className="relative flex h-full items-center justify-center gap-3">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          initial={false}
          animate={{ rotate: on ? (i - 1) * 4 : 0, y: on ? (i === 1 ? -4 : 0) : 0 }}
          transition={spring}
          className="relative h-[88px] w-[72px] rounded-md border border-line-strong bg-paper p-2"
        >
          <div className="space-y-1.5">
            {[0.9, 0.7, 0.8, 0.5].map((w, k) => (
              <div key={k} className="h-1 rounded bg-white/15" style={{ width: `${w * 100}%` }} />
            ))}
          </div>
          <div className="absolute right-0 top-0 h-3 w-3 rounded-bl bg-white/10" />
          <motion.div
            initial={false}
            animate={{ opacity: on || reduce ? 1 : 0, scale: on || reduce ? 1 : 1.4 }}
            transition={{ delay: on ? 0.15 + i * 0.18 : 0, duration: 0.3 }}
            className="num absolute bottom-2 left-1/2 -translate-x-1/2 -rotate-6 whitespace-nowrap rounded border border-amber/70 px-1 text-[9px] text-amber"
          >
            автор: user01
          </motion.div>
        </motion.div>
      ))}
    </div>
  );
}
