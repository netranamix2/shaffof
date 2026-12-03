"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Reveal } from "@/components/fx/reveal";
import { Term } from "@/components/help";
import { api } from "@/lib/api";
import { fmtNum, fmtPct } from "@/lib/format";

const VIEW = { once: true, amount: 0.5 } as const;

/** "How Shaffof finds cartels": graph → inside the group → model. Visuals are schematic. */
export function CartelSteps() {
  const v = useQuery({ queryKey: ["validation"], queryFn: api.validation }).data;
  const auc = v?.labeled.roc_auc;
  const prec = v?.labeled.precision;
  return (
    <div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Step n={1} title="Граф находит группы" text="Совместные торги складываются в граф. Компании, которые раз за разом участвуют вместе, выделяются в группу.">
          <GroupGraph />
        </Step>
        <Step
          n={2}
          title={
            <>
              Внутри группы — <Term k="rotation">ротация</Term>
            </>
          }
          text={
            <>
              Победы переходят по кругу, а часть участников не выигрывает никогда: <Term k="loser">«вечные проигравшие»</Term> нужны для вида.
            </>
          }
        >
          <Rotation />
        </Step>
        <Step
          n={3}
          title="Модель оценивает группу"
          text="Модель обучена на доказанных картелях Швейцарии и Японии и отдельно проверена на итальянских данных."
        >
          <ModelScore auc={auc} prec={prec} />
        </Step>
      </div>
      <Reveal className="mt-6 flex flex-wrap items-center gap-3 text-[15px]">
        <span className="rounded-full bg-amber px-3 py-1 text-[13px] font-medium text-on-accent">AI-10</span>
        <span className="text-fg">сговор на торгах — ядро</span>
        <ArrowRight className="h-4 w-4 text-fg-faint" />
        <span className="rounded-full border border-white/15 px-3 py-1 text-[13px] text-fg-muted">AI-11</span>
        <span className="text-fg-muted">ценовые картели — следующий этап на том же движке</span>
      </Reveal>
    </div>
  );
}

function Step({ n, title, text, children }: { n: number; title: React.ReactNode; text: React.ReactNode; children: React.ReactNode }) {
  return (
    <Reveal delay={(n - 1) * 0.12} className="glass-card flex flex-col p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="num grid h-8 w-8 place-items-center rounded-full border border-amber/50 text-[14px] text-amber">{n}</span>
        <h3 className="text-[19px] font-medium text-fg">{title}</h3>
      </div>
      <div className="mt-5 h-[190px] rounded-xl border border-line bg-surface-2 p-3">{children}</div>
      <p className="mt-4 text-[15px] leading-relaxed text-fg-muted">{text}</p>
    </Reveal>
  );
}

const NODES = [
  [28, 30], [70, 18], [52, 70], [96, 52], [30, 120], [80, 108], [120, 140], [150, 30], [140, 92],
  [206, 50], [236, 92], [196, 120], [250, 140], [262, 30], [176, 160], [60, 158],
];
const EDGES = [
  [0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [4, 5], [5, 3], [5, 6], [3, 8], [7, 8], [1, 7], [6, 14], [15, 4], [15, 6],
  [8, 9], [9, 10], [10, 11], [11, 9], [9, 13], [10, 12], [11, 14], [12, 13], [10, 13], [11, 12],
];
const GROUP = [9, 10, 11, 12, 13];

function GroupGraph() {
  const reduce = useReducedMotion();
  const g = (i: number) => GROUP.includes(i);
  return (
    <svg viewBox="0 0 290 180" className="h-full w-full" aria-hidden="true">
      <motion.ellipse
        cx="230"
        cy="92"
        rx="58"
        ry="68"
        fill="rgba(29,78,216,0.05)"
        stroke="rgba(29,78,216,0.5)"
        strokeDasharray="4 5"
        initial={reduce ? false : { opacity: 0, scale: 0.6 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={VIEW}
        transition={{ delay: 0.9, duration: 0.6 }}
        style={{ transformOrigin: "230px 92px" }}
      />
      {EDGES.map(([a, b], i) => {
        const hot = g(a) && g(b);
        return (
          <motion.line
            key={i}
            x1={NODES[a][0]}
            y1={NODES[a][1]}
            x2={NODES[b][0]}
            y2={NODES[b][1]}
            stroke={hot ? "#1D4ED8" : "#CBD5E1"}
            strokeWidth={hot ? 1.8 : 1}
            initial={reduce ? false : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={VIEW}
            transition={{ duration: 0.6, delay: hot ? 0.6 + i * 0.03 : i * 0.02 }}
          />
        );
      })}
      {NODES.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={g(i) ? 6 : 4.5} fill={g(i) ? "#1D4ED8" : "#94A3B8"} stroke="#F8FAFC" strokeWidth="2" />
      ))}
      <text x="230" y="174" fontSize="11" fill="#1D4ED8" textAnchor="middle">
        группа
      </text>
    </svg>
  );
}

// rows: three rotating winners + two perennial losers
const WINS = [0, 1, 2, 0, 1, 2, 0, 1];
const ROWS = ["А", "Б", "В", "Г", "Д"];

function Rotation() {
  const reduce = useReducedMotion();
  return (
    <div className="flex h-full flex-col">
      <div className="grid flex-1 grid-rows-5">
        {ROWS.map((r, ri) => (
          <div key={r} className="flex items-center gap-2 border-b border-white/[0.05] last:border-0">
            <span className={`w-4 text-[12px] ${ri > 2 ? "text-fg-faint" : "text-fg-muted"}`}>{r}</span>
            <div className="grid flex-1 grid-cols-8">
              {WINS.map((w, ci) => (
                <div key={ci} className="flex justify-center">
                  {w === ri ? (
                    <motion.span
                      className="block h-3 w-3 rounded-full bg-amber"
                      initial={reduce ? false : { scale: 0 }}
                      whileInView={{ scale: 1 }}
                      viewport={VIEW}
                      transition={{ delay: 0.2 + ci * 0.12, type: "spring", stiffness: 300, damping: 15 }}
                    />
                  ) : (
                    <span className="block h-1 w-1 rounded-full bg-white/15" />
                  )}
                </div>
              ))}
            </div>
            {ri > 2 && <span className="whitespace-nowrap text-[11px] text-fg-faint">0 побед</span>}
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-fg-faint">
        <span>лоты по времени →</span>
        <span>Г, Д — вечные проигравшие</span>
      </div>
    </div>
  );
}

function ModelScore({ auc, prec }: { auc?: number; prec?: number }) {
  const reduce = useReducedMotion();
  const sources = [
    { c: "Швейцария", r: "обучение" },
    { c: "Япония", r: "обучение" },
    { c: "Италия", r: "проверка" },
  ];
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex flex-wrap gap-1.5">
        {sources.map((s) => (
          <span key={s.c} className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[12px] text-fg-muted">
            {s.c} <span className="text-fg-faint">· {s.r}</span>
          </span>
        ))}
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <span className="text-[12.5px] text-fg-faint">
            <Term k="roc_auc">ROC-AUC</Term> на отложенной выборке
          </span>
          <span className="num text-[28px] leading-none text-fg">{auc ? fmtNum(auc, 3) : "—"}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.07]">
          {auc ? (
            <motion.div
              className="h-full rounded-full bg-amber"
              initial={reduce ? false : { width: 0 }}
              whileInView={{ width: `${auc * 100}%` }}
              viewport={VIEW}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
            />
          ) : null}
        </div>
        <div className="mt-2 text-[12.5px] text-fg-faint">
          <Term k="precision">точность</Term> {prec ? fmtPct(prec, 1) : "—"} · из validation/metrics.json
        </div>
      </div>
    </div>
  );
}
