"use client";

import { CalendarClock, History, Lock, PlugZap, Puzzle } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { CountUp } from "@/components/fx/count-up";
import { PageShell } from "@/components/page-shell";
import { RunDot } from "@/components/pipeline/status-pill";
import { ErrorBox } from "@/components/query-state";
import { Panel, ViewHeader, ViewSkeleton } from "@/components/ui/panel";
import { fmtDateTime, fmtInt, plural } from "@/lib/format";
import { relDayTime, RUN_STATUS, usePipelineStatus, type DataSource, type PipelineStatus } from "@/lib/pipeline";
import { cn } from "@/lib/utils";

export default function SourcesPage() {
  const q = usePipelineStatus();
  const s = q.data;
  const connected = s?.sources.filter((x) => x.status === "connected").length ?? 0;

  return (
    <PageShell>
      <ViewHeader
        title="Источники данных"
        meta={
          s ? (
            <span className="num">
              {connected} из {s.sources.length} {plural(s.sources.length, ["площадки", "площадок", "площадок"])} подключено · {s.schedule}
            </span>
          ) : (
            "…"
          )
        }
      />
      {q.isLoading ? (
        <ViewSkeleton />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : (
        <Body s={s!} />
      )}
    </PageShell>
  );
}

function Body({ s }: { s: PipelineStatus }) {
  const reduce = useReducedMotion();
  return (
    <>
      <motion.div
        className="glass mb-6 flex items-start gap-3 !rounded-2xl px-4 py-3.5 sm:px-5"
        initial={reduce ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <Puzzle className="mt-0.5 h-5 w-5 shrink-0 stroke-[1.75] text-amber" />
        <p className="text-[15.5px] leading-relaxed text-fg">Новая площадка подключается отдельным модулем — модель и интерфейс не меняются.</p>
      </motion.div>

      <div className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3 lg:gap-6">
        {s.sources.map((src, i) => (
          <SourceCard key={src.id} src={src} i={i} />
        ))}
      </div>

      <div className="grid grid-cols-12 gap-4 lg:gap-6">
        <RunHistory s={s} className="col-span-12 xl:col-span-8" />
        <Schedule s={s} className="col-span-12 xl:col-span-4" />
      </div>
    </>
  );
}

function SourceCard({ src, i }: { src: DataSource; i: number }) {
  const reduce = useReducedMotion();
  const on = src.status === "connected";
  return (
    <motion.section
      className={cn("panel lift flex flex-col p-5 sm:p-6", !on && "!bg-surface-2")}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.05 + i * 0.08 }}
    >
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset [&_svg]:h-[19px] [&_svg]:w-[19px] [&_svg]:stroke-[1.75]",
            on ? "bg-accent-grad text-on-accent shadow-[0_6px_16px_-6px_rgba(59,91,253,0.55)] ring-transparent" : "bg-paper text-fg-faint ring-line",
          )}
        >
          {on ? <PlugZap /> : <Lock />}
        </span>
        <h2 className="num min-w-0 text-[17px] leading-snug font-semibold text-fg">{src.name}</h2>
        <span
          className={cn(
            "ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold",
            on ? "bg-ok/10 text-ok" : "bg-line text-fg-muted",
          )}
        >
          {on && <span className="h-1.5 w-1.5 rounded-full bg-ok" />}
          {on ? "Подключено" : "Нужен доступ"}
        </span>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-4">
        <div>
          <dd className={cn("num text-[26px] font-medium leading-tight tracking-[-0.02em]", on ? "text-fg" : "text-fg-faint")}>
            {src.deals_total != null ? <CountUp value={src.deals_total} /> : "—"}
          </dd>
          <dt className="mt-0.5 text-[13.5px] text-fg-faint">сделок загружено</dt>
        </div>
        <div>
          <dd className={cn("num text-[15.5px] font-medium leading-[1.6]", on ? "text-fg" : "text-fg-faint")}>
            {src.last_sync_at ? relDayTime(src.last_sync_at) : "—"}
          </dd>
          <dt className="mt-0.5 text-[13.5px] text-fg-faint">последняя синхронизация</dt>
        </div>
      </dl>

      {src.note && <p className="mt-4 border-t border-line pt-3 text-[14px] leading-relaxed text-fg-muted">{src.note}</p>}
    </motion.section>
  );
}

function RunHistory({ s, className }: { s: PipelineStatus; className?: string }) {
  const reduce = useReducedMotion();
  const max = Math.max(1, ...s.history.map((h) => h.new_deals));
  return (
    <Panel className={className} icon={<History />} title="Журнал обновлений" info="Последние 7 запусков ежедневного обновления, новые сверху." delay={0.1}>
      <div className="hidden grid-cols-[minmax(150px,1.2fr)_120px_minmax(0,2fr)_112px] gap-4 border-b border-line pb-2 text-[12.5px] font-medium uppercase tracking-[0.05em] text-fg-faint sm:grid">
        <span>Запуск</span>
        <span>Статус</span>
        <span>Новых сделок</span>
        <span className="text-right">Новых дел</span>
      </div>
      <ul>
        {s.history.map((h, i) => (
          <motion.li
            key={h.started_at}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-line py-3 last:border-b-0 sm:grid-cols-[minmax(150px,1.2fr)_120px_minmax(0,2fr)_112px]"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.15 + i * 0.05 }}
          >
            <span className="num text-[14.5px] text-fg" title={fmtDateTime(h.started_at)}>
              {relDayTime(h.started_at)}
            </span>
            <span className={cn("inline-flex items-center gap-2 text-[14px]", RUN_STATUS[h.status].text)}>
              <RunDot status={h.status} />
              {RUN_STATUS[h.status].label}
            </span>
            <span className="col-span-2 flex items-center gap-3 sm:col-span-1">
              <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-line">
                <motion.span
                  className="bg-accent-grad block h-full origin-left rounded-full"
                  style={{ width: `${(h.new_deals / max) * 100}%` }}
                  initial={reduce ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.6, delay: 0.2 + i * 0.05, ease: [0.16, 1, 0.3, 1] }}
                />
              </span>
              <span className="num w-10 text-right text-[14.5px] text-fg">{fmtInt(h.new_deals)}</span>
            </span>
            <span className={cn("num hidden text-right text-[14.5px] sm:block", h.new_alerts > 0 ? "font-medium text-fg" : "text-fg-faint")}>
              {h.new_alerts > 0 ? `+${fmtInt(h.new_alerts)}` : "0"}
            </span>
          </motion.li>
        ))}
      </ul>
    </Panel>
  );
}

function Schedule({ s, className }: { s: PipelineStatus; className?: string }) {
  const run = s.last_run;
  return (
    <Panel className={className} icon={<CalendarClock />} title="Расписание" delay={0.15}>
      <div className="text-[17px] font-semibold text-fg">{s.schedule}</div>
      <p className="mt-1 text-[14px] leading-relaxed text-fg-muted">
        Скачиваются новые сделки и протоколы, риск пересчитывается, новые дела появляются в ленте с меткой «Новое».
      </p>
      <dl className="mt-5 space-y-3 border-t border-line pt-4 text-[14.5px]">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-fg-faint">Следующий запуск</dt>
          <dd className="num font-medium text-fg">{relDayTime(s.next_run_at)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-fg-faint">Последний запуск</dt>
          <dd className={cn("num inline-flex items-center gap-2 font-medium", RUN_STATUS[run.status].text)}>
            <RunDot status={run.status} /> {relDayTime(run.started_at)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-fg-faint">Протоколов разобрано</dt>
          <dd className="num text-fg">
            {fmtInt(run.new_protocols)}
            {run.parse_failures > 0 && <span className="text-fg-faint"> · {fmtInt(run.parse_failures)} с ошибкой</span>}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-fg-faint">Новых дел</dt>
          <dd className="num text-fg">
            {fmtInt(run.new_alerts)}
            {run.new_high_risk > 0 && <span className="text-risk-high"> · {fmtInt(run.new_high_risk)} высокий риск</span>}
          </dd>
        </div>
      </dl>
    </Panel>
  );
}
