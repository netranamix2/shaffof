"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { LAYER_ICON } from "@/components/risk";
import type { Layer } from "@/lib/types";
import { cn } from "@/lib/utils";

const LAYERS: { id: Layer; letter: string; title: string; source: string; text: string; points: string[] }[] = [
  {
    id: "bids",
    letter: "A",
    title: "Ставки",
    source: "протоколы итогов",
    text: "При честной конкуренции ставки разбросаны. При сговоре они подозрительно близки, а «прикрывающие» стоят чуть выше победителя.",
    points: ["разброс ставок", "отрыв победителя от второго места", "цена победителя к стартовой"],
  },
  {
    id: "behavior",
    letter: "B",
    title: "Поведение",
    source: "все сделки",
    text: "Пары «заказчик — поставщик», почти нулевое снижение цены раз за разом, мало участников там, где их обычно много.",
    points: ["цена у стартовой", "заявки с разницей в минуты", "одинаковые цены"],
  },
  {
    id: "graph",
    letter: "C",
    title: "Связи",
    source: "граф совместных торгов",
    text: "Компании — точки, совместное участие — линии. Алгоритм выделяет группы, которые всегда ходят вместе.",
    points: ["ротация победителей", "«вечные проигравшие»", "закрепление за заказчиком"],
  },
  {
    id: "documents",
    letter: "D",
    title: "Документы",
    source: "метаданные заявок · демо",
    text: "В каждом Word- и PDF-файле записано, кто и когда его создал. Один автор у трёх «конкурентов» — сильная улика.",
    points: ["один автор", "создание с разницей в минуты", "одинаковые опечатки"],
  },
];

// Satellite positions in the 400×360 diagram.
const POS: Record<Layer, { x: number; y: number }> = {
  bids: { x: 80, y: 80 },
  behavior: { x: 320, y: 80 },
  graph: { x: 320, y: 280 },
  documents: { x: 80, y: 280 },
};
const C = { x: 200, y: 180 };

/** Four evidence layers: hover (or tap) a layer and its trace lights up in the diagram. */
export function LayersExplorer() {
  const [active, setActive] = useState<Layer>("bids");

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_440px]">
      <div className="space-y-2">
        {LAYERS.map((l) => {
          const on = active === l.id;
          const Icon = LAYER_ICON[l.id];
          return (
            <button
              key={l.id}
              type="button"
              onMouseEnter={() => setActive(l.id)}
              onFocus={() => setActive(l.id)}
              onClick={() => setActive(l.id)}
              className={cn(
                "glass block w-full p-5 text-left transition-all duration-500",
                on ? "!border-amber/40 !bg-white/[0.06]" : "opacity-70 hover:opacity-100",
              )}
            >
              <div className="relative flex items-start gap-4">
                <span
                  className={cn(
                    "num flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-semibold transition-all duration-500",
                    on ? "bg-amber text-[#1a1205] shadow-[0_0_22px_-2px_rgba(245,158,11,0.75)]" : "border border-white/10 text-fg-faint",
                  )}
                >
                  {l.letter}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <span className="flex items-center gap-2 text-lg font-medium tracking-tight">
                      <Icon className="h-4 w-4 stroke-[1.5] text-fg-muted" /> {l.title}
                    </span>
                    <span className="text-[11px] uppercase tracking-[0.14em] text-fg-faint">{l.source}</span>
                  </div>
                  <motion.div
                    initial={false}
                    animate={{ height: on ? "auto" : 0, opacity: on ? 1 : 0 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <p className="pt-2 text-[15px] leading-relaxed text-fg-muted">{l.text}</p>
                    <div className="flex flex-wrap gap-2 pt-3">
                      {l.points.map((p) => (
                        <span key={p} className="rounded-md border border-white/10 px-2 py-0.5 text-[12px] text-fg-muted">
                          {p}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="glass p-4">
        <svg viewBox="0 0 400 360" className="relative w-full" role="img" aria-label="Схема четырёх слоёв улик">
          <defs>
            <filter id="lx-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {LAYERS.map((l) => {
            const on = active === l.id;
            const p = POS[l.id];
            const len = Math.hypot(p.x - C.x, p.y - C.y);
            const ux = (p.x - C.x) / len;
            const uy = (p.y - C.y) / len;
            return (
              <g key={l.id}>
                <motion.line
                  x1={C.x + ux * 30}
                  y1={C.y + uy * 30}
                  x2={p.x - ux * 46}
                  y2={p.y - uy * 46}
                  strokeWidth={on ? 2 : 1}
                  strokeDasharray={on ? "0" : "3 5"}
                  animate={{ stroke: on ? "rgba(245,158,11,0.9)" : "rgba(255,255,255,0.14)" }}
                  transition={{ duration: 0.4 }}
                  filter={on ? "url(#lx-glow)" : undefined}
                />
                <motion.circle
                  cx={p.x}
                  cy={p.y}
                  r={46}
                  animate={{
                    fill: on ? "rgba(245,158,11,0.10)" : "rgba(255,255,255,0.025)",
                    stroke: on ? "rgba(245,158,11,0.65)" : "rgba(255,255,255,0.10)",
                  }}
                  transition={{ duration: 0.4 }}
                />
                <Glyph id={l.id} x={p.x} y={p.y} on={on} />
                <text
                  x={p.x}
                  y={p.y + (p.y < C.y ? -58 : 66)}
                  textAnchor="middle"
                  fontSize="12"
                  fill={on ? "#F59E0B" : "rgba(232,238,247,0.45)"}
                  style={{ transition: "fill .4s" }}
                >
                  {l.letter} · {l.title}
                </text>
              </g>
            );
          })}
          {/* the tender in the middle */}
          <circle cx={C.x} cy={C.y} r={30} fill="rgba(11,31,58,0.9)" stroke="rgba(255,255,255,0.25)" />
          <text x={C.x} y={C.y + 4} textAnchor="middle" fontSize="12" fill="#E8EEF7" fontWeight="500">
            лот
          </text>
        </svg>
        <p className="relative mt-2 px-2 pb-1 text-center text-[13px] text-fg-muted">
          Высокий риск — только когда совпадают сигналы из <span className="text-amber">двух и более</span> слоёв.
        </p>
      </div>
    </div>
  );
}

/** Tiny pictogram per layer, drawn in its satellite. */
function Glyph({ id, x, y, on }: { id: Layer; x: number; y: number; on: boolean }) {
  const c = on ? "#F59E0B" : "rgba(232,238,247,0.4)";
  const t = (dx: number, dy: number) => `${x + dx},${y + dy}`;
  if (id === "bids")
    return (
      <g>
        <line x1={x - 26} x2={x + 26} y1={y + 10} y2={y + 10} stroke="rgba(255,255,255,0.15)" />
        <line x1={x + 18} x2={x + 18} y1={y - 20} y2={y + 18} stroke={c} strokeDasharray="2 2" />
        {[6, 10, 13].map((dx, i) => (
          <motion.circle key={i} cx={x + dx} cy={y + 10} r={3.5} fill={c} animate={{ cx: on ? x + dx : x - 20 + i * 18 }} transition={{ type: "spring", stiffness: 120, damping: 14 }} />
        ))}
      </g>
    );
  if (id === "behavior")
    return (
      <motion.polyline
        points={[t(-26, 6), t(-14, 6), t(-8, -14), t(0, 16), t(6, -6), t(12, 6), t(26, 6)].join(" ")}
        fill="none"
        stroke={c}
        strokeWidth={1.8}
        strokeLinejoin="round"
        initial={false}
        animate={{ pathLength: on ? [0, 1] : 1 }}
        transition={{ duration: 0.8 }}
      />
    );
  if (id === "graph") {
    const pts = [
      [-16, -12],
      [14, -16],
      [20, 10],
      [-4, 18],
      [-20, 8],
    ];
    return (
      <g>
        {pts.map((a, i) => {
          const b = pts[(i + 1) % pts.length];
          return <line key={i} x1={x + a[0]} y1={y + a[1]} x2={x + b[0]} y2={y + b[1]} stroke={c} strokeWidth={1.2} opacity={0.8} />;
        })}
        {pts.map((a, i) => (
          <circle key={i} cx={x + a[0]} cy={y + a[1]} r={3.5} fill={c} />
        ))}
      </g>
    );
  }
  return (
    <g fill="none" stroke={c} strokeWidth={1.4}>
      {[-8, 0, 8].map((o) => (
        <path key={o} d={`M ${x - 12 + o} ${y - 16 + o / 2} h 16 l 6 6 v 20 h -22 z`} fill="rgba(6,11,22,0.6)" />
      ))}
    </g>
  );
}
