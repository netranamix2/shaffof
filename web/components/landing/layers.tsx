"use client";

import { Activity, FileText, Network, Rows3 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Term } from "@/components/help";
import { EASE, IL, IllusDefs, Stage, useIllusIds } from "@/components/landing/illus";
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
                    "grid h-10 w-10 place-items-center rounded-xl transition-all duration-300",
                    on ? "bg-accent-grad text-on-accent shadow-[0_6px_16px_-6px_rgba(59,91,253,0.6)]" : "bg-amber/[0.08] text-amber",
                  )}
                >
                  <l.icon className="h-5 w-5" strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[18px] font-semibold tracking-[-0.02em] text-fg">
                    {l.title}
                    <span className="num rounded px-1 text-[11px] font-medium leading-[16px] text-fg-faint ring-1 ring-inset ring-line-strong">
                      {l.letter}
                    </span>
                  </div>
                  <div className="text-[13px] text-fg-faint">{l.source}</div>
                </div>
              </div>
              <Stage className="mt-4 h-[128px] p-3">
                <Illustration id={l.id} on={on} />
              </Stage>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.35, ease: EASE }}
                    className="overflow-hidden"
                  >
                    <p className="prose-w pt-4 text-[15px] leading-relaxed text-fg-muted">{l.text}</p>
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {l.points.map((p) => (
                  <span
                    key={p}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[12.5px] ring-1 ring-inset transition-colors duration-300",
                      on ? "bg-amber/[0.06] text-amber ring-amber/20" : "text-fg-muted ring-line",
                    )}
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-8 flex justify-center">
        <div className="glass inline-flex items-center gap-3 !rounded-full px-5 py-2.5 text-[15px] text-fg">
          <span className="bg-accent-grad h-2 w-2 shrink-0 rounded-full" />
          <span>
            Высокий <Term k="risk">риск</Term> — только когда совпадают сигналы из двух и более <Term k="layer">слоёв</Term>
          </span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Illustrations (schematic, not data). Shared system: see components/landing/illus.tsx */

function Illustration({ id, on }: { id: Layer; on: boolean }) {
  if (id === "bids") return <BidLadder on={on} />;
  if (id === "behavior") return <PriceHistogram on={on} />;
  if (id === "graph") return <MiniGraph on={on} />;
  return <Files on={on} />;
}

/** Honest bids are spread; when the card is active they converge just under the start price. */
function BidLadder({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  const ids = useIllusIds();
  const honest = [0.5, 0.64, 0.77, 0.9];
  const rigged = [0.85, 0.87, 0.885, 0.9];
  const w = on || reduce ? rigged : honest;
  return (
    <svg viewBox="0 0 300 100" className="h-full w-full overflow-visible" aria-hidden="true">
      <IllusDefs ids={ids} />
      {w.map((f, i) => (
        <g key={i}>
          <rect x="0" y={6 + i * 23} width="290" height="14" rx="7" fill="#EEF1F7" />
          <motion.rect
            x="0"
            y={6 + i * 23}
            height="14"
            rx="7"
            fill={i === 0 ? ids.fill("grad") : IL.ctx}
            filter={i === 0 ? ids.filter : undefined}
            initial={reduce ? false : { width: 14 }}
            animate={{ width: f * 290 }}
            transition={{ duration: 0.6, delay: i * 0.06, ease: EASE }}
          />
        </g>
      ))}
      <line x1="263" x2="263" y1="0" y2="100" stroke={IL.muted} strokeWidth={IL.sw} strokeLinecap="round" strokeDasharray="0.1 5" />
    </svg>
  );
}

/** Deals by final/start price: a spike right at the start price. */
function PriceHistogram({ on }: { on: boolean }) {
  const ids = useIllusIds();
  const reduce = useReducedMotion();
  const h = [0.18, 0.22, 0.26, 0.3, 0.34, 0.38, 0.42, 0.46, 0.55, 1];
  return (
    <div className="flex h-full flex-col">
      <svg viewBox="0 0 300 80" className="w-full flex-1 overflow-visible" aria-hidden="true">
        <IllusDefs ids={ids} />
        <line x1="0" x2="300" y1="79" y2="79" stroke={IL.ctxLine} strokeWidth={IL.sw} strokeLinecap="round" />
        {h.map((v, i) => {
          const last = i === h.length - 1;
          return (
            <motion.rect
              key={i}
              x={i * 30 + 4}
              width="22"
              rx="5"
              fill={last ? ids.fill("gradV") : IL.ctx}
              filter={last ? ids.filter : undefined}
              opacity={last && !on ? 0.75 : 1}
              initial={reduce ? false : { height: 0, y: 78 }}
              whileInView={{ height: v * 72, y: 78 - v * 72 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: i * 0.05, ease: EASE }}
            />
          );
        })}
      </svg>
      <div className="num mt-1.5 flex justify-between text-[11px] text-fg-faint">
        <span>80% стартовой</span>
        <span className={cn("transition-colors", on && "font-medium text-amber")}>98–100%</span>
      </div>
    </div>
  );
}

const GN = [
  [30, 22], [70, 70], [110, 30], [150, 78], [60, 48], [262, 22], [272, 78], [130, 56],
  [200, 40], [214, 74], [236, 54],
];
const GE = [
  [0, 4], [4, 1], [4, 2], [2, 7], [7, 3], [1, 7], [7, 8], [3, 9], [8, 5], [5, 10], [6, 10], [8, 10], [9, 10], [8, 9],
];
const CLUSTER = [8, 9, 10];

/** Co-bidding graph: one tight group lights up in the accent. */
function MiniGraph({ on }: { on: boolean }) {
  const ids = useIllusIds();
  const inC = (i: number) => CLUSTER.includes(i);
  return (
    <svg viewBox="0 0 300 100" className="h-full w-full overflow-visible" aria-hidden="true">
      <IllusDefs ids={ids} />
      <motion.circle
        cx="217"
        cy="56"
        r="34"
        fill="rgba(59,91,253,0.06)"
        stroke={ids.fill("grad")}
        strokeOpacity="0.5"
        strokeWidth="1.5"
        strokeDasharray="0.1 5"
        strokeLinecap="round"
        initial={false}
        animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0.8 }}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
        transition={{ duration: 0.4, ease: EASE }}
      />
      {GE.map(([a, b], i) => {
        const hot = inC(a) && inC(b) && on;
        return (
          <line
            key={i}
            x1={GN[a][0]}
            y1={GN[a][1]}
            x2={GN[b][0]}
            y2={GN[b][1]}
            stroke={hot ? ids.fill("grad") : IL.ctxLine}
            strokeWidth={IL.sw}
            strokeLinecap="round"
            style={{ transition: "stroke .35s" }}
          />
        );
      })}
      {GN.map(([x, y], i) => {
        const hot = inC(i) && on;
        return (
          <motion.circle
            key={i}
            cx={x}
            cy={y}
            initial={false}
            animate={{ r: hot ? 6.5 : 4.5 }}
            transition={{ duration: 0.3, delay: hot ? CLUSTER.indexOf(i) * 0.08 : 0, ease: EASE }}
            fill={hot ? ids.fill("gradV") : "#B8C1D3"}
            filter={hot ? ids.filter : undefined}
            stroke={IL.paper}
            strokeWidth={IL.sw}
          />
        );
      })}
    </svg>
  );
}

/** Three «competing» applications; their metadata cards reveal one shared author. */
function Files({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  const show = on || !!reduce;
  return (
    <div className="relative flex h-full items-center justify-center gap-4">
      {/* the thread that ties the three author tags together */}
      <motion.div
        aria-hidden
        className="bg-accent-grad absolute left-1/2 top-[78%] h-[2px] w-[232px] -translate-x-1/2 origin-left rounded-full"
        initial={false}
        animate={{ scaleX: show ? 1 : 0, opacity: show ? 0.7 : 0 }}
        transition={{ duration: 0.6, delay: show ? 0.5 : 0, ease: EASE }}
      />
      {["А", "Б", "В"].map((n, i) => (
        <motion.div
          key={n}
          initial={false}
          animate={{ rotate: on ? (i - 1) * 3 : 0, y: on && i === 1 ? -3 : 0 }}
          transition={{ duration: 0.4, ease: EASE }}
          className="relative h-[96px] w-[74px] rounded-lg bg-paper p-2 shadow-[0_1px_2px_rgba(16,24,64,0.06),0_6px_14px_-6px_rgba(16,24,64,0.14)] ring-1 ring-line"
        >
          <div className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C9D0DF]" />
            <span className="text-[8.5px] font-medium text-fg-faint">Заявка {n}</span>
          </div>
          <div className="mt-1.5 space-y-1.5">
            {[0.9, 0.7, 0.8].map((w, k) => (
              <div key={k} className="h-[3px] rounded-full bg-[#E6E9F2]" style={{ width: `${w * 100}%` }} />
            ))}
          </div>
          <motion.div
            initial={false}
            animate={{ opacity: show ? 1 : 0.55, y: 0 }}
            transition={{ delay: show ? 0.1 + i * 0.16 : 0, duration: 0.3 }}
            className={cn(
              "num absolute inset-x-1.5 bottom-2 rounded-md px-1 py-0.5 text-center text-[8.5px] font-medium ring-1 ring-inset transition-colors duration-300",
              show ? "bg-amber/[0.08] text-amber ring-amber/25" : "bg-surface-2 text-fg-faint ring-line",
            )}
          >
            автор: user01
          </motion.div>
        </motion.div>
      ))}
    </div>
  );
}
