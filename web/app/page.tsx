"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { CountUp } from "@/components/fx/count-up";
import { Reveal } from "@/components/fx/reveal";
import { Hero } from "@/components/landing/hero";
import { LayersExplorer } from "@/components/landing/layers-explorer";
import { LogoMark } from "@/components/logo";
import { useSettings } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

// Content: docs/01_Tracer_idea.md. Committee figures are cited with their source;
// every figure about our own data comes from /health and /dashboard/summary.

export default function Home() {
  return (
    <>
      <Hero />
      <Problem />
      <Gap />
      <Section id="how" eyebrow="Как это работает" title="Четыре слоя улик">
        <p className="mb-12 max-w-2xl text-lg leading-relaxed text-fg-muted">
          Каждый слой ищет свой след сговора, и каждый признак сравнивается с нормой своей категории товара — так меньше
          ложных тревог. Один признак ничего не доказывает, поэтому мы собираем несколько независимых.
        </p>
        <Reveal>
          <LayersExplorer />
        </Reveal>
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
  eyebrow,
  title,
  children,
  className,
}: {
  id?: string;
  eyebrow: string;
  title: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("mx-auto max-w-[1320px] scroll-mt-24 px-5 py-24 sm:px-8 sm:py-32", className)}>
      <Reveal>
        <div className="mb-4 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.22em] text-amber">
          <span className="h-px w-6 bg-amber/60" /> {eyebrow}
        </div>
        <h2 className="mb-8 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-[56px]">{title}</h2>
      </Reveal>
      {children}
    </section>
  );
}

function Problem() {
  return (
    <Section eyebrow="Проблема" title="Сговор выглядит как обычная конкуренция">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <Reveal>
          <p className="text-lg leading-relaxed text-fg-muted">
            Несколько компаний заранее решают, кто выиграет лот. Остальные подают заявки «для вида», чуть дороже
            победителя. В следующий раз выигрывает другой из той же группы.{" "}
            <span className="text-fg">Бюджет платит почти стартовую цену.</span>
          </p>
          <p className="mt-6 text-lg leading-relaxed text-fg-muted">
            Сейчас такое находят в основном по жалобам и ручной сверке таблиц.
          </p>
        </Reveal>
        <Reveal delay={0.1}>
          <Card className="p-7 sm:p-9">
            <div className="relative text-[11px] uppercase tracking-[0.18em] text-fg-faint">Комитет, 2025 год</div>
            <div className="num relative mt-4 text-[72px] font-semibold leading-none tracking-[-0.05em] text-amber text-glow sm:text-[104px]">
              <CountUp value={1145} duration={2} />
            </div>
            <div className="relative mt-3 max-w-sm text-lg text-fg">случаев согласованных действий участников торгов</div>
            <div className="relative mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-white/[0.07] pt-6 sm:grid-cols-3">
              <Fact value={<><CountUp value={23} /> тыс.</>} label="закупок проверено" />
              <Fact value={<><CountUp value={18.8} format={(n) => n.toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} /> трлн</>} label="сумов в этих закупках" />
              <Fact value={<CountUp value={685} />} label="аффилированность участников" />
            </div>
            <div className="relative mt-6 text-[11px] text-fg-faint">Источник: статистика Комитета за 2025 год (kun.uz)</div>
          </Card>
        </Reveal>
      </div>
    </Section>
  );
}

function Fact({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div>
      <div className="num text-2xl font-semibold tracking-[-0.03em]">{value}</div>
      <div className="mt-1 text-[13px] leading-snug text-fg-muted">{label}</div>
    </div>
  );
}

function Gap() {
  const reduce = useReducedMotion();
  return (
    <Section eyebrow="Пробел" title={<>Цену заказчика проверяют. <span className="text-fg-muted">Участников — нет.</span></>}>
      <div className="grid gap-5 lg:grid-cols-2">
        <Reveal>
          <Card className="h-full p-7 sm:p-8">
            <div className="relative text-[11px] uppercase tracking-[0.18em] text-fg-faint">ИИ-модуль на госзакупках · с 1 марта 2026</div>
            <h3 className="relative mt-3 text-2xl font-medium tracking-tight">Смотрит на стартовую цену</h3>
            <p className="relative mt-3 text-fg-muted">
              Сравнивает стартовую цену лота со средней по рынку и помечает лот, если цена выше на 10% или ниже на 20%.
            </p>
            {/* corridor around market price */}
            <div className="relative mt-10 pb-2">
              <div className="relative h-14">
                <div className="absolute inset-x-0 top-1/2 h-px bg-white/10" />
                <div className="absolute top-1/2 h-8 -translate-y-1/2 rounded-md border border-white/15 bg-white/[0.04]" style={{ left: "20%", width: "50%" }} />
                <div className="absolute top-1/2 h-10 w-px -translate-y-1/2 bg-fg-muted" style={{ left: "53%" }} />
                <motion.div
                  className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg"
                  initial={reduce ? false : { left: "5%" }}
                  whileInView={{ left: "60%" }}
                  viewport={{ once: true }}
                  transition={{ type: "spring", stiffness: 50, damping: 12, delay: 0.3 }}
                />
              </div>
              <div className="num flex justify-between text-[11px] text-fg-faint" style={{ paddingLeft: "18%", paddingRight: "28%" }}>
                <span>−20%</span>
                <span>рынок</span>
                <span>+10%</span>
              </div>
            </div>
          </Card>
        </Reveal>
        <Reveal delay={0.1}>
          <Card className="h-full !border-amber/25 p-7 sm:p-8">
            <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[radial-gradient(80%_60%_at_100%_0%,rgba(245,158,11,0.09),transparent_70%)]" />
            <div className="relative text-[11px] uppercase tracking-[0.18em] text-amber">Tracer</div>
            <h3 className="relative mt-3 text-2xl font-medium tracking-tight">Смотрит на поведение участников</h3>
            <ul className="relative mt-6 space-y-4">
              {[
                "ставки «для вида» чуть выше победителя",
                "одни и те же компании выигрывают по очереди",
                "пары «заказчик — поставщик» раз за разом почти по стартовой цене",
                "заявки, поданные с разницей в минуты",
              ].map((s, i) => (
                <motion.li
                  key={s}
                  className="flex items-start gap-3 text-[15px] text-fg"
                  initial={reduce ? false : { opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.25 + i * 0.12, duration: 0.5 }}
                >
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber shadow-[0_0_8px_rgba(245,158,11,0.8)]" />
                  {s}
                </motion.li>
              ))}
            </ul>
          </Card>
        </Reveal>
      </div>
    </Section>
  );
}

function RealData() {
  const { mask } = useSettings();
  const health = useQuery({ queryKey: ["health"], queryFn: api.health });
  const dash = useQuery({ queryKey: ["dashboard", mask], queryFn: api.dashboard });
  const h = health.data;
  const d = dash.data;
  const items = [
    { v: h?.deals, label: "сделок на etender.uzex.uz загружено" },
    { v: h?.protocols_parsed, label: "протоколов итогов разобрано в ставки" },
    { v: d?.deals, label: "сделок за последний год в анализе" },
    { v: d?.alerts.high, label: "алертов высокого риска", hot: true },
  ];
  return (
    <Section eyebrow="Реальные данные" title="Открытый портал, реальные протоколы">
      <Reveal>
        <p className="mb-12 max-w-2xl text-lg leading-relaxed text-fg-muted">
          У каждого лота есть протокол итогов: все участники, их цены, баллы и время подачи. Это та самая статистика
          ставок, на которой держатся мировые антикартельные системы — на узбекских данных.
        </p>
      </Reveal>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {items.map((it, i) => (
          <Reveal key={it.label} delay={i * 0.08}>
            <Card hover className="h-full p-5 sm:p-7">
              <div
                className={cn(
                  "num relative text-[34px] font-semibold leading-none tracking-[-0.04em] sm:text-[48px]",
                  it.hot && "text-amber text-glow",
                )}
              >
                {it.v != null ? <CountUp value={it.v} duration={1.8} /> : "—"}
              </div>
              <div className="relative mt-3 text-[14px] leading-snug text-fg-muted">{it.label}</div>
            </Card>
          </Reveal>
        ))}
      </div>
      <div className="num mt-5 text-[11px] text-fg-faint">
        {h ? `данные до ${fmtDate(h.data_until)} · ` : ""}источник: /health и /dashboard/summary
      </div>
    </Section>
  );
}

function Validation() {
  const steps = [
    {
      t: "На реальных картелях",
      d: "Отложенная часть швейцарских и японских датасетов. Точность и полнота отдельно, а не одна «аккуратность».",
    },
    {
      t: "На узбекских лотах",
      d: "В реальные лоты подмешиваем синтетические картели. Генератор пишет не автор модели.",
    },
    {
      t: "Против простых правил",
      d: "«Цена не ниже 98% стартовой», «один участник». Если где-то мы не лучше — говорим.",
    },
    {
      t: "Ручная проверка",
      d: "20 самых рискованных реальных тендеров: где есть очевидное законное объяснение.",
    },
  ];
  return (
    <Section eyebrow="Проверка модели" title="Как мы проверяем, что это работает">
      <div className="grid gap-px overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.07] sm:grid-cols-2">
        {steps.map((s, i) => (
          <Reveal key={s.t} delay={i * 0.08} className="h-full">
            <div className="h-full bg-[#081325]/90 p-7 backdrop-blur-xl sm:p-9">
              <div className="num text-[13px] text-amber">0{i + 1}</div>
              <div className="mt-3 text-xl font-medium tracking-tight">{s.t}</div>
              <p className="mt-2 leading-relaxed text-fg-muted">{s.d}</p>
            </div>
          </Reveal>
        ))}
      </div>
      <Reveal>
        <Link
          href="/validation"
          className="group mt-6 inline-flex items-center gap-2 text-sm text-fg-muted transition-colors hover:text-amber"
        >
          Все метрики — на странице «Проверка модели», только из validation/metrics.json
          <ArrowRight className="h-4 w-4 stroke-[1.5] transition-transform group-hover:translate-x-1" />
        </Link>
      </Reveal>
    </Section>
  );
}

function Rollout() {
  const reduce = useReducedMotion();
  const steps = [
    { t: "Пилот на открытых данных", d: "Все сделки etender, ежедневная лента алертов для одного отдела, сбор отметок следователей." },
    { t: "Данные оператора", d: "Ставки по xarid, файлы заявок, IP-адреса и время подачи — по соглашению с биржей." },
    { t: "Реестры и рынки", d: "Учредители из реестра юрлиц для графа аффилированности, биржевые цены и ЭСФ." },
  ];
  return (
    <Section eyebrow="Внедрение" title="Три этапа">
      <div className="relative">
        <div className="absolute left-[19px] top-0 h-full w-px bg-white/[0.08] lg:left-0 lg:top-[19px] lg:h-px lg:w-full" />
        <motion.div
          className="absolute left-[19px] top-0 h-full w-px origin-top bg-gradient-to-b from-amber to-amber/0 lg:left-0 lg:top-[19px] lg:h-px lg:w-full lg:origin-left lg:bg-gradient-to-r"
          initial={reduce ? false : { scaleY: 0, scaleX: 0 }}
          whileInView={{ scaleY: 1, scaleX: 1 }}
          viewport={{ once: true, margin: "-20% 0px" }}
          transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
        />
        <div className="grid gap-10 lg:grid-cols-3 lg:gap-8">
          {steps.map((s, i) => (
            <Reveal key={s.t} delay={0.2 + i * 0.25} className="relative pl-14 lg:pl-0 lg:pt-14">
              <span className="num absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full border border-amber/50 bg-[#0b1628] text-sm text-amber shadow-[0_0_18px_-2px_rgba(245,158,11,0.6)]">
                {i + 1}
              </span>
              <div className="text-xl font-medium tracking-tight">{s.t}</div>
              <p className="mt-2 max-w-sm leading-relaxed text-fg-muted">{s.d}</p>
            </Reveal>
          ))}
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
    <Section eyebrow="Команда" title="Кто это делает">
      <div className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
        {people.map((p, i) => (
          <Reveal key={p.n} delay={i * 0.06}>
            <div className="group flex flex-col gap-1 py-6 transition-colors sm:flex-row sm:items-baseline sm:justify-between">
              <div className="text-2xl font-medium tracking-[-0.02em] transition-colors group-hover:text-amber sm:text-3xl">{p.n}</div>
              <div className="text-fg-muted">{p.r}</div>
            </div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

function Footer() {
  return (
    <footer className="mx-auto max-w-[1320px] px-5 pb-16 sm:px-8">
      <Card className="flex flex-col items-start gap-8 p-8 sm:p-12 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative max-w-xl">
          <LogoMark className="mb-5 h-10 w-10 text-fg" animate={false} />
          <p className="text-2xl font-medium leading-snug tracking-[-0.02em]">
            Tracer не выносит приговор. Он даёт <span className="text-amber">обоснованный повод</span> для проверки.
          </p>
          <p className="mt-4 text-sm text-fg-muted">
            ЗРУ-850 «О конкуренции», ст. 19. Всё работает локально, без внешних AI-сервисов — данные Комитета никуда не
            уходят.
          </p>
        </div>
        <Button asChild variant="accent" size="lg" className="relative">
          <Link href="/alerts">
            Открыть ленту алертов <ArrowRight />
          </Link>
        </Button>
      </Card>
    </footer>
  );
}
