"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { LayerTag, severityOf } from "@/components/case-ui";
import { CountUp } from "@/components/fx/count-up";
import { useSettings } from "@/components/providers";
import { LEVEL_BG, RiskChip } from "@/components/risk";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { caseNumber } from "@/lib/cases";
import { fmtInt } from "@/lib/format";
import type { I18nKey } from "@/lib/i18n";
import { LAYERS, signalLabel } from "@/lib/labels";
import type { Tender } from "@/lib/types";
import { cn } from "@/lib/utils";
import { whySentences } from "@/lib/why";

/** The demo case shown in the hero. Every figure on its card comes from GET /tenders/{id}. */
const DEMO_TENDER = "497687";

export function Hero() {
  const { mask } = useSettings();
  const reduce = useReducedMotion();
  const health = useQuery({ queryKey: ["health"], queryFn: api.health });
  const tender = useQuery({ queryKey: ["tender", DEMO_TENDER, mask], queryFn: () => api.tender(DEMO_TENDER) });
  const deals = health.data?.deals;

  return (
    <section className="relative w-full pt-28 sm:pt-32">
      <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-5 pb-8 sm:px-8 lg:min-h-[min(calc(100svh-128px),720px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:gap-14">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-[640px]"
        >
          <div className="glass inline-flex items-center gap-2 !rounded-full px-3.5 py-1.5 text-[13.5px] text-fg-muted">
            <span className="bg-accent-grad h-1.5 w-1.5 rounded-full" />
            Для Комитета по конкуренции Республики Узбекистан
          </div>
          <h1 className="mt-6 text-balance text-[40px] font-semibold leading-[1.06] tracking-[-0.04em] text-fg sm:text-[52px]">
            Shaffof находит <span className="text-accent-grad">сговор на торгах</span> и собирает доказательства
          </h1>
          <p className="mt-5 max-w-[560px] text-[18px] leading-relaxed text-fg-muted">
            Система проверяет каждую закупку{deals ? ` из ${fmtInt(deals)} реальных сделок` : ""} и показывает следователю, где участники,
            скорее всего, договорились между собой, — с фактами и ссылками на протоколы.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg">
              <Link href="/alerts">
                Открыть рабочее место <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <a href="#how">Как это работает</a>
            </Button>
          </div>
        </motion.div>

        <div className="relative min-w-0">
          <div className="hero-mesh" aria-hidden="true">
            <span className="m1" />
            <span className="m2" />
            <span className="m3" />
          </div>
          <motion.div
            className="relative z-[1]"
            animate={reduce ? undefined : { y: [0, -6, 0] }}
            transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          >
            {tender.data ? <CaseCard t={tender.data} /> : <div className="glass h-[420px] animate-pulse !rounded-3xl" />}
          </motion.div>
          <p className="relative z-[1] mt-4 text-center text-[13px] text-fg-faint">Настоящее дело из ленты: данные открытого портала etender.uzex.uz</p>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

function CaseCard({ t }: { t: Tender }) {
  const { t: tr, lang } = useSettings();
  const reduce = useReducedMotion();
  const why = whySentences(t);
  const top = [...t.signals].sort((a, b) => b.points - a.points).slice(0, 3);
  return (
    <motion.article
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="glass overflow-hidden !rounded-3xl !bg-paper/70 shadow-[0_1px_0_rgba(255,255,255,0.8)_inset,0_30px_60px_-24px_rgba(30,41,89,0.35),0_8px_20px_-8px_rgba(30,41,89,0.12)]"
    >
      <header className="flex items-start gap-4 border-b border-line/70 px-5 py-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <div className="num text-[13px] text-fg-faint">
            Дело {caseNumber(t.tender_id, t.date)} · лот {t.tender_id}
          </div>
          <div className="mt-1 text-[17px] font-semibold leading-snug tracking-[-0.02em] text-fg">{t.category}</div>
          <div className="text-[14px] text-fg-muted">{t.region}</div>
        </div>
        <div className="flex flex-col items-end">
          <div className="num text-[40px] font-semibold leading-none tracking-[-0.045em] text-fg">
            <CountUp value={t.risk} duration={1.2} delay={0.3} />
          </div>
          <div className="mt-0.5 text-[12px] text-fg-faint">риск из 100</div>
          <RiskChip level={t.level} size="sm" className="mt-1.5" />
          <div className="mt-1.5 h-[3px] w-16 overflow-hidden rounded-full bg-line">
            <motion.div
              className={cn("h-full origin-left rounded-full", LEVEL_BG[t.level])}
              style={{ width: `${t.risk}%` }}
              initial={reduce ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.9, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </div>
      </header>

      <div className="relative bg-paper/60 px-5 py-4 sm:px-6">
        <span className="bg-accent-grad absolute inset-y-3 left-0 w-[3px] rounded-r-full" />
        <div className="text-[12px] font-semibold uppercase tracking-[0.07em] text-amber">Почему это подозрительно</div>
        <div className="mt-1.5 space-y-1 text-[15.5px] leading-relaxed text-fg">
          {why.map((s) => (
            <p key={s}>{s}</p>
          ))}
        </div>
      </div>

      <ul className="divide-y divide-line/70 px-5 sm:px-6">
        {top.map((s, i) => {
          const layer = LAYERS.find((l) => l.id === s.layer);
          return (
            <motion.li
              key={s.code}
              className="flex items-center gap-3 py-3"
              initial={reduce ? false : { opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 + i * 0.12, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            >
              <span className={cn("h-2 w-2 shrink-0 rounded-full", LEVEL_BG[severityOf(s.points)])} />
              <span className="min-w-0 flex-1 truncate text-[14.5px] text-fg">{signalLabel(s.code, lang)}</span>
              <span className="flex shrink-0 items-center gap-1.5 text-[12.5px] text-fg-faint">
                {tr(`layer.${s.layer}` as I18nKey)}
                {layer && <LayerTag letter={layer.letter} />}
              </span>
            </motion.li>
          );
        })}
      </ul>

      <Link
        href={`/tenders/${t.tender_id}`}
        className="group flex items-center justify-between border-t border-line/70 px-5 py-3.5 text-[14.5px] font-medium text-amber transition-colors hover:bg-amber/[0.04] sm:px-6"
      >
        Открыть дело, улики и досье
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </motion.article>
  );
}
