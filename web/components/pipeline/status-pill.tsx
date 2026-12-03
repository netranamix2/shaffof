"use client";

import { ArrowRight, CalendarClock, ChevronDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fmtInt, plural } from "@/lib/format";
import { relDayTime, RUN_STATUS, usePipelineStatus, type RunStatus } from "@/lib/pipeline";
import { cn } from "@/lib/utils";

/** Status dot: green ok, amber partial, red failed, pulsing blue while the job runs. */
export function RunDot({ status, className }: { status: RunStatus; className?: string }) {
  return (
    <span className={cn("relative inline-flex h-2 w-2 shrink-0", className)} aria-hidden>
      {status === "running" && <span className="absolute inset-0 animate-ping rounded-full bg-amber opacity-60" />}
      <span className={cn("relative inline-flex h-2 w-2 rounded-full", RUN_STATUS[status].dot)} />
    </span>
  );
}

function pillText(status: RunStatus, when: string) {
  if (status === "running") return "Идёт обновление данных…";
  if (status === "failed") return `Сбой обновления ${when}`;
  if (status === "partial") return `Обновлено частично ${when}`;
  return `Обновлено ${when}`;
}

/** Top-bar pill: when the data was last refreshed and how many new cases it brought; click → run details. */
export function PipelinePill({ className }: { className?: string }) {
  const q = usePipelineStatus();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const s = q.data;
  if (!s) return null;
  const run = s.last_run;
  const n = run.new_alerts;

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          "flex h-10 items-center gap-2 whitespace-nowrap rounded-full border bg-paper/80 px-3.5 text-[14px] text-fg-muted shadow-[0_1px_2px_rgba(11,18,32,0.04)] transition-[color,border-color,transform] duration-200 hover:border-amber/30 hover:text-fg active:scale-[0.98] motion-reduce:active:scale-100",
          open ? "border-amber/40 text-fg" : "border-line",
        )}
      >
        <RunDot status={run.status} />
        <span>{pillText(run.status, relDayTime(run.started_at))}</span>
        {run.status !== "running" && n > 0 && (
          <span className="num hidden font-medium text-amber xl:inline">
            · +{n} {plural(n, ["новое дело", "новых дела", "новых дел"])}
          </span>
        )}
        <ChevronDown className={cn("h-4 w-4 text-fg-faint transition-transform", open && "rotate-180")} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Последнее обновление данных"
            initial={reduce ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="glass-pop !absolute right-0 top-full z-50 mt-2 w-[340px] !rounded-2xl p-4 text-left"
          >
            <div className="flex items-center gap-2">
              <RunDot status={run.status} />
              <span className="text-[15px] font-semibold text-fg">Последнее обновление</span>
              <span className={cn("ml-auto text-[13px] font-medium", RUN_STATUS[run.status].text)}>{RUN_STATUS[run.status].label}</span>
            </div>
            <p className="num mt-1 text-[13.5px] text-fg-faint">
              {relDayTime(run.started_at)}
              {run.finished_at && <> — {relDayTime(run.finished_at).replace(/^.* в /, "")}</>}
            </p>

            <dl className="mt-3 grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-surface-2">
              {[
                { k: "новых сделок", v: run.new_deals },
                { k: "новых протоколов", v: run.new_protocols, note: run.parse_failures ? `${run.parse_failures} не разобран${run.parse_failures === 1 ? "" : "о"}` : undefined },
                { k: "новых дел", v: run.new_alerts, hot: true },
                { k: "из них высокий риск", v: run.new_high_risk, risk: true },
              ].map((x) => (
                <div key={x.k} className="-mb-px -mr-px border-b border-r border-line px-3 py-2.5">
                  <dd className={cn("num text-[20px] font-medium leading-tight", x.risk && x.v > 0 ? "text-risk-high" : x.hot ? "text-amber" : "text-fg")}>
                    {fmtInt(x.v)}
                  </dd>
                  <dt className="text-[12.5px] leading-snug text-fg-faint">
                    {x.k}
                    {x.note && <span className="block text-fg-faint/80">{x.note}</span>}
                  </dt>
                </div>
              ))}
            </dl>

            <div className="mt-3 flex items-start gap-2 text-[13.5px] text-fg-muted">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-fg-faint" />
              <span>
                Следующее: <span className="num text-fg">{relDayTime(s.next_run_at)}</span>
                <span className="block text-fg-faint">{s.schedule}</span>
              </span>
            </div>

            {"_mock" in s && s._mock && (
              <p className="mt-2 text-[12.5px] text-fg-faint">Сервер ещё не отдаёт /pipeline/status — показаны демо-значения.</p>
            )}

            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[14px]">
              <Link href="/sources" onClick={() => setOpen(false)} className="inline-flex items-center gap-1.5 font-medium text-amber hover:underline">
                Источники данных <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/model" onClick={() => setOpen(false)} className="text-fg-faint hover:text-fg">
                Модель
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
