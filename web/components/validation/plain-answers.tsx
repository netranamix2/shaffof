"use client";

import { BrainCircuit, Radar, ShieldCheck } from "lucide-react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { CountUp } from "@/components/fx/count-up";
import { Term } from "@/components/help";
import { fmtNum, fmtPct } from "@/lib/format";
import type { ValidationMetrics } from "@/lib/types";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;
const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

/**
 * Three questions a non-technical jury asks, each answered with one number and one sentence.
 * Every figure comes from GET /validation (validation/metrics.json); nothing is typed in by hand.
 * `compact` (landing): top-3 signals and no secondary figures, so the block shows at most three numbers.
 */
export function PlainAnswers({ v, compact = false }: { v: ValidationMetrics; compact?: boolean }) {
  const s = v.synthetic_in_real;
  const hasSynth = num(s.n_lots) && s.n_lots > 0 && num(s.ours.recall_at_fpr5);
  const rules = Object.values(s.baselines ?? {}).map((b) => b.recall_at_fpr5).filter(num);
  const ruleMax = rules.length ? Math.max(...rules) : undefined;
  const auc = v.labeled.roc_auc;
  const hasAuc = num(auc) && auc > 0 && num(v.labeled.test_size) && v.labeled.test_size > 0;
  const signals = (v.explainability ?? [])
    .filter((r) => r.model === "risk_scoring")
    .sort((a, b) => b.importance - a.importance)
    .slice(0, compact ? 3 : 5);

  return (
    <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
      <Answer
        i={0}
        icon={<Radar />}
        q="Сколько сговоров находит?"
        value={hasSynth ? <CountUp value={s.ours.recall_at_fpr5 * 100} format={(n) => `${n.toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`} /> : "—"}
        sentence={
          hasSynth ? (
            <>
              картелей, подмешанных в реальные лоты, находит Shaffof — и ложных тревог при этом не больше 5%. Простые правила («цена ≥ 98%
              стартовой», «один участник») при тех же условиях находят{" "}
              {num(ruleMax) ? (ruleMax === 0 ? <b className="font-semibold text-fg">ни одного</b> : <b className="font-semibold text-fg">{fmtPct(ruleMax, 1)}</b>) : "—"}.
            </>
          ) : (
            "Проверка на картелях в реальных лотах ещё не рассчитана."
          )
        }
      >
        {hasSynth && <VersusBars ours={s.ours.recall_at_fpr5} rules={ruleMax ?? 0} showValues={!compact} />}
      </Answer>

      <Answer
        i={1}
        icon={<ShieldCheck />}
        q="Проверено на настоящих картелях?"
        value={hasAuc ? <CountUp value={auc} format={(n) => fmtNum(n, 3)} /> : "—"}
        valueNote={
          <>
            <Term k="roc_auc">ROC-AUC</Term> из 1
          </>
        }
        sentence={
          hasAuc ? (
            <>
              На доказанных картелях Швейцарии и Японии, которых модель не видела при обучении: из пары «картельный и честный тендер» она в{" "}
              <b className="font-semibold text-fg">{Math.round(auc * 10)} случаях из 10</b> правильно называет картельный.
            </>
          ) : (
            "Проверка на доказанных картелях ещё не рассчитана."
          )
        }
      >
        {hasAuc && <AucScale auc={auc} />}
      </Answer>

      <Answer i={2} icon={<BrainCircuit />} q="Почему система так решает?" sentence="Сильнее всего на оценку риска влияют эти признаки — их видит и следователь в каждом деле.">
        {signals.length > 0 ? <SignalBars rows={signals} /> : <p className="text-[14px] text-fg-faint">Вклад признаков ещё не рассчитан.</p>}
      </Answer>
    </div>
  );
}

function Answer({
  i,
  icon,
  q,
  value,
  valueNote,
  sentence,
  children,
}: {
  i: number;
  icon: React.ReactNode;
  q: string;
  value?: React.ReactNode;
  valueNote?: React.ReactNode;
  sentence: React.ReactNode;
  children?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.article
      initial={reduce ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.5, delay: i * 0.08, ease: EASE }}
      className="panel lift flex min-w-0 flex-col p-6"
    >
      <div className="flex items-center gap-2.5">
        <span className="bg-accent-grad grid h-9 w-9 shrink-0 place-items-center rounded-[11px] text-on-accent shadow-[0_6px_16px_-6px_rgba(59,91,253,0.6)] [&_svg]:h-[18px] [&_svg]:w-[18px] [&_svg]:stroke-[1.9]">
          {icon}
        </span>
        <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-fg">{q}</h3>
      </div>
      {value != null && (
        <div className="mt-5 flex items-baseline gap-2.5">
          <span className="num text-[52px] font-semibold leading-none tracking-[-0.05em] text-fg">{value}</span>
          {valueNote && <span className="text-[14px] text-fg-faint">{valueNote}</span>}
        </div>
      )}
      <p className={cn("text-[15px] leading-relaxed text-fg-muted", value != null ? "mt-3" : "mt-4")}>{sentence}</p>
      {children && <div className="mt-auto pt-5">{children}</div>}
    </motion.article>
  );
}

/** Shaffof vs the best simple rule: two bars on one scale. */
function VersusBars({ ours, rules, showValues }: { ours: number; rules: number; showValues: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const reduce = useReducedMotion();
  const rows = [
    { label: "Shaffof", v: ours, ours: true },
    { label: "простые правила", v: rules, ours: false },
  ];
  return (
    <div ref={ref} className="space-y-2.5">
      {rows.map((r, k) => (
        <div key={r.label}>
          <div className="flex justify-between text-[13px]">
            <span className={r.ours ? "font-medium text-fg" : "text-fg-muted"}>{r.label}</span>
            {showValues && <span className="num text-fg-muted">{fmtPct(r.v, 1)}</span>}
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#EEF1F7]">
            <motion.div
              className={cn("h-full rounded-full", r.ours ? "bg-accent-grad" : "bg-[#C9D0DF]")}
              initial={reduce ? false : { width: 0 }}
              animate={inView || reduce ? { width: `${Math.max(r.v * 100, r.v > 0 ? 2 : 0)}%` } : undefined}
              transition={{ duration: 0.9, delay: 0.15 + k * 0.15, ease: EASE }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/** 0,5 (coin flip) → 1 (perfect), with the model's mark. */
function AucScale({ auc }: { auc: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const reduce = useReducedMotion();
  const pos = Math.min(1, Math.max(0, (auc - 0.5) / 0.5));
  return (
    <div ref={ref}>
      <div className="relative h-2 rounded-full bg-[linear-gradient(90deg,#EEF1F7,#DDE3FF)]">
        <motion.div
          className="bg-accent-grad absolute inset-y-0 left-0 rounded-full"
          initial={reduce ? false : { width: 0 }}
          animate={inView || reduce ? { width: `${pos * 100}%` } : undefined}
          transition={{ duration: 1, delay: 0.2, ease: EASE }}
        />
        <motion.span
          className="bg-accent-grad absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_4px_10px_-2px_rgba(59,91,253,0.6)] ring-[3px] ring-paper"
          initial={reduce ? false : { left: "0%" }}
          animate={inView || reduce ? { left: `${pos * 100}%` } : undefined}
          transition={{ duration: 1, delay: 0.2, ease: EASE }}
        />
      </div>
      <div className="mt-2 flex justify-between text-[12.5px] text-fg-faint">
        <span>наугад</span>
        <span>без ошибок</span>
      </div>
    </div>
  );
}

/** Top signals as a clean horizontal bar list; bars relative to the strongest. */
function SignalBars({ rows }: { rows: { feature: string; label_ru: string; importance: number }[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const max = Math.max(...rows.map((r) => r.importance), 0) || 1;
  return (
    <ol ref={ref} className="space-y-3">
      {rows.map((r, k) => (
        <li key={r.feature} title={`${fmtPct(r.importance, 1)} баллов высокого риска`}>
          <div className="flex items-baseline gap-2 text-[14px]">
            <span className="num w-4 shrink-0 text-[12.5px] text-fg-faint">{k + 1}</span>
            <span className="min-w-0 text-fg">{r.label_ru}</span>
          </div>
          <div className="ml-6 mt-1 h-1.5 overflow-hidden rounded-full bg-[#EEF1F7]">
            <motion.div
              className={cn("h-full rounded-full", k === 0 ? "bg-accent-grad" : "bg-amber/60")}
              initial={reduce ? false : { width: 0 }}
              animate={inView || reduce ? { width: `${(r.importance / max) * 100}%` } : undefined}
              transition={{ duration: 0.8, delay: 0.1 + k * 0.08, ease: EASE }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}
