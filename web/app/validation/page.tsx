"use client";

import { useQuery } from "@tanstack/react-query";
import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { CountUp } from "@/components/fx/count-up";
import { Reveal } from "@/components/fx/reveal";
import { Figures, PageHead, Pending } from "@/components/page-head";
import { PageShell } from "@/components/page-shell";
import { ErrorBox, Loading } from "@/components/query-state";
import { api } from "@/lib/api";
import { fmtDateTime, fmtInt, fmtNum, fmtPct } from "@/lib/format";
import type { ValidationMetrics } from "@/lib/types";

// Every number here comes from GET /validation (validation/metrics.json). A metric that is 0,
// missing or "…" has not been computed yet and is shown as "ожидает расчёта", never as 0.

const SOURCES: Record<string, string> = { swiss: "Швейцария", japan: "Япония" };
const BASELINES: Record<string, string> = {
  near_start_rule: "Правило «цена ≥ 98% стартовой»",
  single_bidder_rule: "Правило «один участник»",
};

const ok = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x !== 0;

function V({ x, fmt }: { x: unknown; fmt: (n: number) => string }) {
  return ok(x) ? <CountUp value={x} format={fmt} /> : <Pending />;
}

const pct = (n: number) => fmtPct(n, 1);
const dec = (n: number) => fmtNum(n, 3);
const int = (n: number) => fmtInt(Math.round(n));

export default function ValidationPage() {
  const q = useQuery({ queryKey: ["validation"], queryFn: api.validation });
  const v = q.data;
  const stamp = v && v.generated_at && v.generated_at !== "…" ? fmtDateTime(v.generated_at) : null;

  return (
    <PageShell>
      <PageHead
        label={<>Проверка модели · {stamp ? <span className="num">рассчитано {stamp}</span> : "метрики ещё не рассчитаны"}</>}
        title="Как мы проверили модель"
        meta="Четыре независимые проверки. Все числа — из validation/metrics.json, который пишет скрипт валидации; руками сюда ничего не вносится."
      />
      <div className="mt-14">
        {q.isLoading ? <Loading rows={6} /> : q.error ? <ErrorBox error={q.error} /> : <Sections v={v!} />}
      </div>
    </PageShell>
  );
}

function Sections({ v }: { v: ValidationMetrics }) {
  const s = v.synthetic_in_real;
  const parsed = v.real_data.protocols_parsed;
  return (
    <ol className="border-t border-hairline">
      <Step
        n={1}
        title="На реальных картелях"
        text={`Размеченные данные о доказанных картелях (${v.labeled.source.map((x) => SOURCES[x] ?? x).join(", ")}). Модель ставок проверяется на отложенной части, которую она не видела при обучении.`}
      >
        <Figures
          items={[
            { label: "лотов в тестовой выборке", value: <V x={v.labeled.test_size} fmt={int} /> },
            { label: "точность (precision)", value: <V x={v.labeled.precision} fmt={pct} /> },
            { label: "полнота (recall)", value: <V x={v.labeled.recall} fmt={pct} /> },
            { label: "ROC-AUC", value: <V x={v.labeled.roc_auc} fmt={dec} /> },
          ]}
        />
      </Step>

      <Step
        n={2}
        title="Синтетические картели в реальных лотах"
        text={`В настоящие лоты подмешаны выдуманные картели (генератор ${s.generator}, его пишет не автор модели). Сравниваем Tracer с простыми правилами на одном и том же наборе.`}
      >
        <Figures
          className="mb-8"
          items={[
            { label: "реальных лотов", value: <V x={s.n_lots} fmt={int} /> },
            { label: "подмешано картельных", value: <V x={s.n_injected} fmt={int} /> },
            { label: "точность в топ-100", value: <V x={s.ours.precision_at_top100} fmt={pct} /> },
          ]}
        />
        <div className="grid gap-10 md:grid-cols-2">
          <Compare
            title="Полнота при 5% ложных тревог"
            rows={[
              { label: "Tracer", value: s.ours.recall_at_fpr5, ours: true },
              ...Object.entries(s.baselines).map(([k, b]) => ({ label: BASELINES[k] ?? k, value: b.recall_at_fpr5 })),
            ]}
            fmt={pct}
          />
          <Compare
            title="PR-AUC"
            rows={[
              { label: "Tracer", value: s.ours.pr_auc, ours: true },
              ...Object.entries(s.baselines).map(([k, b]) => ({ label: BASELINES[k] ?? k, value: b.pr_auc })),
            ]}
            fmt={dec}
          />
        </div>
      </Step>

      <Step
        n={3}
        title="Ручная проверка топ-20"
        text="Команда вручную разбирает самые рискованные реальные тендеры и ищет очевидные законные объяснения. Если находит — это честно попадает в итог."
      >
        <Figures
          items={[
            { label: "тендеров разобрано", value: <V x={v.manual_review.reviewed} fmt={int} /> },
            {
              label: "найдено законное объяснение",
              value: ok(v.manual_review.reviewed) ? <CountUp value={v.manual_review.legit_explanation_found} /> : <Pending />,
            },
          ]}
        />
        {v.manual_review.notes && v.manual_review.notes !== "…" && (
          <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-fg-muted">{v.manual_review.notes}</p>
        )}
      </Step>

      <Step
        n={4}
        title="Реальные данные"
        text="Что именно загружено и разобрано с открытого портала etender.uzex.uz. Неразобранные протоколы не выбрасываются молча, их доля видна."
      >
        <Figures
          items={[
            { label: "сделок загружено", value: <V x={v.real_data.deals} fmt={int} /> },
            { label: "протоколов разобрано", value: <V x={parsed} fmt={int} /> },
            {
              label: "протоколов не разобралось",
              value: ok(parsed) ? <CountUp value={v.real_data.parse_fail_rate} format={pct} /> : <Pending />,
            },
            { label: "сделок по цене ≥ 98% стартовой", value: <V x={v.real_data.share_near_start} fmt={pct} /> },
            { label: "торгов с 1–2 участниками", value: <V x={v.real_data.share_1_2_bidders} fmt={pct} /> },
          ]}
        />
      </Step>
    </ol>
  );
}

function Step({ n, title, text, children }: { n: number; title: string; text: string; children: React.ReactNode }) {
  return (
    <li className="border-b border-hairline py-10">
      <Reveal className="grid gap-6 lg:grid-cols-[64px_minmax(0,1fr)]">
        <span className="num text-[15px] text-fg-faint">0{n}</span>
        <div className="min-w-0">
          <h2 className="serif text-[34px] sm:text-[44px]">{title}</h2>
          <p className="mb-8 mt-3 max-w-3xl text-[16px] leading-relaxed text-fg-muted">{text}</p>
          {children}
        </div>
      </Reveal>
    </li>
  );
}

/** Ours vs rules on one metric: thin horizontal bars, direct labels, Tracer in full white. */
function Compare({
  title,
  rows,
  fmt,
}: {
  title: string;
  rows: { label: string; value: number; ours?: boolean }[];
  fmt: (n: number) => string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const max = Math.max(...rows.map((r) => (ok(r.value) ? r.value : 0)), 0);
  return (
    <div ref={ref}>
      <div className="mb-3 text-[14px] text-fg-faint">{title}</div>
      <ul className="space-y-4">
        {rows.map((r, i) => (
          <li key={r.label}>
            <div className="flex items-baseline justify-between gap-4 text-[14px]">
              <span className={r.ours ? "text-fg" : "text-fg-muted"}>{r.label}</span>
              <span className="num text-fg">{ok(r.value) ? fmt(r.value) : <Pending className="text-[13px]" />}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
              {ok(r.value) && max > 0 && (
                <motion.div
                  className={r.ours ? "h-full rounded-full bg-fg" : "h-full rounded-full bg-white/35"}
                  initial={reduce ? false : { width: 0 }}
                  animate={inView || reduce ? { width: `${(r.value / max) * 100}%` } : {}}
                  transition={{ duration: 0.8, delay: 0.1 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
