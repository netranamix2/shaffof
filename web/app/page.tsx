"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Building2, CalendarRange, Database, FileStack, Landmark, ListChecks, Server, ShieldAlert, Tags, Users } from "lucide-react";
import { motion, useInView, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CountUp } from "@/components/fx/count-up";
import { Reveal } from "@/components/fx/reveal";
import { CartelSteps } from "@/components/landing/cartels";
import { GapCompare } from "@/components/landing/gap";
import { Hero } from "@/components/landing/hero";
import { LayersDiagram } from "@/components/landing/layers";
import { ProblemStats, RiggingScheme } from "@/components/landing/problem";
import { LogoMark } from "@/components/logo";
import { useSettings } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { fmtDate, fmtNum, fmtPct } from "@/lib/format";
import { cn } from "@/lib/utils";

// Content: docs/01_Tracer_idea.md. Committee figures are cited with their source;
// every figure about our own data comes from /health, /dashboard/summary and /validation.

export default function Home() {
  return (
    <>
      <Hero />
      <Section id="problem" label="Проблема" title="Сговор выглядит как обычная конкуренция">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-8">
          <Reveal>
            <p className="mb-5 max-w-xl text-[17px] leading-relaxed text-fg-muted">
              Несколько компаний заранее решают, кто выиграет лот. Остальные подают заявки «для вида», чуть дороже победителя.
              В следующий раз выигрывает другой из той же группы. <span className="text-fg">Бюджет платит почти стартовую цену.</span>
            </p>
            <RiggingScheme />
          </Reveal>
          <ProblemStats />
        </div>
      </Section>
      <Section
        label="Пробел"
        title={
          <>
            Цену заказчика проверяют. <span className="text-fg-muted">Участников — нет.</span>
          </>
        }
      >
        <GapCompare />
      </Section>
      <Section
        id="how"
        label="Как это работает"
        title="Четыре слоя улик"
        lead="Каждый слой ищет свой след сговора, и каждый признак сравнивается с нормой своей категории товара. Один признак ничего не доказывает — поэтому мы собираем несколько независимых."
      >
        <Reveal>
          <LayersDiagram />
        </Reveal>
      </Section>
      <Section
        id="cartels"
        label="Картели"
        title="Как Shaffof находит картели"
        lead="Сговор — это не один подозрительный лот, а группа, которая годами делит рынок. Поэтому Shaffof ищет группы."
      >
        <CartelSteps />
      </Section>
      <RealData />
      <Validation />
      <Rollout />
      <Team />
      <Footer />
    </>
  );
}

function Section({
  id,
  label,
  title,
  lead,
  children,
}: {
  id?: string;
  label: string;
  title: React.ReactNode;
  lead?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mx-auto max-w-[1320px] scroll-mt-24 px-5 py-12 sm:px-8 sm:py-16">
      <Reveal>
        <div className="flex items-center gap-3 text-[13px] uppercase tracking-[0.1em] text-amber/90">
          <span className="h-px w-8 bg-amber/60" />
          {label}
        </div>
        <h2 className="serif mt-4 max-w-4xl text-[38px] sm:text-[56px]">{title}</h2>
        {lead && <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-fg-muted">{lead}</p>}
      </Reveal>
      <div className="mt-10">{children}</div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

function Bar({ share, hot }: { share: number; hot?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <div className="h-2 overflow-hidden rounded-full bg-white/[0.07]">
      <motion.div
        className={cn("h-full rounded-full", hot ? "bg-amber" : "bg-fg/70")}
        initial={reduce ? false : { width: 0 }}
        whileInView={{ width: `${Math.min(1, share) * 100}%` }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
      />
    </div>
  );
}

function DotCounter() {
  const reduce = useReducedMotion();
  return (
    <div className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-1">
      {Array.from({ length: 40 }, (_, i) => (
        <motion.span
          key={i}
          className="aspect-square rounded-full bg-fg/60"
          initial={reduce ? false : { opacity: 0.1 }}
          whileInView={{ opacity: 0.75 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.025 }}
        />
      ))}
    </div>
  );
}

function DataCard({
  icon: Icon,
  value,
  label,
  visual,
  note,
  delay = 0,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  value: React.ReactNode;
  label: string;
  visual: React.ReactNode;
  note?: React.ReactNode;
  delay?: number;
}) {
  return (
    <Reveal delay={delay} className="glass-card flex flex-col p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/[0.06] text-fg-muted">
          <Icon className="h-5 w-5" strokeWidth={1.6} />
        </span>
        {note && <span className="num text-[12.5px] text-fg-faint">{note}</span>}
      </div>
      <div className="num mt-5 text-[38px] leading-none tracking-[-0.03em] text-fg sm:text-[44px]">{value}</div>
      <div className="mt-2 text-[15px] leading-snug text-fg-muted">{label}</div>
      <div className="mt-auto pt-5">{visual}</div>
    </Reveal>
  );
}

function RealData() {
  const { mask } = useSettings();
  const h = useQuery({ queryKey: ["health"], queryFn: api.health }).data;
  const d = useQuery({ queryKey: ["dashboard", mask], queryFn: api.dashboard }).data;
  const pct = (x: number) => <CountUp value={x * 100} format={(n) => `${Math.round(n)}%`} />;
  return (
    <Section
      id="data"
      label="Реальные данные"
      title="Открытый портал, реальные протоколы"
      lead="У каждого лота есть протокол итогов: все участники, их цены, баллы и время подачи. Это та самая статистика ставок, на которой держатся мировые антикартельные системы — на узбекских данных."
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DataCard
          icon={Database}
          value={h ? <CountUp value={h.deals} duration={1.8} /> : "—"}
          label="сделок etender.uzex.uz загружено"
          visual={<DotCounter />}
        />
        <DataCard
          icon={CalendarRange}
          delay={0.06}
          value={d ? <CountUp value={d.deals} duration={1.8} /> : "—"}
          label="сделок за последние 12 месяцев в анализе"
          note={d && h ? `${fmtPct(d.deals / h.deals, 1)} всех` : undefined}
          visual={d && h ? <Bar share={d.deals / h.deals} /> : null}
        />
        {h?.lots_with_category != null && (
          <DataCard
            icon={Tags}
            delay={0.12}
            value={<CountUp value={h.lots_with_category} duration={1.8} />}
            label="лотов с категорией товара — для сравнения с нормой"
            note={d ? `${fmtPct(h.lots_with_category / d.deals, 0)} сделок года` : undefined}
            visual={d ? <Bar share={h.lots_with_category / d.deals} /> : null}
          />
        )}
        <DataCard
          icon={FileStack}
          delay={0.18}
          value={h ? <CountUp value={h.protocols_parsed} duration={1.8} /> : "—"}
          label="протоколов итогов разобрано в ставки"
          note={h?.lots_with_category ? `${fmtPct(h.protocols_parsed / h.lots_with_category, 0)} лотов` : undefined}
          visual={h?.lots_with_category ? <Bar share={h.protocols_parsed / h.lots_with_category} /> : null}
        />
        <DataCard
          icon={ShieldAlert}
          delay={0.21}
          value={d ? <CountUp value={d.alerts.high} duration={1.6} /> : "—"}
          label="лотов высокого риска за 12 месяцев — сигналы из двух и более слоёв"
          note={d ? `+ ${d.alerts.medium.toLocaleString("ru-RU")} среднего` : undefined}
          visual={d ? <Bar share={(d.alerts.high + d.alerts.medium) / d.deals} hot /> : null}
        />
        <DataCard
          icon={ListChecks}
          delay={0.24}
          value={d ? pct(d.share_near_start) : "—"}
          label="сделок закрыты по цене ≥ 98% стартовой"
          visual={d ? <Bar share={d.share_near_start} hot /> : null}
        />
        <DataCard
          icon={Users}
          delay={0.3}
          value={d ? pct(d.share_1_2_bidders) : "—"}
          label="торгов прошли с 1–2 участниками"
          visual={d ? <Bar share={d.share_1_2_bidders} hot /> : null}
        />
      </div>
      <div className="num mt-5 text-[13px] text-fg-faint">
        {h ? `данные до ${fmtDate(h.data_until)} · ` : ""}источник: etender.uzex.uz, открытый API · /health и /dashboard/summary
      </div>
    </Section>
  );
}

/* -------------------------------------------------------------------------- */

const ok = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

function Validation() {
  const v = useQuery({ queryKey: ["validation"], queryFn: api.validation }).data;
  const s = v?.synthetic_in_real;
  const rules = s ? Object.values(s.baselines).map((b) => b.recall_at_fpr5) : [];
  const ruleMax = rules.length ? Math.max(...rules) : undefined;
  const computed = ok(v?.labeled.test_size) && v!.labeled.test_size > 0;
  const nearStart = v?.real_data.share_near_start;
  return (
    <Section
      id="validation"
      label="Проверка модели"
      title="Как мы проверяем, что это работает"
      lead="Четыре независимые проверки. Все числа — из validation/metrics.json: их считает скрипт, руками сюда ничего не вносится."
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <VCard n="01" title="На реальных картелях" text="Отложенная выборка доказанных картелей Швейцарии и Японии.">
          <Big value={computed ? fmtPct(v!.labeled.precision, 1) : "—"} label="точность" />
          <div className="num mt-2 text-[14px] text-fg-muted">
            ROC-AUC {computed ? fmtNum(v!.labeled.roc_auc, 3) : "—"} · полнота {computed ? fmtPct(v!.labeled.recall, 1) : "—"}
          </div>
        </VCard>
        <VCard n="02" title="Синтетика в реальных лотах" text="В настоящие лоты подмешаны картели; полнота при 5% ложных тревог." delay={0.06}>
          <Big value={s && s.n_lots > 0 ? fmtPct(s.ours.recall_at_fpr5, 1) : "—"} label="Shaffof" hot />
          <div className="mt-3 space-y-2">
            <MiniBar label="Shaffof" v={s?.ours.recall_at_fpr5} hot />
            <MiniBar label="простые правила" v={ruleMax} />
          </div>
          {s && s.n_lots > 0 && (
            <div className="num mt-3 text-[13px] text-fg-faint">
              генератор {s.generator}
              {s.generator === "gen_b" ? " (независимый)" : ""} · {s.n_injected.toLocaleString("ru-RU")} картелей в{" "}
              {s.n_lots.toLocaleString("ru-RU")} лотах
            </div>
          )}
        </VCard>
        <VCard n="03" title="Простые правила" text="«Цена ≥ 98% стартовой», «один участник» — на той же выборке." delay={0.12}>
          <Big value={s && s.n_lots > 0 && ok(ruleMax) ? fmtPct(ruleMax, 0) : "—"} label="полнота при 5% ложных тревог" />
          {ok(nearStart) && (
            <p className="mt-2 text-[13.5px] leading-snug text-fg-muted">
              Правило «≥ 98%» срабатывает на {fmtPct(nearStart, 0)} всех сделок — при допуске 5% ложных тревог оно не ловит ничего.
            </p>
          )}
        </VCard>
        <VCard n="04" title="Ручная проверка" text="20 самых рискованных реальных тендеров: есть ли законное объяснение." delay={0.18}>
          {v && v.manual_review.reviewed > 0 ? (
            <Big value={String(v.manual_review.reviewed)} label="тендеров разобрано" />
          ) : (
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-amber/40 bg-amber/10 px-3 py-1.5 text-[15px] text-amber">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber" />в процессе
              </span>
            </div>
          )}
        </VCard>
      </div>
      {s?.generator && s.generator !== "gen_b" && (
        <p className="mt-4 text-[13px] text-fg-faint">
          Синтетика сейчас от генератора {s.generator}; независимый генератор gen_b ещё подключается.
        </p>
      )}
      <Link href="/validation" className="group mt-4 inline-flex items-center gap-2 text-[14px] text-fg-muted transition-colors hover:text-fg">
        Все метрики — на странице «Проверка модели»
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </Link>
    </Section>
  );
}

function VCard({
  n,
  title,
  text,
  children,
  delay = 0,
}: {
  n: string;
  title: string;
  text: string;
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <Reveal delay={delay} className="glass-card flex flex-col p-5 sm:p-6">
      <div className="num text-[13px] text-fg-faint">{n}</div>
      <div className="mt-1 text-[18px] font-medium text-fg">{title}</div>
      <div className="mt-5">{children}</div>
      <p className="mt-auto pt-5 text-[13.5px] leading-relaxed text-fg-faint">{text}</p>
    </Reveal>
  );
}

function Big({ value, label, hot }: { value: string; label: string; hot?: boolean }) {
  return (
    <div>
      <div className={cn("num text-[44px] leading-none tracking-[-0.03em]", hot ? "text-amber" : "text-fg")}>{value}</div>
      <div className="mt-1.5 text-[13.5px] text-fg-muted">{label}</div>
    </div>
  );
}

function MiniBar({ label, v, hot }: { label: string; v?: number; hot?: boolean }) {
  return (
    <div>
      <div className="flex justify-between text-[12.5px]">
        <span className="text-fg-muted">{label}</span>
        <span className="num text-fg">{ok(v) ? fmtPct(v, 1) : "—"}</span>
      </div>
      <div className="mt-1">{ok(v) ? <Bar share={v} hot={hot} /> : <div className="h-2 rounded-full bg-white/[0.07]" />}</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

const STAGES = [
  { icon: Server, t: "Пилот на открытых данных", d: "Все сделки etender, лента дел для одного отдела, отметки следователей." },
  { icon: Building2, t: "Данные оператора", d: "Ставки по xarid, файлы заявок и время подачи — по соглашению с биржей." },
  { icon: Landmark, t: "Реестры и рынки", d: "Учредители из реестра юрлиц для графа аффилированности, биржевые цены, ЭСФ." },
];

function Rollout() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  // The line follows scroll; once the stages are on screen they also light up in turn on their own,
  // so a tall screen that never scrolls still sees the sequence.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 55%"] });
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const progress = useSpring(0, { stiffness: 120, damping: 30 });
  const [lit, setLit] = useState(reduce ? 3 : 0);
  const litRef = useRef(lit);
  litRef.current = lit;
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    if (reduce) return;
    progress.set(Math.max(p, litRef.current / 3));
    setLit((l) => Math.max(l, p > 0.92 ? 3 : p > 0.45 ? 2 : p > 0.02 ? 1 : 0));
  });
  useEffect(() => {
    if (!inView || reduce) return;
    const ids = [1, 2, 3].map((k) => window.setTimeout(() => setLit((l) => Math.max(l, k)), 250 + (k - 1) * 650));
    return () => ids.forEach(window.clearTimeout);
  }, [inView, reduce]);
  useEffect(() => {
    if (!reduce) progress.set(Math.max(scrollYProgress.get(), lit / 3));
  }, [lit, reduce, progress, scrollYProgress]);
  return (
    <Section label="Внедрение" title="Три этапа">
      <div ref={ref} className="relative">
        {/* progress line: vertical on mobile, horizontal on desktop */}
        <div className="absolute left-[19px] top-5 h-[calc(100%-40px)] w-px bg-white/10 lg:left-5 lg:right-5 lg:top-[19px] lg:h-px lg:w-auto" />
        <motion.div
          className="absolute left-[19px] top-5 hidden h-px origin-left bg-gradient-to-r from-amber to-amber/40 lg:right-5 lg:left-5 lg:top-[19px] lg:block"
          style={{ scaleX: reduce ? 1 : progress }}
        />
        <motion.div
          className="absolute left-[19px] top-5 h-[calc(100%-40px)] w-px origin-top bg-gradient-to-b from-amber to-amber/40 lg:hidden"
          style={{ scaleY: reduce ? 1 : progress }}
        />
        <div className="grid gap-6 lg:grid-cols-3">
          {STAGES.map((s, i) => {
            const on = lit > i;
            return (
              <div key={s.t} className="relative pl-14 lg:pl-0 lg:pt-16">
                <span
                  className={cn(
                    "absolute left-0 top-0 grid h-10 w-10 place-items-center rounded-full border transition-all duration-500",
                    on
                      ? "border-amber bg-amber text-[#1a1205] shadow-[0_0_24px_rgba(245,158,11,0.5)]"
                      : "border-white/15 bg-[#0b1426] text-fg-faint",
                  )}
                >
                  <span className="num text-[15px] font-medium">{i + 1}</span>
                </span>
                <motion.div
                  initial={reduce ? false : { opacity: 0, y: 24 }}
                  animate={on || reduce ? { opacity: 1, y: 0 } : { opacity: 0.35, y: 24 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="glass-card p-5 sm:p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/[0.06] text-fg-muted">
                      <s.icon className="h-5 w-5" strokeWidth={1.6} />
                    </span>
                    {i === 0 ? (
                      <span className="rounded-full bg-amber/15 px-2.5 py-1 text-[12.5px] font-medium text-amber">сейчас</span>
                    ) : (
                      <span className="num text-[13px] text-fg-faint">этап {i + 1}</span>
                    )}
                  </div>
                  <div className="mt-4 text-[20px] font-medium text-fg">{s.t}</div>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-fg-muted">{s.d}</p>
                </motion.div>
              </div>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

function Team() {
  const people = [
    { n: "Hojiakbar", r: "Лид · данные, генератор синтетики, интерфейс" },
    { n: "Akmal", r: "Бэкенд · признаки, модели, оценка риска, досье" },
    { n: "Fara", r: "Питч, бизнес-модель, ручная проверка топ-алертов" },
    { n: "Suraye", r: "Питч, бизнес-модель, ручная проверка топ-алертов" },
  ];
  return (
    <Section label="Команда" title="Кто это делает">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {people.map((p, i) => (
          <Reveal key={p.n} delay={i * 0.06} className="glass-card p-5">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-white/[0.07] text-[16px] font-medium text-fg">{p.n[0]}</div>
            <div className="mt-4 text-[20px] font-medium text-fg">{p.n}</div>
            <div className="mt-1 text-[14.5px] leading-snug text-fg-muted">{p.r}</div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

function Footer() {
  return (
    <footer className="mx-auto max-w-[1320px] px-5 pb-14 pt-6 sm:px-8">
      <div className="glass-card flex flex-col items-start gap-8 p-7 sm:p-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="mb-6 flex items-center gap-3 text-fg">
            <LogoMark className="h-10 w-10" animate={false} />
            <span className="text-[22px] font-semibold tracking-[-0.02em]">Shaffof</span>
          </div>
          <p className="serif text-[32px] sm:text-[44px]">
            Shaffof не выносит приговор. <span className="text-fg-muted">Он даёт обоснованный повод для проверки.</span>
          </p>
          <p className="mt-5 text-[14px] text-fg-muted">
            ЗРУ-850 «О конкуренции», ст. 19. Всё работает локально, без внешних AI-сервисов — данные Комитета никуда не уходят.
          </p>
        </div>
        <Button asChild variant="accent" size="lg">
          <Link href="/alerts">
            Открыть рабочее место <ArrowRight />
          </Link>
        </Button>
      </div>
    </footer>
  );
}
