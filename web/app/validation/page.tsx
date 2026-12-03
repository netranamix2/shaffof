"use client";

import { useQuery } from "@tanstack/react-query";
import { Database, FlaskConical, ShieldCheck, UserCheck } from "lucide-react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { CountUp } from "@/components/fx/count-up";
import { PageShell } from "@/components/page-shell";
import { ErrorBox } from "@/components/query-state";
import { EmptyState, Panel, ViewHeader, ViewSkeleton } from "@/components/ui/panel";
import { api } from "@/lib/api";
import { fmtDateTime, fmtInt, fmtNum, fmtPct } from "@/lib/format";
import type { ValidationMetrics } from "@/lib/types";
import { cn } from "@/lib/utils";

// Every number here comes from GET /validation (validation/metrics.json). A metric that is 0,
// missing or "…" has not been computed yet: never shown as 0.

const SOURCES: Record<string, string> = { swiss: "Швейцария", japan: "Япония" };
const BASELINES: Record<string, string> = {
  near_start_rule: "Правило «цена ≥ 98% стартовой»",
  single_bidder_rule: "Правило «один участник»",
};

const ok = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x !== 0;
const pct = (n: number) => fmtPct(n, 1);
const dec = (n: number) => fmtNum(n, 3);
const int = (n: number) => fmtInt(Math.round(n));

const CHECKS = [
  { n: "01", title: "Реальные картели", text: "Модель ставок на отложенной выборке доказанных картелей (Швейцария, Япония): точность, полнота, ROC-AUC." },
  { n: "02", title: "Синтетические картели в реальных лотах", text: "В настоящие лоты подмешаны выдуманные картели (генератор gen_b пишет не автор модели); Tracer против простых правил." },
  { n: "03", title: "Ручная проверка топ-20", text: "Команда разбирает самые рискованные реальные тендеры и ищет законные объяснения." },
  { n: "04", title: "Реальные данные", text: "Сколько сделок загружено и протоколов разобрано с etender.uzex.uz, доля неразобранных." },
];

export default function ValidationPage() {
  const q = useQuery({ queryKey: ["validation"], queryFn: api.validation });
  const v = q.data;
  const stamp = v && v.generated_at && v.generated_at !== "…" ? fmtDateTime(v.generated_at) : null;

  return (
    <PageShell>
      <ViewHeader
        title="Проверка модели"
        meta={
          <>
            Четыре независимые проверки. Все числа — из validation/metrics.json, руками сюда ничего не вносится
            {stamp && <span className="num"> · рассчитано {stamp}</span>}
          </>
        }
      />
      {q.isLoading ? <ViewSkeleton /> : q.error ? <ErrorBox error={q.error} /> : computed(v!) ? <Checks v={v!} /> : <NotComputed />}
    </PageShell>
  );
}

/** Anything at all computed? Otherwise one clear panel instead of a wall of placeholders. */
function computed(v: ValidationMetrics) {
  const s = v.synthetic_in_real;
  return [
    v.labeled.test_size,
    v.labeled.roc_auc,
    s.n_lots,
    s.ours.pr_auc,
    v.manual_review.reviewed,
    v.real_data.deals,
    v.real_data.protocols_parsed,
  ].some(ok);
}

function NotComputed() {
  return (
    <Panel icon={<FlaskConical />} title="Метрики не рассчитаны">
      <EmptyState icon={<FlaskConical />} title="Метрики будут рассчитаны скриптом validation/run_metrics.py">
        Скрипт пишет validation/metrics.json, API отдаёт его на эту страницу. Запуск: <code className="num whitespace-nowrap rounded bg-white/[0.06] px-1.5 py-0.5 text-fg-muted">make metrics</code>
      </EmptyState>
      <ol className="mx-auto grid max-w-4xl gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2">
        {CHECKS.map((c) => (
          <li key={c.n} className="bg-surface px-4 py-3">
            <div className="flex items-baseline gap-2">
              <span className="num text-[13.5px] text-fg-faint">{c.n}</span>
              <span className="text-[15px] font-medium text-fg">{c.title}</span>
            </div>
            <p className="mt-1 text-[14px] leading-relaxed text-fg-faint">{c.text}</p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function Num({ x, fmt }: { x: unknown; fmt: (n: number) => string }) {
  return ok(x) ? <CountUp value={x} format={fmt} /> : <span className="text-fg-faint" title="не рассчитано">—</span>;
}

function Stats({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
      {items.map((it) => (
        <div key={it.label} className="bg-surface-2 px-3.5 py-3">
          <dd className="num text-[22px] font-medium leading-tight tracking-[-0.02em] text-fg">{it.value}</dd>
          <dt className="mt-0.5 text-[13.5px] leading-snug text-fg-faint">{it.label}</dt>
        </div>
      ))}
    </dl>
  );
}

function Checks({ v }: { v: ValidationMetrics }) {
  const s = v.synthetic_in_real;
  const parsed = v.real_data.protocols_parsed;
  return (
    <div className="grid grid-cols-12 gap-4 lg:gap-6">
      <Panel className="col-span-12 xl:col-span-6" icon={<ShieldCheck />} title={<Title n="01" t="Реальные картели" />} info={CHECKS[0].text}>
        <p className="mb-3 text-[14px] text-fg-faint">Источник: {v.labeled.source.map((x) => SOURCES[x] ?? x).join(", ")} · отложенная выборка</p>
        <Stats
          items={[
            { label: "лотов в тесте", value: <Num x={v.labeled.test_size} fmt={int} /> },
            { label: "точность", value: <Num x={v.labeled.precision} fmt={pct} /> },
            { label: "полнота", value: <Num x={v.labeled.recall} fmt={pct} /> },
            { label: "ROC-AUC", value: <Num x={v.labeled.roc_auc} fmt={dec} /> },
          ]}
        />
      </Panel>

      <Panel className="col-span-12 xl:col-span-6" icon={<FlaskConical />} title={<Title n="02" t="Синтетические картели в реальных лотах" />} info={CHECKS[1].text}>
        <p className="mb-3 text-[14px] text-fg-faint">
          Генератор <span className="num">{s.generator}</span> · <Num x={s.n_lots} fmt={int} /> лотов · подмешано <Num x={s.n_injected} fmt={int} /> · точность в топ-100{" "}
          <Num x={s.ours.precision_at_top100} fmt={pct} />
        </p>
        {s.note && <p className="-mt-1.5 mb-3 text-[14px] text-amber">{s.note}</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Compare
            title="Полнота при 5% ложных тревог"
            rows={[
              { label: "Tracer", value: s.ours.recall_at_fpr5, ours: true },
              ...Object.entries(s.baselines).map(([k, b]) => ({ label: BASELINES[k] ?? k, value: b.recall_at_fpr5 })),
            ]}
            fmt={pct}
            zeroIsReal={ok(s.n_lots)}
          />
          <Compare
            title="PR-AUC"
            rows={[
              { label: "Tracer", value: s.ours.pr_auc, ours: true },
              ...Object.entries(s.baselines).map(([k, b]) => ({ label: BASELINES[k] ?? k, value: b.pr_auc })),
            ]}
            fmt={dec}
            zeroIsReal={ok(s.n_lots)}
          />
        </div>
      </Panel>

      <Panel className="col-span-12 xl:col-span-6" icon={<UserCheck />} title={<Title n="03" t="Ручная проверка топ-20" />} info={CHECKS[2].text}>
        <Stats
          items={[
            { label: "тендеров разобрано", value: <Num x={v.manual_review.reviewed} fmt={int} /> },
            {
              label: "найдено законное объяснение",
              value: ok(v.manual_review.reviewed) ? <CountUp value={v.manual_review.legit_explanation_found} /> : <span className="text-fg-faint">—</span>,
            },
          ]}
        />
        {v.manual_review.notes && v.manual_review.notes !== "…" && (
          <p className="mt-3 text-[14.5px] leading-relaxed text-fg-muted">{v.manual_review.notes}</p>
        )}
      </Panel>

      <Panel className="col-span-12 xl:col-span-6" icon={<Database />} title={<Title n="04" t="Реальные данные" />} info={CHECKS[3].text}>
        <Stats
          items={[
            { label: "сделок загружено", value: <Num x={v.real_data.deals} fmt={int} /> },
            { label: "протоколов разобрано", value: <Num x={parsed} fmt={int} /> },
            {
              label: "протоколов не разобралось",
              value: ok(parsed) && typeof v.real_data.parse_fail_rate === "number" ? <CountUp value={v.real_data.parse_fail_rate} format={pct} /> : <span className="text-fg-faint" title="не рассчитано">—</span>,
            },
            { label: "сделок ≥ 98% стартовой", value: <Num x={v.real_data.share_near_start} fmt={pct} /> },
            { label: "торгов с 1–2 участниками", value: <Num x={v.real_data.share_1_2_bidders} fmt={pct} /> },
          ]}
        />
      </Panel>
    </div>
  );
}

function Title({ n, t }: { n: string; t: string }) {
  return (
    <span>
      <span className="num mr-2 text-fg-faint">{n}</span>
      {t}
    </span>
  );
}

/** Ours vs rules on one metric: thin bars, Tracer in full white. */
function Compare({
  title,
  rows,
  fmt,
  zeroIsReal = false,
}: {
  title: string;
  rows: { label: string; value: number; ours?: boolean }[];
  fmt: (n: number) => string;
  zeroIsReal?: boolean;
}) {
  const has = (x: unknown): x is number => (zeroIsReal ? typeof x === "number" && Number.isFinite(x) : ok(x));
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const max = Math.max(...rows.map((r) => (has(r.value) ? r.value : 0)), 0);
  return (
    <div ref={ref}>
      <div className="mb-2 text-[13.5px] text-fg-faint">{title}</div>
      <ul className="space-y-3">
        {rows.map((r, i) => (
          <li key={r.label}>
            <div className="flex items-baseline justify-between gap-4 text-[14px]">
              <span className={r.ours ? "text-fg" : "text-fg-muted"}>{r.label}</span>
              <span className="num text-fg">{has(r.value) ? fmt(r.value) : <span className="text-fg-faint">—</span>}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
              {ok(r.value) && max > 0 && (
                <motion.div
                  className={cn("h-full rounded-full", r.ours ? "bg-fg" : "bg-white/35")}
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
