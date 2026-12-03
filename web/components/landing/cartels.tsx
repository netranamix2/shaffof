"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Reveal } from "@/components/fx/reveal";
import { Term } from "@/components/help";
import { EASE, IL, IllusDefs, Stage, useIllusIds, VIEW } from "@/components/landing/illus";
import { api } from "@/lib/api";
import { fmtNum, fmtPct } from "@/lib/format";
import { cn } from "@/lib/utils";

/** "How Shaffof finds cartels": graph → inside the group → model. Visuals are schematic. */
export function CartelSteps() {
  const v = useQuery({ queryKey: ["validation"], queryFn: api.validation }).data;
  const auc = v?.labeled.roc_auc;
  const prec = v?.labeled.precision;
  return (
    <div>
      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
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
        <span className="bg-accent-grad rounded-full px-3 py-1 text-[13px] font-medium text-on-accent shadow-[0_4px_12px_-4px_rgba(59,91,253,0.5)]">AI-10</span>
        <span className="text-fg">сговор на торгах — ядро</span>
        <ArrowRight className="h-4 w-4 text-fg-faint" />
        <span className="rounded-full px-3 py-1 text-[13px] text-fg-muted ring-1 ring-inset ring-line-strong">AI-11</span>
        <span className="text-fg-muted">ценовые картели — следующий этап на том же движке</span>
      </Reveal>
    </div>
  );
}

function Step({ n, title, text, children }: { n: number; title: React.ReactNode; text: React.ReactNode; children: React.ReactNode }) {
  return (
    <Reveal delay={(n - 1) * 0.1} className="glass-card hoverable flex flex-col p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="num bg-accent-grad grid h-8 w-8 shrink-0 place-items-center rounded-full text-[14px] font-semibold text-on-accent shadow-[0_4px_12px_-4px_rgba(59,91,253,0.55)]">
          {n}
        </span>
        <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-fg">{title}</h3>
      </div>
      <Stage className="mt-5 h-[200px] p-3">{children}</Stage>
      <p className="mt-4 text-[15px] leading-relaxed text-fg-muted">{text}</p>
    </Reveal>
  );
}

const NODES = [
  [28, 30], [70, 18], [52, 70], [96, 52], [30, 120], [80, 108], [120, 140], [150, 30], [140, 92],
  [206, 50], [236, 92], [196, 120], [250, 140], [262, 36], [176, 160], [60, 158],
];
const EDGES = [
  [0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [4, 5], [5, 3], [5, 6], [3, 8], [7, 8], [1, 7], [6, 14], [15, 4], [15, 6],
  [8, 9], [9, 10], [10, 11], [11, 9], [9, 13], [10, 12], [11, 14], [12, 13], [10, 13], [11, 12],
];
const GROUP = [9, 10, 11, 12, 13];

/** Context graph draws in grey, then the group's edges in the accent; its nodes pop in turn. */
function GroupGraph() {
  const reduce = useReducedMotion();
  const ids = useIllusIds();
  const g = (i: number) => GROUP.includes(i);
  return (
    <svg viewBox="0 0 290 180" className="h-full w-full overflow-visible" aria-hidden="true">
      <IllusDefs ids={ids} />
      <motion.ellipse
        cx="230"
        cy="92"
        rx="58"
        ry="68"
        fill="rgba(59,91,253,0.06)"
        stroke={ids.fill("grad")}
        strokeOpacity="0.55"
        strokeWidth="1.5"
        strokeDasharray="0.1 6"
        strokeLinecap="round"
        initial={reduce ? false : { opacity: 0, scale: 0.7 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={VIEW}
        transition={{ delay: 1.1, duration: 0.5, ease: EASE }}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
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
            stroke={hot ? ids.fill("grad") : IL.ctxLine}
            strokeWidth={IL.sw}
            strokeLinecap="round"
            initial={reduce ? false : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={VIEW}
            transition={{ duration: 0.5, delay: hot ? 0.6 + i * 0.03 : i * 0.02, ease: EASE }}
          />
        );
      })}
      {NODES.map(([x, y], i) => (
        <motion.circle
          key={i}
          cx={x}
          cy={y}
          r={g(i) ? 7 : 4.5}
          fill={g(i) ? ids.fill("gradV") : "#B8C1D3"}
          filter={g(i) ? ids.filter : undefined}
          stroke={IL.paper}
          strokeWidth={IL.sw}
          initial={reduce ? false : { scale: 0 }}
          whileInView={{ scale: 1 }}
          viewport={VIEW}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
          transition={{ delay: g(i) ? 0.8 + GROUP.indexOf(i) * 0.08 : 0.1 + i * 0.02, duration: 0.3, ease: EASE }}
        />
      ))}
      <motion.text
        x="230"
        y="176"
        fontSize="11"
        fontWeight="600"
        fill={IL.a1}
        textAnchor="middle"
        initial={reduce ? false : { opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={VIEW}
        transition={{ delay: 1.3 }}
      >
        группа
      </motion.text>
    </svg>
  );
}

// rows: three rotating winners + two perennial losers
const WINS = [0, 1, 2, 0, 1, 2, 0, 1];
const ROWS = ["А", "Б", "В", "Г", "Д"];

/** Win matrix: firms × lots over time. Wins pop in order; two rows never win. */
function Rotation() {
  const reduce = useReducedMotion();
  return (
    <div className="flex h-full flex-col">
      <div className="grid flex-1 grid-rows-5">
        {ROWS.map((r, ri) => {
          const loser = ri > 2;
          return (
            <div key={r} className="flex items-center gap-2 border-b border-dashed border-line last:border-0">
              <span
                className={cn(
                  "grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10.5px] font-semibold",
                  loser ? "bg-surface-2 text-fg-faint ring-1 ring-inset ring-line" : "bg-amber/[0.08] text-amber",
                )}
              >
                {r}
              </span>
              <div className="grid flex-1 grid-cols-8">
                {WINS.map((w, ci) => (
                  <div key={ci} className="flex justify-center">
                    {w === ri ? (
                      <motion.span
                        className="bg-accent-grad block h-3.5 w-3.5 rounded-full shadow-[0_2px_6px_-1px_rgba(59,91,253,0.5)] ring-2 ring-paper"
                        initial={reduce ? false : { scale: 0, opacity: 0 }}
                        whileInView={{ scale: 1, opacity: 1 }}
                        viewport={VIEW}
                        transition={{ delay: 0.2 + ci * 0.11, duration: 0.3, ease: EASE }}
                      />
                    ) : (
                      <span className="block h-1.5 w-1.5 rounded-full bg-[#DCE1EC]" />
                    )}
                  </div>
                ))}
              </div>
              {loser && <span className="whitespace-nowrap rounded-full bg-surface-2 px-1.5 text-[10.5px] text-fg-faint ring-1 ring-inset ring-line">0 побед</span>}
            </div>
          );
        })}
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
    <div className="flex h-full flex-col justify-between p-1">
      <div className="flex flex-wrap gap-1.5">
        {sources.map((s, i) => (
          <motion.span
            key={s.c}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEW}
            transition={{ delay: 0.1 + i * 0.1, duration: 0.35, ease: EASE }}
            className={cn(
              "rounded-full px-2.5 py-1 text-[12px] ring-1 ring-inset",
              s.r === "проверка" ? "bg-ok/[0.08] text-[#0B7F7E] ring-ok/25" : "bg-paper text-fg-muted ring-line",
            )}
          >
            {s.c} <span className="opacity-70">· {s.r}</span>
          </motion.span>
        ))}
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <span className="text-[12.5px] text-fg-faint">
            <Term k="roc_auc">ROC-AUC</Term> на отложенной выборке
          </span>
          <span className="num text-[30px] font-semibold leading-none tracking-[-0.03em] text-fg">{auc ? fmtNum(auc, 3) : "—"}</span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#EEF1F7]">
          {auc ? (
            <motion.div
              className="bg-accent-grad h-full rounded-full"
              initial={reduce ? false : { width: 0 }}
              whileInView={{ width: `${auc * 100}%` }}
              viewport={VIEW}
              transition={{ duration: 1.1, delay: 0.3, ease: EASE }}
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
