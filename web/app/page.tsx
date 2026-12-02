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
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";

// Content: docs/01_Tracer_idea.md. Committee figures are cited with their source;
// every figure about our own data comes from /health and /dashboard/summary.

export default function Home() {
  return (
    <>
      <Hero />
      <Problem />
      <Gap />
      <Section id="how" label="Как это работает" title="Четыре слоя улик">
        <Reveal>
          <p className="mb-12 max-w-2xl text-[17px] leading-relaxed text-fg-muted">
            Каждый слой ищет свой след сговора, и каждый признак сравнивается с нормой своей категории товара — так меньше
            ложных тревог. Один признак ничего не доказывает, поэтому мы собираем несколько независимых.
          </p>
        </Reveal>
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
  label,
  title,
  children,
}: {
  id?: string;
  label: string;
  title: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mx-auto max-w-[1320px] scroll-mt-24 px-5 py-20 sm:px-8 sm:py-28">
      <div className="border-t border-hairline pt-6">
        <Reveal>
          <div className="text-[14px] text-fg-faint">{label}</div>
          <h2 className="serif mb-10 mt-3 max-w-4xl text-[44px] sm:text-[72px]">{title}</h2>
        </Reveal>
        {children}
      </div>
    </section>
  );
}

function Problem() {
  return (
    <Section label="Проблема" title="Сговор выглядит как обычная конкуренция">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
        <Reveal>
          <p className="text-[18px] leading-relaxed text-fg-muted">
            Несколько компаний заранее решают, кто выиграет лот. Остальные подают заявки «для вида», чуть дороже
            победителя. В следующий раз выигрывает другой из той же группы.{" "}
            <span className="text-fg">Бюджет платит почти стартовую цену.</span>
          </p>
          <p className="mt-6 text-[18px] leading-relaxed text-fg-muted">
            Сейчас такое находят в основном по жалобам и ручной сверке таблиц.
          </p>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="num text-[88px] leading-none tracking-[-0.05em] text-fg sm:text-[120px]">
            <CountUp value={1145} duration={2} />
          </div>
          <div className="mt-3 max-w-sm text-[18px] text-fg">случаев согласованных действий участников торгов в 2025 году</div>
          <dl className="mt-8 grid grid-cols-3 divide-x divide-hairline border-y border-hairline">
            <Fact value={<><CountUp value={23} /> тыс.</>} label="закупок проверено" />
            <Fact
              value={
                <>
                  <CountUp
                    value={18.8}
                    format={(n) => n.toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                  />{" "}
                  трлн
                </>
              }
              label="сумов в этих закупках"
            />
            <Fact value={<CountUp value={685} />} label="случаев аффилированности" />
          </dl>
          <div className="mt-4 text-[13px] text-fg-faint">Источник: статистика Комитета за 2025 год (kun.uz)</div>
        </Reveal>
      </div>
    </Section>
  );
}

function Fact({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="px-3 py-4 first:pl-0 sm:px-5">
      <dd className="num text-[20px] tracking-[-0.02em] sm:text-[26px]">{value}</dd>
      <dt className="mt-1 text-[13px] leading-snug text-fg-faint">{label}</dt>
    </div>
  );
}

function Gap() {
  const reduce = useReducedMotion();
  return (
    <Section
      label="Пробел"
      title={
        <>
          Цену заказчика проверяют. <span className="text-fg-muted">Участников — нет.</span>
        </>
      }
    >
      <div className="grid lg:grid-cols-2 lg:divide-x lg:divide-hairline">
        <Reveal className="pb-12 lg:pb-0 lg:pr-12">
          <div className="text-[14px] text-fg-faint">ИИ-модуль на госзакупках, с 1 марта 2026</div>
          <h3 className="serif mt-2 text-[34px]">Смотрит на стартовую цену</h3>
          <p className="mt-3 max-w-md text-[16px] leading-relaxed text-fg-muted">
            Сравнивает стартовую цену лота со средней по рынку и помечает лот, если цена выше на 10% или ниже на 20%.
          </p>
          <div className="mt-10 max-w-md">
            <div className="relative h-14">
              <div className="absolute inset-x-0 top-1/2 h-px bg-hairline-strong" />
              <div className="absolute top-1/2 h-8 -translate-y-1/2 border-x border-white/30" style={{ left: "20%", width: "50%" }} />
              <div className="absolute top-1/2 h-10 w-px -translate-y-1/2 bg-fg-muted" style={{ left: "53%" }} />
              <motion.div
                className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg"
                initial={reduce ? false : { left: "5%" }}
                whileInView={{ left: "60%" }}
                viewport={{ once: true }}
                transition={{ type: "spring", stiffness: 50, damping: 12, delay: 0.3 }}
              />
            </div>
            <div className="num relative h-5 text-[13px] text-fg-faint">
              <span className="absolute -translate-x-1/2" style={{ left: "20%" }}>−20%</span>
              <span className="absolute -translate-x-1/2" style={{ left: "53%" }}>рынок</span>
              <span className="absolute -translate-x-1/2" style={{ left: "70%" }}>+10%</span>
            </div>
          </div>
        </Reveal>
        <Reveal delay={0.1} className="border-t border-hairline pt-12 lg:border-t-0 lg:pl-12 lg:pt-0">
          <div className="text-[14px] text-fg-faint">Tracer</div>
          <h3 className="serif mt-2 text-[34px]">Смотрит на поведение участников</h3>
          <ul className="mt-6">
            {[
              "ставки «для вида» чуть выше победителя",
              "одни и те же компании выигрывают по очереди",
              "пары «заказчик — поставщик» раз за разом почти по стартовой цене",
              "заявки, поданные с разницей в минуты",
            ].map((s, i) => (
              <motion.li
                key={s}
                className="flex items-baseline gap-4 border-b border-hairline py-3 text-[16px] text-fg"
                initial={reduce ? false : { opacity: 0, x: -8 }}
                whileInView={{ opacity: 1, x: 0, transitionEnd: { transform: "none" } }}
                viewport={{ once: true }}
                transition={{ delay: 0.2 + i * 0.1, duration: 0.5 }}
              >
                <span className="num text-[13px] text-fg-faint">0{i + 1}</span>
                {s}
              </motion.li>
            ))}
          </ul>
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
    { v: d?.alerts.high, label: "алертов высокого риска" },
  ];
  return (
    <Section label="Реальные данные" title="Открытый портал, реальные протоколы">
      <Reveal>
        <p className="mb-12 max-w-2xl text-[17px] leading-relaxed text-fg-muted">
          У каждого лота есть протокол итогов: все участники, их цены, баллы и время подачи. Это та самая статистика
          ставок, на которой держатся мировые антикартельные системы — на узбекских данных.
        </p>
      </Reveal>
      <Reveal>
        <dl className="grid grid-cols-2 border-y border-hairline lg:grid-cols-4 lg:divide-x lg:divide-hairline">
          {items.map((it, i) => (
            <div
              key={it.label}
              className={`py-6 lg:px-6 lg:first:pl-0 ${i % 2 ? "pl-4" : "pr-4"} ${i < 2 ? "border-b border-hairline lg:border-b-0" : ""}`}
            >
              <dd className="num text-[34px] leading-none tracking-[-0.03em] sm:text-[48px]">
                {it.v != null ? <CountUp value={it.v} duration={1.8} /> : "—"}
              </dd>
              <dt className="mt-3 text-[14px] leading-snug text-fg-muted">{it.label}</dt>
            </div>
          ))}
        </dl>
      </Reveal>
      <div className="num mt-4 text-[13px] text-fg-faint">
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
    <Section label="Проверка модели" title="Как мы проверяем, что это работает">
      <ol className="border-t border-hairline">
        {steps.map((s, i) => (
          <li key={s.t} className="border-b border-hairline">
            <Reveal className="grid gap-2 py-6 sm:grid-cols-[64px_minmax(0,1fr)_minmax(0,1.3fr)] sm:gap-8">
              <span className="num text-[15px] text-fg-faint">0{i + 1}</span>
              <span className="serif text-[28px] sm:text-[32px]">{s.t}</span>
              <p className="text-[16px] leading-relaxed text-fg-muted">{s.d}</p>
            </Reveal>
          </li>
        ))}
      </ol>
      <Link
        href="/validation"
        className="group mt-6 inline-flex items-center gap-2 text-[14px] text-fg-muted transition-colors hover:text-fg"
      >
        Все метрики — на странице «Проверка модели», только из validation/metrics.json
        <ArrowRight className="h-4 w-4 stroke-[1.5] transition-transform group-hover:translate-x-1" />
      </Link>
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
    <Section label="Внедрение" title="Три этапа">
      <div className="relative">
        <div className="absolute left-[5px] top-0 h-full w-px bg-hairline lg:left-0 lg:top-[5px] lg:h-px lg:w-full" />
        <motion.div
          className="absolute left-[5px] top-0 h-full w-px origin-top bg-white/50 lg:left-0 lg:top-[5px] lg:h-px lg:w-full lg:origin-left"
          initial={reduce ? false : { scaleY: 0, scaleX: 0 }}
          whileInView={{ scaleY: 1, scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
        />
        <div className="grid gap-10 lg:grid-cols-3 lg:gap-10">
          {steps.map((s, i) => (
            <Reveal key={s.t} delay={0.15 + i * 0.2} className="relative pl-10 lg:pl-0 lg:pt-10">
              <span className="absolute left-0 top-1 h-[11px] w-[11px] rounded-full border border-white/60 bg-[#08111f] lg:top-0" />
              <div className="num text-[13px] text-fg-faint">Этап {i + 1}</div>
              <div className="serif mt-1 text-[30px]">{s.t}</div>
              <p className="mt-2 max-w-sm text-[16px] leading-relaxed text-fg-muted">{s.d}</p>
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
    <Section label="Команда" title="Кто это делает">
      <div className="border-t border-hairline">
        {people.map((p, i) => (
          <Reveal key={p.n} delay={i * 0.06}>
            <div className="flex flex-col gap-1 border-b border-hairline py-5 sm:flex-row sm:items-baseline sm:justify-between">
              <div className="serif text-[34px]">{p.n}</div>
              <div className="text-[15px] text-fg-muted">{p.r}</div>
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
      <div className="flex flex-col items-start gap-10 border-t border-hairline pt-12 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <LogoMark className="mb-6 h-9 w-9 text-fg" animate={false} />
          <p className="serif text-[36px] sm:text-[48px]">
            Tracer не выносит приговор. <span className="text-fg-muted">Он даёт обоснованный повод для проверки.</span>
          </p>
          <p className="mt-5 text-[14px] text-fg-muted">
            ЗРУ-850 «О конкуренции», ст. 19. Всё работает локально, без внешних AI-сервисов — данные Комитета никуда не
            уходят.
          </p>
        </div>
        <Button asChild variant="accent" size="lg">
          <Link href="/alerts">
            Открыть ленту алертов <ArrowRight />
          </Link>
        </Button>
      </div>
    </footer>
  );
}
