"use client";

import { motion } from "motion/react";
import { useState } from "react";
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
    source: "метаданные заявок, демо",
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

/** One interactive diagram: hover (or tap) a layer — its tie to the lot lights up. */
export function LayersExplorer() {
  const [active, setActive] = useState<Layer>("bids");

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_460px] lg:gap-16">
      <div className="border-t border-hairline">
        {LAYERS.map((l) => {
          const on = active === l.id;
          return (
            <button
              key={l.id}
              type="button"
              onMouseEnter={() => setActive(l.id)}
              onFocus={() => setActive(l.id)}
              onClick={() => setActive(l.id)}
              className="block w-full border-b border-hairline py-5 text-left"
            >
              <div className="flex items-baseline gap-5">
                <span className={cn("num w-5 text-[15px] transition-colors", on ? "text-fg" : "text-fg-faint")}>{l.letter}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className={cn("serif text-[30px] transition-colors", on ? "text-fg" : "text-fg-muted")}>{l.title}</span>
                    <span className="text-[13px] text-fg-faint">{l.source}</span>
                  </div>
                  <motion.div
                    initial={false}
                    animate={{ height: on ? "auto" : 0, opacity: on ? 1 : 0 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <p className="max-w-xl pt-2 text-[15px] leading-relaxed text-fg-muted">{l.text}</p>
                    <p className="num pt-2 text-[13px] text-fg-faint">{l.points.join(" · ")}</p>
                  </motion.div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div>
        <svg viewBox="0 0 400 360" className="w-full" role="img" aria-label="Схема четырёх слоёв улик">
          {LAYERS.map((l) => {
            const on = active === l.id;
            const p = POS[l.id];
            const len = Math.hypot(p.x - C.x, p.y - C.y);
            const ux = (p.x - C.x) / len;
            const uy = (p.y - C.y) / len;
            return (
              <g
                key={l.id}
                className="cursor-pointer"
                onMouseEnter={() => setActive(l.id)}
                onClick={() => setActive(l.id)}
              >
                <motion.line
                  x1={C.x + ux * 30}
                  y1={C.y + uy * 30}
                  x2={p.x - ux * 46}
                  y2={p.y - uy * 46}
                  strokeWidth={on ? 1.5 : 1}
                  strokeDasharray={on ? "0" : "3 5"}
                  animate={{ stroke: on ? "rgba(245,158,11,0.9)" : "rgba(255,255,255,0.16)" }}
                  transition={{ duration: 0.4 }}
                />
                <motion.circle
                  cx={p.x}
                  cy={p.y}
                  r={46}
                  fill="rgba(6,11,22,0.6)"
                  animate={{ stroke: on ? "rgba(232,238,247,0.6)" : "rgba(255,255,255,0.12)" }}
                  transition={{ duration: 0.4 }}
                />
                <Glyph id={l.id} x={p.x} y={p.y} on={on} />
                <text
                  x={p.x}
                  y={p.y + (p.y < C.y ? -58 : 68)}
                  textAnchor="middle"
                  fontSize="14"
                  fill={on ? "#e8eef7" : "#8d9bb3"}
                  style={{ transition: "fill .4s" }}
                >
                  {l.letter} · {l.title}
                </text>
              </g>
            );
          })}
          <circle cx={C.x} cy={C.y} r={30} fill="rgba(11,31,58,0.9)" stroke="rgba(255,255,255,0.3)" />
          <text x={C.x} y={C.y + 5} textAnchor="middle" fontSize="14" fill="#e8eef7">
            лот
          </text>
        </svg>
        <p className="mt-3 text-center text-[14px] text-fg-muted">
          Высокий риск — только когда совпадают сигналы из двух и более слоёв.
        </p>
      </div>
    </div>
  );
}

/** Tiny pictogram per layer, drawn in its satellite. */
function Glyph({ id, x, y, on }: { id: Layer; x: number; y: number; on: boolean }) {
  const c = on ? "#e8eef7" : "rgba(232,238,247,0.4)";
  const t = (dx: number, dy: number) => `${x + dx},${y + dy}`;
  if (id === "bids")
    return (
      <g>
        <line x1={x - 26} x2={x + 26} y1={y + 10} y2={y + 10} stroke="rgba(255,255,255,0.15)" />
        <line x1={x + 18} x2={x + 18} y1={y - 20} y2={y + 18} stroke={c} strokeDasharray="2 2" />
        {[6, 10, 13].map((dx, i) => (
          <motion.circle
            key={i}
            cx={x + dx}
            cy={y + 10}
            r={3.5}
            fill={c}
            animate={{ cx: on ? x + dx : x - 20 + i * 18 }}
            transition={{ type: "spring", stiffness: 120, damping: 14 }}
          />
        ))}
      </g>
    );
  if (id === "behavior")
    return (
      <motion.polyline
        points={[t(-26, 6), t(-14, 6), t(-8, -14), t(0, 16), t(6, -6), t(12, 6), t(26, 6)].join(" ")}
        fill="none"
        stroke={c}
        strokeWidth={1.6}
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
