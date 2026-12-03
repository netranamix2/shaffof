"use client";

import { useQuery } from "@tanstack/react-query";
import { BarChart3, ChevronDown, Database, FlaskConical, ShieldCheck, SlidersHorizontal, UserCheck } from "lucide-react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { CountUp } from "@/components/fx/count-up";
import { Term } from "@/components/help";
import { PageShell } from "@/components/page-shell";
import { ErrorBox } from "@/components/query-state";
import { PlainAnswers } from "@/components/validation/plain-answers";
import { EmptyState, Panel, ViewHeader, ViewSkeleton } from "@/components/ui/panel";
import { api } from "@/lib/api";
import { fmtDateTime, fmtInt, fmtNum, fmtPct } from "@/lib/format";
import type { TermKey } from "@/lib/glossary";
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
  { n: "02", title: "Синтетические картели в реальных лотах", text: "В настоящие лоты подмешаны выдуманные картели (независимая проверка: генератор пишет не автор модели); Shaffof против простых правил." },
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
            Три коротких ответа — что модель умеет и почему ей можно доверять. Все числа — из validation/metrics.json, руками ничего не вносится
            {stamp && <span className="num"> · рассчитано {stamp}</span>}
          </>
        }
      />
      {q.isLoading ? (
        <ViewSkeleton />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : computed(v!) ? (
        <>
          <PlainAnswers v={v!} />
          <Details>
            <Checks v={v!} />
          </Details>
        </>
      ) : (
        <NotComputed />
      )}
    </PageShell>
  );
}

/** Everything technical, collapsed by default: per-dataset tables, PR-AUC, scenarios, importances. */
function Details({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  return (
    <section className="mt-8">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="panel lift group flex w-full items-center gap-3 px-5 py-4 text-left"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-amber/[0.08] text-amber">
          <BarChart3 className="h-[18px] w-[18px] stroke-[1.9]" />
        </span>
        <span className="min-w-0">
          <span className="block text-[16px] font-semibold tracking-[-0.015em] text-fg">Подробно — для аналитиков</span>
          <span className="block text-[14px] text-fg-faint">
            Таблицы по выборкам, PR-AUC, сценарии сговора, вклад всех признаков, подбор порогов
          </span>
        </span>
        <ChevronDown className={cn("ml-auto h-5 w-5 shrink-0 text-fg-faint transition-transform duration-300", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="pt-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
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

/** Labels with a glossary entry get its tooltip. */
const TERMS: [RegExp, TermKey][] = [
  [/^PR-AUC/, "pr_auc"],
  [/^ROC-AUC/, "roc_auc"],
  [/^точность/, "precision"],
  [/^полнота/, "recall"],
];
function Label({ text }: { text: string }) {
  const hit = TERMS.find(([re]) => re.test(text));
  if (!hit) return <>{text}</>;
  const m = text.match(hit[0])![0];
  return (
    <>
      <Term k={hit[1]}>{m}</Term>
      {text.slice(m.length)}
    </>
  );
}

function Stats({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 rounded-lg border border-line bg-surface-2 sm:grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
      {items.map((it) => (
        <div key={it.label} className="-mb-px -mr-px border-b border-r border-line px-3.5 py-3">
          <dd className="num text-[22px] font-medium leading-tight tracking-[-0.02em] text-fg">{it.value}</dd>
          <dt className="mt-0.5 text-[13.5px] leading-snug text-fg-faint">
            <Label text={it.label} />
          </dt>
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
        <ModelTable v={v} />
      </Panel>

      <Panel className="col-span-12 xl:col-span-6" icon={<FlaskConical />} title={<Title n="02" t="Синтетические картели в реальных лотах" />} info={CHECKS[1].text}>
        <p className="mb-3 text-[14px] text-fg-faint">
          {s.generator === "gen_b" ? <Term k="independent">Независимая проверка</Term> : "Собственный генератор"} · <Num x={s.n_lots} fmt={int} /> лотов · подмешано <Num x={s.n_injected} fmt={int} /> · точность в топ-100{" "}
          <Num x={s.ours.precision_at_top100} fmt={pct} />
        </p>
        {s.note && <p className="-mt-1.5 mb-3 text-[14px] text-amber">{s.note}</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Compare
            title="Полнота при 5% ложных тревог"
            rows={[
              { label: "Shaffof", value: s.ours.recall_at_fpr5, ours: true },
              ...Object.entries(s.baselines).map(([k, b]) => ({ label: BASELINES[k] ?? k, value: b.recall_at_fpr5 })),
            ]}
            fmt={pct}
            zeroIsReal={ok(s.n_lots)}
          />
          <Compare
            title="PR-AUC"
            rows={[
              { label: "Shaffof", value: s.ours.pr_auc, ours: true },
              ...Object.entries(s.baselines).map(([k, b]) => ({ label: BASELINES[k] ?? k, value: b.pr_auc })),
            ]}
            fmt={dec}
            zeroIsReal={ok(s.n_lots)}
          />
        </div>
        {s.ours_levels && (
          <div className="mt-5">
            <Stats
              items={[
                { label: "точность «высокого риска»", value: <Num x={s.ours_levels.precision_high} fmt={pct} /> },
                { label: "полнота «высокого риска»", value: <Num x={s.ours_levels.recall_high} fmt={pct} /> },
                { label: "полнота «средний и выше»", value: <Num x={s.ours_levels.recall_medium_plus} fmt={pct} /> },
              ]}
            />
          </div>
        )}
        {s.by_pattern && <Patterns rows={s.by_pattern} />}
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
            ...(v.real_data.deals_last_12m != null
              ? [{ label: "из них за 12 месяцев", value: <Num x={v.real_data.deals_last_12m} fmt={int} /> }]
              : []),
            { label: "протоколов разобрано", value: <Num x={parsed} fmt={int} /> },
            {
              label: "протоколов не разобралось",
              value: ok(parsed) && typeof v.real_data.parse_fail_rate === "number" ? <CountUp value={v.real_data.parse_fail_rate} format={pct} /> : <span className="text-fg-faint" title="не рассчитано">—</span>,
            },
            { label: "сделок ≥ 98% стартовой", value: <Num x={v.real_data.share_near_start} fmt={pct} /> },
            { label: "торгов с 1–2 участниками", value: <Num x={v.real_data.share_1_2_bidders} fmt={pct} /> },
            ...(v.real_data.alerts
              ? [
                  { label: "лотов высокого риска", value: <Num x={v.real_data.alerts.high} fmt={int} /> },
                  { label: "лотов среднего риска", value: <Num x={v.real_data.alerts.medium} fmt={int} /> },
                ]
              : []),
          ]}
        />
      </Panel>

      {v.explainability && v.explainability.length > 0 && <Explainability v={v} />}

      {v.tuning_gen_a && (
        <Panel
          className="col-span-12"
          icon={<SlidersHorizontal />}
          title="Подбор порогов на собственном генераторе"
          info="Пороги уровней (высокий ≥ 55, средний ≥ 35) и веса подбирались только здесь и на Mendeley. Итоговая проверка выше — независимая, она запускалась один раз."
        >
          <p className="mb-3 text-[14px] text-fg-faint">
            <Num x={v.tuning_gen_a.n_lots} fmt={int} /> лотов · подмешано <Num x={v.tuning_gen_a.n_injected} fmt={int} /> · это не итоговая
            оценка, а рабочая выборка для калибровки
          </p>
          <Stats
            items={[
              { label: "полнота при 5% ложных тревог", value: <Num x={v.tuning_gen_a.ours.recall_at_fpr5} fmt={pct} /> },
              { label: "PR-AUC", value: <Num x={v.tuning_gen_a.ours.pr_auc} fmt={dec} /> },
              { label: "точность в топ-100", value: <Num x={v.tuning_gen_a.ours.precision_at_top100} fmt={pct} /> },
              ...(v.tuning_gen_a.ours_levels
                ? [{ label: "полнота «высокого риска»", value: <Num x={v.tuning_gen_a.ours_levels.recall_high} fmt={pct} /> }]
                : []),
            ]}
          />
        </Panel>
      )}
    </div>
  );
}

const MODELS: Record<string, { title: string; note: string }> = {
  bid_model: { title: "Модель ставок", note: "один тендер" },
  coalition_model: { title: "Модель троек фирм", note: "три фирмы с общими лотами" },
  risk_scoring: { title: "Оценка риска", note: "вклад сигналов в высокий риск" },
};

/** Top features per model: label_ru and importance as thin horizontal bars, one column per model. */
function Explainability({ v }: { v: ValidationMetrics }) {
  const rows = v.explainability ?? [];
  const models = [...new Set(rows.map((r) => r.model))];
  return (
    <Panel
      className="col-span-12"
      icon={<BarChart3 />}
      title="Что влияет на решение"
      info="Какие признаки сильнее всего двигают каждую модель. Важность нормирована внутри модели; метод указан под заголовком колонки."
    >
      <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
        {models.map((m) => {
          const items = rows.filter((r) => r.model === m).sort((a, b) => b.importance - a.importance);
          const max = Math.max(...items.map((r) => r.importance), 0);
          return (
            <section key={m} className="min-w-0">
              <h3 className="text-[16px] font-semibold text-fg">
                {MODELS[m]?.title ?? m.replace(/_/g, " ")}
                {MODELS[m] && <span className="ml-2 text-[13.5px] font-normal text-fg-faint">{MODELS[m].note}</span>}
              </h3>
              {v.explainability_method?.[m] && (
                <p className="mt-1 text-[13px] leading-snug text-fg-faint">Метод: {v.explainability_method[m]}</p>
              )}
              <ul className="mt-4 space-y-3">
                {items.map((r) => (
                  <li key={r.feature}>
                    <div className="flex items-baseline justify-between gap-3 text-[14px]">
                      <span className="min-w-0 text-fg-muted" title={r.feature}>
                        {r.label_ru}
                      </span>
                      <span className="num shrink-0 text-fg">{pct(r.importance)}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className="bg-accent-grad h-full rounded-full"
                        style={{ width: max > 0 ? `${(r.importance / max) * 100}%` : 0 }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Panel>
  );
}

const PATTERNS: Record<string, string> = {
  cover_bids: "Прикрывающие ставки",
  cover: "Прикрывающие ставки",
  partial: "Частичное участие",
  rotation: "Ротация",
  rotation_gaps: "Ротация с пропусками",
  single_customer: "Один заказчик",
  fast_submit: "Быстрая подача",
  near_start: "Цена у стартовой",
  mixed_honest: "Смешанные с честными",
};

/** Recall per injected scenario: high and medium+ as two stacked thin bars. */
function Patterns({ rows }: { rows: Record<string, { lots: number; share_high: number; share_medium_plus: number }> }) {
  return (
    <div className="mt-5">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-[13.5px] text-fg-faint">
        <span>Полнота по сценариям сговора</span>
        <span className="flex items-center gap-4">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-risk-high" />высокий</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-white/35" />средний и выше</span>
        </span>
      </div>
      <ul className="space-y-2.5">
        {Object.entries(rows).map(([k, r]) => (
          <li key={k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1">
            <span className="truncate text-[14px] text-fg-muted">
              {PATTERNS[k] ?? k.replace(/_/g, " ")} <span className="num text-fg-faint">· {r.lots} лотов</span>
            </span>
            <span className="num text-[14px] text-fg">
              {pct(r.share_high)} <span className="text-fg-faint">/ {pct(r.share_medium_plus)}</span>
            </span>
            <div className="relative col-span-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
              <div className="absolute inset-y-0 left-0 rounded-full bg-white/35" style={{ width: `${r.share_medium_plus * 100}%` }} />
              <div className="absolute inset-y-0 left-0 rounded-full bg-risk-high" style={{ width: `${r.share_high * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Per-source and out-of-domain scores of both Mendeley models. */
function ModelTable({ v }: { v: ValidationMetrics }) {
  const l = v.labeled;
  const c = l.coalition_model;
  const rows: { label: string; m?: { precision: number; recall: number; roc_auc: number } }[] = [
    ...Object.entries(l.per_source ?? {}).map(([k, m]) => ({ label: `По тендеру · ${SOURCES[k] ?? k}`, m })),
    { label: "По тендеру · Италия (вне обучения)", m: l.out_of_domain_italy },
    { label: "По тройкам фирм · тест", m: c },
    { label: "По тройкам фирм · Италия (вне обучения)", m: c?.out_of_domain_italy },
  ].filter((r) => r.m);
  if (!rows.length) return null;
  return (
    <div className="mt-5 overflow-x-auto">
      <table className="w-full min-w-[420px] text-[14px]">
        <thead>
          <tr className="text-left text-[12.5px] uppercase tracking-[0.06em] text-fg-faint">
            <th className="py-2 pr-3 font-medium">Модель · выборка</th>
            <th className="px-2 py-2 text-right font-medium">ROC-AUC</th>
            <th className="px-2 py-2 text-right font-medium">Точн.</th>
            <th className="py-2 pl-2 text-right font-medium">Полн.</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-t border-line">
              <td className="py-2 pr-3 text-fg-muted">{r.label}</td>
              <td className="num px-2 py-2 text-right text-fg">{dec(r.m!.roc_auc)}</td>
              <td className="num px-2 py-2 text-right text-fg">{pct(r.m!.precision)}</td>
              <td className="num py-2 pl-2 text-right text-fg">{pct(r.m!.recall)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {c?.applied_real && (
        <p className="mt-2 text-[13.5px] text-fg-faint">
          На реальных данных модель троек отметила {c.applied_real.flagged} из {fmtInt(c.applied_real.coalitions)} троек: узбекские ставки
          разбросаны сильнее швейцарских.
        </p>
      )}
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

/** Ours vs rules on one metric: thin bars, Shaffof in full white. */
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
      <div className="mb-2 text-[13.5px] text-fg-faint">
        <Label text={title} />
      </div>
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
                  className={cn("h-full rounded-full", r.ours ? "bg-accent-grad" : "bg-[#C9D0DF]")}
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
