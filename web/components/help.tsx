"use client";

import { ArrowLeft, ArrowRight, BookOpen, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { GLOSSARY, type TermKey } from "@/lib/glossary";
import { cn } from "@/lib/utils";

/* ───────────────────────── term tooltip ───────────────────────── */

/** A technical word with a dotted underline; hover or focus shows its one-sentence definition. */
export function Term({ k, children, className }: { k: TermKey; children?: React.ReactNode; className?: string }) {
  return (
    <span className={cn("group/term relative inline", className)}>
      <span
        tabIndex={0}
        className="cursor-help underline decoration-fg-faint decoration-dotted underline-offset-[3px] focus:outline-none"
      >
        {children ?? k}
      </span>
      <span
        role="tooltip"
        className="glass pointer-events-none !absolute left-0 top-full z-50 mt-1.5 hidden w-72 !rounded-lg px-3.5 py-2.5 text-left text-[13.5px] font-normal normal-case leading-relaxed tracking-normal text-fg-muted group-focus-within/term:block group-hover/term:block"
      >
        {GLOSSARY[k]}
      </span>
    </span>
  );
}

/* ───────────────────────── page lead + "how to read" ───────────────────────── */

type Guide = { lead: string; help: { t: string; d: string }[] };

const GUIDES: { match: RegExp; g: Guide }[] = [
  {
    match: /^\/alerts/,
    g: {
      lead: "Закупки, где система нашла признаки сговора. Самые подозрительные — сверху.",
      help: [
        { t: "Одна строка — одна закупка", d: "Номер дела, категория товара, заказчик, победитель и главная причина подозрения." },
        { t: "Риск от 0 до 100", d: "Красный — высокий (от 55), жёлтый — средний (от 35). Высокий ставится только при уликах минимум в двух слоях." },
        { t: "Значки слоёв", d: "Ставки, поведение, связи, документы — какие группы улик сработали. Чем больше слоёв, тем надёжнее подозрение." },
        { t: "Статус дела", d: "Новое → в работе → подтверждено или ложная тревога. Отметки следователя сохраняются для дообучения." },
        { t: "Что делать", d: "Откройте дело сверху списка: там простое объяснение, улики со ссылками на протокол и кнопка досье." },
      ],
    },
  },
  {
    match: /^\/tenders\//,
    g: {
      lead: "Одна закупка: почему она подозрительна, на каких фактах это основано и сколько мог переплатить бюджет.",
      help: [
        { t: "«Почему это подозрительно»", d: "Два-три предложения простыми словами — собраны из улик этого дела." },
        { t: "Риск и слои", d: "Число из 100 и вклад каждого слоя улик: ставки, поведение, связи, документы." },
        { t: "Улики", d: "Каждая карточка — конкретный факт: значение в этом лоте, норма категории и ссылка на протокол или лот." },
        { t: "Вкладки", d: "«Ставки» — протокол с ценами и временем подачи; «Связи» — граф группы компаний; «История» — журнал действий." },
        { t: "Досье", d: "Кнопка «Досье» готовит служебную записку по ст. 19 ЗРУ-850: только проверенные факты из данных." },
      ],
    },
  },
  {
    match: /^\/groups\/.+/,
    g: {
      lead: "Группа компаний, которые регулярно участвуют в одних и тех же торгах, — и как они делят победы.",
      help: [
        { t: "Граф", d: "Точки — компании, линии — совместные торги. Толще линия — чаще встречаются." },
        { t: "Ротация", d: "Если победы переходят от одной компании группы к другой по очереди — это признак раздела рынка." },
        { t: "Вечные проигравшие", d: "Участвуют, но почти не выигрывают: их заявки создают видимость конкуренции." },
        { t: "Лоты группы", d: "Все закупки, где участвовала группа, с риском каждой." },
      ],
    },
  },
  {
    match: /^\/groups$/,
    g: {
      lead: "Группы компаний, которые часто встречаются в одних торгах и могут делить рынок между собой.",
      help: [
        { t: "Группа", d: "Сообщество в графе совместных участий: компании, которые снова и снова подают заявки на одни и те же лоты." },
        { t: "Побед внутри", d: "Доля совместных лотов, где победитель — тоже из группы. Близко к 100% — подозрительно." },
        { t: "Что делать", d: "Откройте группу, чтобы увидеть граф, ротацию побед и связанные дела." },
      ],
    },
  },
  {
    match: /^\/companies\//,
    g: {
      lead: "Профиль компании: где она участвовала, что выигрывала и с кем чаще всего встречается в торгах.",
      help: [
        { t: "Демо-режим", d: "Названия и ИНН скрыты. Индивидуальные предприниматели не показываются никогда." },
        { t: "Участия и победы", d: "Сколько раз компания подавала заявки и сколько раз выиграла." },
        { t: "Связи", d: "Компании и заказчики, с которыми она встречается чаще всего." },
      ],
    },
  },
  {
    match: /^\/market/,
    g: {
      lead: "Картина рынка за год: где чаще всего встречаются признаки сговора и какие пары «заказчик — поставщик» выделяются.",
      help: [
        { t: "Категории", d: "Для каждой категории товара — число лотов, доля подозрительных и оценка переплаты." },
        { t: "Пары", d: "Заказчики, которые почти всегда покупают у одного и того же поставщика." },
        { t: "Норма категории", d: "Все сравнения ведутся внутри категории: продукты питания сравниваются с продуктами, стройка — со стройкой." },
      ],
    },
  },
  {
    match: /^\/documents/,
    g: {
      lead: "Проверка файлов заявок: если у «конкурентов» один автор или одна программа, это улика.",
      help: [
        { t: "Только демо", d: "Портал не публикует файлы заявок; здесь — демонстрационные наборы. Реальные файлы следователь получает у оператора." },
        { t: "Что проверяется", d: "Автор документа, программа и версия, время создания, сходство текста и общие опечатки." },
        { t: "Как читать", d: "Совпадение у компаний, которые должны конкурировать, подсвечивается как улика." },
      ],
    },
  },
  {
    match: /^\/dossiers$/,
    g: {
      lead: "Служебные записки по делам: факты с источниками, готовые для передачи в работу.",
      help: [
        { t: "Досье", d: "Собирается из улик дела по ст. 19 ЗРУ-850. Каждый факт сверяется с данными, выдуманное не попадает." },
        { t: "Как создать", d: "Откройте дело и нажмите «Досье». Записка появится в этом списке." },
      ],
    },
  },
  {
    match: /^\/validation/,
    g: {
      lead: "Насколько системе можно доверять: проверка на доказанных картелях, на подмешанной синтетике и сравнение с простыми правилами.",
      help: [
        { t: "Доказанные картели", d: "Модель проверяют на делах Швейцарии и Японии, которых она не видела при обучении." },
        { t: "Независимая проверка", d: "В реальные лоты подмешаны картели от генератора, который писал другой человек, не видя кода моделей." },
        { t: "Простые правила", d: "Сравнение с правилами вроде «цена ≥ 98% стартовой» на той же выборке." },
        { t: "Термины", d: "Наведите на подчёркнутое слово — появится объяснение в одно предложение." },
      ],
    },
  },
  {
    match: /^\/model/,
    g: {
      lead: "Какая версия модели работает сейчас, на чём она обучена и как отметки инспекторов делают её точнее.",
      help: [
        { t: "Версия", d: "У каждой модели есть номер и дата обучения. Прошлые версии видны в истории внизу страницы." },
        { t: "Цикл", d: "Каждую ночь подтягиваются новые сделки, риск пересчитывается, инспектор отмечает дела, раз в месяц модель дообучается." },
        { t: "Отметки", d: "«Подтверждено» и «ложная тревога» в карточке дела — это новые примеры для обучения." },
        { t: "Качество", d: "Числа проверки берутся из validation/metrics.json; подробности — на странице «Проверка модели»." },
      ],
    },
  },
  {
    match: /^\/sources/,
    g: {
      lead: "Откуда приходят данные и как прошли последние ежедневные обновления.",
      help: [
        { t: "Подключено", d: "Площадка опрашивается автоматически каждый день; видно время последней синхронизации и число сделок." },
        { t: "Нужен доступ", d: "Модуль для площадки готов к подключению, но нужен официальный доступ к её данным." },
        { t: "Журнал", d: "Последние запуски: сколько пришло новых сделок и сколько из них стали делами." },
      ],
    },
  },
  {
    match: /^\/search/,
    g: {
      lead: "Поиск по делам, компаниям и группам.",
      help: [{ t: "Что искать", d: "Номер лота, номер дела, название категории или компании (в демо-режиме названия скрыты)." }],
    },
  },
];

export function guideFor(pathname: string) {
  return GUIDES.find((x) => x.match.test(pathname))?.g;
}

/** One plain sentence about the page + a "Как читать эту страницу" link that opens a side panel. */
export function PageGuide() {
  const pathname = usePathname();
  const g = guideFor(pathname);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  if (!g) return null;
  return (
    <div className="no-print mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <p className="max-w-3xl text-[16.5px] leading-relaxed text-fg-muted">{g.lead}</p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-[14px] font-medium text-amber underline-offset-4 hover:underline"
      >
        <BookOpen className="h-4 w-4" /> Как читать эту страницу
      </button>
      <SidePanel open={open} onClose={() => setOpen(false)} title="Как читать эту страницу">
        <ol className="space-y-5">
          {g.help.map((h, i) => (
            <li key={h.t} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3">
              <span className="num grid h-7 w-7 place-items-center rounded-full bg-amber/10 text-[13px] font-semibold text-amber">{i + 1}</span>
              <div>
                <div className="text-[15.5px] font-semibold text-fg">{h.t}</div>
                <p className="mt-1 text-[14.5px] leading-relaxed text-fg-muted">{h.d}</p>
              </div>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            openTour();
          }}
          className="mt-8 inline-flex items-center gap-2 text-[14px] font-medium text-amber hover:underline"
        >
          Пройти обучение заново <ArrowRight className="h-4 w-4" />
        </button>
      </SidePanel>
    </div>
  );
}

function SidePanel({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[80] bg-[#0f172a]/30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            role="dialog"
            aria-label={title}
            className="fixed inset-y-0 right-0 z-[81] flex w-full max-w-[420px] flex-col border-l border-line bg-paper shadow-[-8px_0_24px_rgba(15,23,42,0.08)]"
            initial={{ x: 440 }}
            animate={{ x: 0 }}
            exit={{ x: 440 }}
            transition={{ type: "spring", stiffness: 420, damping: 42 }}
          >
            <div className="flex h-16 items-center border-b border-line px-6">
              <h2 className="text-[17px] font-semibold text-fg">{title}</h2>
              <button type="button" onClick={onClose} aria-label="Закрыть" className="ml-auto rounded-md p-1.5 text-fg-faint hover:bg-surface-2 hover:text-fg">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ───────────────────────── first-visit tour ───────────────────────── */

const LS_TOUR = "shaffof.tour.done";
const TOUR_EVENT = "shaffof:tour";
const TOUR_CASE = "/tenders/497687";

const STEPS: { title: string; text: string; path: string; target: string }[] = [
  {
    title: "Лента",
    text: "Здесь все закупки, где система нашла признаки сговора. Самые подозрительные — сверху. Нажмите на строку, чтобы открыть дело.",
    path: "/alerts",
    target: "feed",
  },
  {
    title: "Дело",
    text: "Дело — одна закупка. Первым идёт объяснение простыми словами, почему она подозрительна, затем риск от 0 до 100.",
    path: TOUR_CASE,
    target: "why",
  },
  {
    title: "Улики",
    text: "Каждая улика — конкретный факт: значение в лоте, норма категории и ссылка на протокол. Высокий риск — только при уликах минимум в двух слоях.",
    path: TOUR_CASE,
    target: "evidence",
  },
  {
    title: "Досье",
    text: "Кнопка «Досье» готовит служебную записку для Комитета: только факты из данных, каждый со ссылкой на источник.",
    path: TOUR_CASE,
    target: "dossier",
  },
];

/** Re-open the tour from anywhere (sidebar button, help panel). */
export function openTour() {
  window.dispatchEvent(new Event(TOUR_EVENT));
}

export function Tour() {
  const router = useRouter();
  const pathname = usePathname();
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    const start = () => setStep(0);
    window.addEventListener(TOUR_EVENT, start);
    // `?tour=0` lets screenshots and demos skip it without touching storage.
    const skip = new URLSearchParams(window.location.search).get("tour") === "0";
    // First visit: start on the feed only, never pull someone away from a page they opened by link.
    if (!skip && window.location.pathname === "/alerts" && localStorage.getItem(LS_TOUR) !== "1") setStep(0);
    return () => window.removeEventListener(TOUR_EVENT, start);
  }, []);

  const s = step != null ? STEPS[step] : null;

  // Move to the step's page, then outline its target once it has rendered.
  useEffect(() => {
    if (!s) return;
    if (pathname !== s.path) {
      router.push(s.path);
      return;
    }
    let el: HTMLElement | null = null;
    let tries = 0;
    const id = window.setInterval(() => {
      el = document.getElementById(`tour-${s.target}`);
      if (el || ++tries > 40) {
        window.clearInterval(id);
        if (el) {
          el.classList.add("tour-target");
          el.scrollIntoView({ behavior: "smooth", block: s.target === "evidence" ? "start" : "center" });
        }
      }
    }, 100);
    return () => {
      window.clearInterval(id);
      el?.classList.remove("tour-target");
    };
  }, [s, pathname, router]);

  const close = () => {
    localStorage.setItem(LS_TOUR, "1");
    setStep(null);
  };

  return (
    <AnimatePresence>
      {s && step != null && (
        <motion.div
          role="dialog"
          aria-label="Обучение"
          className="no-print fixed inset-x-3 bottom-3 z-[75] rounded-xl border border-line bg-paper p-5 shadow-[0_12px_32px_rgba(15,23,42,0.16)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[380px]"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
        >
          <div className="flex items-center gap-2">
            <span className="text-[12.5px] font-medium uppercase tracking-[0.08em] text-fg-faint">
              Обучение · шаг {step + 1} из {STEPS.length}
            </span>
            <button type="button" onClick={close} aria-label="Закрыть обучение" className="ml-auto rounded-md p-1 text-fg-faint hover:bg-surface-2 hover:text-fg">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2 text-[18px] font-semibold text-fg">{s.title}</div>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-fg-muted">{s.text}</p>
          <div className="mt-4 flex items-center gap-2">
            <div className="flex gap-1.5">
              {STEPS.map((_, i) => (
                <span key={i} className={cn("h-1.5 w-5 rounded-full", i <= step ? "bg-amber" : "bg-line-strong")} />
              ))}
            </div>
            <div className="ml-auto flex gap-2">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  className="inline-flex h-9 items-center gap-1 rounded-lg px-3 text-[14px] text-fg-muted ring-1 ring-inset ring-line-strong hover:text-fg"
                >
                  <ArrowLeft className="h-4 w-4" /> Назад
                </button>
              )}
              <button
                type="button"
                onClick={() => (step < STEPS.length - 1 ? setStep(step + 1) : close())}
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-amber px-3.5 text-[14px] font-medium text-on-accent hover:bg-[#1E40AF]"
              >
                {step < STEPS.length - 1 ? (
                  <>
                    Дальше <ArrowRight className="h-4 w-4" />
                  </>
                ) : (
                  "Понятно"
                )}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
