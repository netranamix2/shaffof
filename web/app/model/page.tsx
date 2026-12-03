"use client";

import { ArrowRight, BrainCircuit, DatabaseZap, GitBranch, Gauge, RefreshCw, ShieldCheck, UserCheck, Users } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { CountUp } from "@/components/fx/count-up";
import { Term } from "@/components/help";
import { PageShell } from "@/components/page-shell";
import { ErrorBox } from "@/components/query-state";
import { Panel, ViewHeader, ViewSkeleton } from "@/components/ui/panel";
import { fmtDate, fmtDateTime, fmtInt, fmtNum, fmtPct, plural } from "@/lib/format";
import { relDayTime, retrainTarget, useModelInfo, usePipelineStatus, type ModelInfo, type PipelineStatus } from "@/lib/pipeline";
import { cn } from "@/lib/utils";

export default function ModelPage() {
  const model = useModelInfo();
  const pipe = usePipelineStatus();
  const m = model.data;

  return (
    <PageShell>
      <ViewHeader
        title="Модель"
        meta={m ? <span className="num">Версия {m.version} · обучена {fmtDateTime(m.trained_at)}</span> : "…"}
      />
      {model.isLoading ? (
        <ViewSkeleton />
      ) : model.error ? (
        <ErrorBox error={model.error} />
      ) : (
        <div className="grid grid-cols-12 gap-4 lg:gap-6">
          <Hero m={m!} className="col-span-12 xl:col-span-8" />
          <Validation m={m!} className="col-span-12 xl:col-span-4" />
          <Cycle m={m!} p={pipe.data} className="col-span-12" />
          <FeedbackBlock m={m!} className="col-span-12 xl:col-span-7" />
          <History m={m!} className="col-span-12 xl:col-span-5" />
        </div>
      )}
    </PageShell>
  );
}

/* ───────────────────────── hero ───────────────────────── */

function Hero({ m, className }: { m: ModelInfo; className?: string }) {
  const t = m.thresholds;
  return (
    <Panel className={className} icon={<BrainCircuit />} title="Текущая версия">
      <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
        <div>
          <div className="text-[13.5px] text-fg-faint">версия</div>
          <div className="num text-[40px] font-semibold leading-none tracking-[-0.03em] text-fg">{m.version}</div>
          <div className="num mt-2 text-[14px] text-fg-muted">обучена {fmtDateTime(m.trained_at)}</div>
        </div>
        <div className="min-w-[260px] flex-1">
          <div className="text-[13.5px] text-fg-faint">на чём обучена</div>
          <p className="mt-1 text-[15.5px] leading-relaxed text-fg">{m.training_data}</p>
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-line bg-surface-2 p-4">
        <div className="text-[13.5px] font-medium text-fg-muted">Пороги риска</div>
        <p className="mt-1 text-[15px] leading-relaxed text-fg">
          <span className="rounded-full bg-risk-high-bg px-2 py-px text-[13.5px] font-semibold text-risk-high">Высокий риск</span> — от {t.high} и только если улики нашлись минимум в{" "}
          {t.min_layers_for_high === 2 ? "двух" : t.min_layers_for_high} {plural(t.min_layers_for_high, ["слое", "слоях", "слоях"])}.{" "}
          <span className="rounded-full bg-risk-medium-bg px-2 py-px text-[13.5px] font-semibold text-risk-medium">Средний</span> — от {t.medium}. Ниже — низкий.
        </p>
        <ThresholdScale high={t.high} medium={t.medium} />
      </div>
    </Panel>
  );
}

function ThresholdScale({ high, medium }: { high: number; medium: number }) {
  const reduce = useReducedMotion();
  const seg = [
    { from: 0, to: medium, cls: "bg-[#CBD5E1]", label: "низкий" },
    { from: medium, to: high, cls: "bg-risk-medium/60", label: "средний" },
    { from: high, to: 100, cls: "bg-risk-high/70", label: "высокий" },
  ];
  return (
    <div className="mt-4" aria-hidden>
      <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        {seg.map((s, i) => (
          <motion.div
            key={s.label}
            className={cn("h-full origin-left", s.cls)}
            style={{ width: `${s.to - s.from}%` }}
            initial={reduce ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.5, delay: 0.15 + i * 0.15, ease: [0.16, 1, 0.3, 1] }}
          />
        ))}
      </div>
      <div className="num relative mt-1.5 h-4 text-[12.5px] text-fg-faint">
        <span className="absolute left-0">0</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${medium}%` }}>{medium}</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${high}%` }}>{high}</span>
        <span className="absolute right-0">100</span>
      </div>
    </div>
  );
}

/* ───────────────────────── validation ───────────────────────── */

function Validation({ m, className }: { m: ModelInfo; className?: string }) {
  const v = m.validation;
  return (
    <Panel className={className} icon={<ShieldCheck />} title="Качество" delay={0.05} info={<>Числа — из {v.source}. Подробно на странице «Проверка модели».</>}>
      <dl className="space-y-4">
        <div>
          <dd className="num text-[34px] font-medium leading-none tracking-[-0.03em] text-fg">
            <CountUp value={v.recall_at_fpr_5} format={(n) => fmtPct(n, 1)} />
          </dd>
          <dt className="mt-1.5 text-[14px] leading-snug text-fg-muted">
            <Term k="recall">полнота</Term> при 5% ложных тревог — на картелях, подмешанных в реальные лоты
          </dt>
        </div>
        <div className="border-t border-line pt-4">
          <dd className="num text-[34px] font-medium leading-none tracking-[-0.03em] text-fg">
            <CountUp value={v.roc_auc_coalition} format={(n) => fmtNum(n, 3)} />
          </dd>
          <dt className="mt-1.5 text-[14px] leading-snug text-fg-muted">
            <Term k="roc_auc">ROC-AUC</Term> коалиционной модели на доказанных картелях
          </dt>
        </div>
      </dl>
      <Link href="/validation" className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-medium text-amber hover:underline">
        Как проверяли <ArrowRight className="h-4 w-4" />
      </Link>
    </Panel>
  );
}

/* ───────────────────────── cycle ───────────────────────── */

type Step = { title: string; Icon: typeof DatabaseZap; sub: string };

function Cycle({ m, p, className }: { m: ModelInfo; p?: PipelineStatus; className?: string }) {
  const reduce = useReducedMotion();
  const target = retrainTarget(m.next_retrain.policy);
  const since = m.feedback.since_last_training;
  const run = p?.last_run;

  const steps: Step[] = [
    {
      title: "Каждую ночь — новые сделки с бирж",
      Icon: DatabaseZap,
      sub: run ? `${relDayTime(run.started_at)} · +${fmtInt(run.new_deals)} ${plural(run.new_deals, ["сделка", "сделки", "сделок"])}` : "ежедневно в 06:00",
    },
    {
      title: "Пересчёт риска",
      Icon: Gauge,
      sub: run ? `+${fmtInt(run.new_alerts)} ${plural(run.new_alerts, ["новое дело", "новых дела", "новых дел"])}, из них высокий риск ${fmtInt(run.new_high_risk)}` : "по каждому лоту и группе",
    },
    {
      title: "Инспектор отмечает: подтверждено / ложная тревога",
      Icon: UserCheck,
      sub: `${fmtInt(since)} ${plural(since, ["отметка", "отметки", "отметок"])} с прошлого обучения`,
    },
    {
      title: "Дообучение раз в месяц",
      Icon: RefreshCw,
      sub: m.next_retrain.eta ? `следующее — ${fmtDate(m.next_retrain.eta)}` : "по накоплению отметок",
    },
  ];
  // Where the system is right now: the nightly job while it runs; retraining once enough labels are in;
  // otherwise the cases wait for the inspector.
  const current = run?.status === "running" ? 0 : since >= target ? 3 : 2;

  return (
    <Panel className={className} icon={<RefreshCw />} title="Как модель живёт после обучения" delay={0.1}>
      <ol className="relative grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
        {steps.map((s, i) => {
          const on = i === current;
          return (
            <motion.li
              key={s.title}
              className="relative flex"
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.15 + i * 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <div
                className={cn(
                  "lift relative flex w-full flex-col rounded-2xl border p-4 transition-colors",
                  on ? "border-amber/40 bg-paper shadow-[0_10px_30px_-12px_rgba(59,91,253,0.35)] ring-1 ring-inset ring-amber/15" : "border-line bg-paper",
                )}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "num grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-semibold",
                      on ? "bg-accent-grad text-on-accent shadow-[0_4px_12px_-4px_rgba(59,91,253,0.6)]" : "bg-surface-2 text-fg-muted ring-1 ring-inset ring-line",
                    )}
                  >
                    {i + 1}
                  </span>
                  <s.Icon className={cn("h-[18px] w-[18px] stroke-[1.75]", on ? "text-amber" : "text-fg-faint")} />
                  {on && (
                    <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-amber/10 px-2 py-0.5 text-[12px] font-semibold text-amber">
                      <span className="relative inline-flex h-1.5 w-1.5">
                        {!reduce && <span className="absolute inset-0 animate-ping rounded-full bg-amber opacity-60" />}
                        <span className="relative h-1.5 w-1.5 rounded-full bg-amber" />
                      </span>
                      сейчас
                    </span>
                  )}
                </div>
                <div className="mt-3 text-[15.5px] font-semibold leading-snug text-fg">{s.title}</div>
                <div className="num mt-1.5 text-[13.5px] leading-snug text-fg-faint">{s.sub}</div>
              </div>
              {/* connector to the next step (desktop row) */}
              {i < steps.length - 1 && (
                <motion.span
                  aria-hidden
                  className="absolute -right-8 top-1/2 hidden h-px w-6 origin-left bg-line-strong lg:block"
                  initial={reduce ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.3, delay: 0.3 + i * 0.18 }}
                >
                  <span className="absolute -right-0.5 -top-[3px] h-0 w-0 border-y-[3.5px] border-l-[5px] border-y-transparent border-l-line-strong" />
                </motion.span>
              )}
            </motion.li>
          );
        })}
      </ol>
      {/* the loop closes: retraining feeds the next night's scoring */}
      <motion.div
        className="mt-4 hidden items-center gap-3 lg:flex"
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.95 }}
      >
        <span className="h-4 flex-1 rounded-b-xl border-x border-b border-dashed border-line-strong" style={{ marginLeft: "12%", marginRight: "12%" }} />
      </motion.div>
      <p className="mt-2 text-center text-[13.5px] text-fg-faint">
        Новая версия модели сразу пересчитывает риск по всем делам — и цикл повторяется.
      </p>
    </Panel>
  );
}

/* ───────────────────────── feedback ───────────────────────── */

function FeedbackBlock({ m, className }: { m: ModelInfo; className?: string }) {
  const reduce = useReducedMotion();
  const f = m.feedback;
  const target = retrainTarget(m.next_retrain.policy);
  const share = Math.min(1, f.since_last_training / target);
  return (
    <Panel className={className} icon={<Users />} title="Отметки инспекторов" delay={0.15}>
      <dl className="grid grid-cols-2 rounded-lg border border-line bg-surface-2 sm:grid-cols-4">
        {[
          { k: "всего отметок", v: f.total, cls: "text-fg" },
          { k: "подтверждено", v: f.confirmed, cls: "text-fg" },
          { k: "ложная тревога", v: f.false_alarm, cls: "text-fg" },
          { k: "с прошлого обучения", v: f.since_last_training, cls: "text-amber" },
        ].map((x) => (
          <div key={x.k} className="-mb-px -mr-px border-b border-r border-line px-3.5 py-3">
            <dd className={cn("num text-[26px] font-medium leading-tight tracking-[-0.02em]", x.cls)}>
              <CountUp value={x.v} />
            </dd>
            <dt className="mt-0.5 text-[13.5px] text-fg-faint">{x.k}</dt>
          </div>
        ))}
      </dl>

      <div className="mt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-[15px] font-medium text-fg">До следующего дообучения</span>
          <span className="num text-[14px] text-fg-muted">
            {fmtInt(f.since_last_training)} из {fmtInt(target)} новых отметок
          </span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={f.since_last_training}>
          <motion.div
            className="bg-accent-grad h-full origin-left rounded-full"
            style={{ width: `${share * 100}%` }}
            initial={reduce ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.9, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>
        <p className="mt-3 text-[14px] leading-relaxed text-fg-muted">
          {m.next_retrain.policy}.
          {m.next_retrain.eta && (
            <>
              {" "}
              Ближайшее — <span className="num font-medium text-fg">{fmtDate(m.next_retrain.eta)}</span>.
            </>
          )}
        </p>
        <p className="mt-2 text-[13.5px] text-fg-faint">Отметки ставятся в карточке дела: «Подтверждено» или «Ложная тревога».</p>
      </div>
    </Panel>
  );
}

/* ───────────────────────── history ───────────────────────── */

function History({ m, className }: { m: ModelInfo; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <Panel className={className} icon={<GitBranch />} title="История версий" delay={0.2}>
      <ol className="relative space-y-5 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-line">
        {m.history.map((h, i) => (
          <motion.li
            key={`${h.version}-${h.trained_at}`}
            className="relative grid grid-cols-[16px_minmax(0,1fr)] gap-3"
            initial={reduce ? false : { opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: 0.25 + i * 0.08 }}
          >
            <span className={cn("relative mt-1 h-[15px] w-[15px] rounded-full border-2 bg-paper", i === 0 ? "border-amber shadow-[0_0_0_4px_rgba(59,91,253,0.12)]" : "border-line-strong")} />
            <div>
              <div className="flex flex-wrap items-baseline gap-x-2.5">
                <span className="num text-[15.5px] font-semibold text-fg">v{h.version}</span>
                {i === 0 && <span className="rounded-md bg-amber/10 px-1.5 py-px text-[12px] font-semibold text-amber">текущая</span>}
                <span className="num text-[13.5px] text-fg-faint">{fmtDateTime(h.trained_at)}</span>
              </div>
              <p className="mt-0.5 text-[14px] leading-relaxed text-fg-muted">{h.note}</p>
            </div>
          </motion.li>
        ))}
      </ol>
    </Panel>
  );
}
