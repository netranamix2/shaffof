"use client";

import { useMutation } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Block, PageHead } from "@/components/page-head";
import { PageShell } from "@/components/page-shell";
import { ErrorBox, Loading } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, DEMO_SETS, USE_MOCKS, type DemoSet } from "@/lib/api";
import { fmtDateTime, fmtInterval, fmtPct, plural } from "@/lib/format";
import type { DocumentsCheck } from "@/lib/types";
import { cn } from "@/lib/utils";

const SETS: { id: DemoSet; title: string; note: string }[] = [
  { id: "set_collusion", title: "Заявки одного автора", note: "4 «разных» компании, ожидается сильный сигнал" },
  { id: "set_honest", title: "Честные заявки", note: "разные авторы, программы и дни, ожидается: сигнала нет" },
  { id: "set_borderline", title: "Типовая форма заказчика", note: "похожий текст, но разные авторы; проверка на ложную тревогу" },
];

const VERDICT: Record<string, { title: string; text: string; hot?: boolean }> = {
  strong: {
    title: "Сильная улика",
    text: "Документы «разных» компаний подготовлены одним автором, почти одновременно, с одинаковыми опечатками.",
    hot: true,
  },
  weak: {
    title: "Слабый сигнал",
    text: "Тексты похожи, но авторы, программы и дни разные — вероятно, участники заполнили типовую форму заказчика. Само по себе это риск не повышает.",
  },
  none: { title: "Совпадений нет", text: "Разные авторы, программы, дни и тексты. Документы не указывают на общий источник." },
};

export default function DocumentsPage() {
  const [set, setSet] = useState<DemoSet | "upload" | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const demo = useMutation({ mutationFn: (s: DemoSet) => api.checkDemoSet(s) });
  const upload = useMutation({ mutationFn: (files: File[]) => api.checkDocuments(files) });
  const active = set === "upload" ? upload : demo;

  const pick = (s: DemoSet) => {
    setSet(s);
    demo.mutate(s);
    window.history.replaceState(null, "", `?set=${s}`);
  };
  // Deep link: /documents?set=set_collusion opens a set directly.
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("set");
    if (s && s in DEMO_SETS) {
      setSet(s as DemoSet);
      demo.mutate(s as DemoSet);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onFiles = (list: FileList | null) => {
    const files = [...(list ?? [])].slice(0, 10);
    if (files.length < 2) return;
    setSet("upload");
    upload.mutate(files);
  };

  return (
    <PageShell>
      <PageHead
        label="Слой D · метаданные заявок"
        title="Проверка документов"
        meta="В каждом Word- и PDF-файле записано, кто и когда его создал и в какой программе. Если у «конкурентов» один автор, минуты разницы и одинаковые опечатки — это улика."
      />
      <div className="mt-6 inline-flex items-center gap-2 rounded-md border border-hairline-strong px-3 py-1.5 text-[13px] text-fg-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-fg-muted" />
        Демонстрационные файлы: компании, ИНН и лот DEMO-2026-0001 вымышлены
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <div className="text-[14px] text-fg-faint">Выберите демо-набор</div>
          <div className="mt-3 border-t border-hairline">
            {SETS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => pick(s.id)}
                className={cn(
                  "group flex w-full flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-hairline py-4 text-left transition-colors",
                  set === s.id ? "text-fg" : "text-fg-muted hover:text-fg",
                )}
              >
                <span className="flex items-baseline gap-4">
                  <span className={cn("h-2 w-2 shrink-0 translate-y-[-2px] rounded-full", set === s.id ? "bg-fg" : "border border-decor")} />
                  <span className="serif text-[26px]">{s.title}</span>
                </span>
                <span className="text-[14px] text-fg-faint">
                  <span className="num text-fg-muted">{s.id}</span> · {DEMO_SETS[s.id].length} файла · {s.note}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="lg:pt-8">
          <div className="text-[14px] text-fg-faint">Или загрузите свои файлы</div>
          <input
            ref={input}
            type="file"
            multiple
            accept=".docx,.pdf"
            className="hidden"
            onChange={(e) => onFiles(e.target.files)}
          />
          <Button variant="outline" className="mt-3 w-full" disabled={USE_MOCKS} onClick={() => input.current?.click()}>
            <Upload /> Загрузить 2–10 файлов docx / pdf
          </Button>
          <p className="mt-2 text-[13px] leading-relaxed text-fg-faint">
            {USE_MOCKS
              ? "В режиме моков загрузка отключена: анализ файлов делает бэкенд. Демо-наборы показывают заранее извлечённые метаданные."
              : "Файлы отправляются только на ваш сервер Tracer, во внешние сервисы ничего не уходит."}
          </p>
        </div>
      </div>

      <div className="mt-14">
        {!set ? (
          <div className="border-t border-hairline pt-6 text-[15px] text-fg-muted">
            Выберите набор, чтобы увидеть метаданные и совпадения.
          </div>
        ) : active.isPending ? (
          <Loading rows={4} label="Читаем метаданные…" />
        ) : active.error ? (
          <ErrorBox error={active.error} />
        ) : active.data ? (
          <Result key={set} r={active.data} />
        ) : null}
      </div>
    </PageShell>
  );
}

function Result({ r }: { r: DocumentsCheck }) {
  const reduce = useReducedMotion();
  const v = VERDICT[r.verdict] ?? { title: r.verdict, text: "" };
  const count = (field: "author" | "app" | "last_modified_by", value: string) =>
    value ? r.files.filter((f) => (f[field] ?? "") === value).length : 0;
  const matches = [...r.matches].sort((a, b) => score(b) - score(a));
  const step = (i: number) => ({
    initial: reduce ? false : ({ opacity: 0, y: 10 } as const),
    animate: { opacity: 1, y: 0, transitionEnd: { transform: "none" } },
    transition: { delay: reduce ? 0 : i * 0.08, duration: 0.45, ease: [0.16, 1, 0.3, 1] as const },
  });

  return (
    <div className="space-y-14">
      <motion.div {...step(0)} className="border-t border-hairline pt-6">
        <div className="text-[14px] text-fg-faint">Итог проверки</div>
        <div className={cn("serif mt-2 text-[44px] sm:text-[56px]", v.hot ? "text-amber" : "text-fg")}>{v.title}</div>
        <p className="mt-2 max-w-3xl text-[16px] leading-relaxed text-fg-muted">{v.text}</p>
      </motion.div>

      <motion.div {...step(1)}>
        <Block title="Метаданные" note="повторяющиеся значения выделены">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-0">Файл</TableHead>
                <TableHead>Автор</TableHead>
                <TableHead>Изменил</TableHead>
                <TableHead>Программа</TableHead>
                <TableHead>Создан</TableHead>
                <TableHead className="pr-0">Изменён</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {r.files.map((f) => (
                <TableRow key={f.name}>
                  <TableCell className="num whitespace-nowrap pl-0 text-[13px]">{f.name}</TableCell>
                  <Meta value={f.author} repeated={count("author", f.author) > 1} />
                  <Meta value={f.last_modified_by ?? ""} repeated={count("last_modified_by", f.last_modified_by ?? "") > 1} />
                  <Meta value={f.app} repeated={count("app", f.app) > 1} />
                  <TableCell className="num whitespace-nowrap text-fg-muted">{fmtDateTime(f.created)}</TableCell>
                  <TableCell className="num whitespace-nowrap pr-0 text-fg-muted">{fmtDateTime(f.modified)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Block>
      </motion.div>

      <motion.div {...step(2)}>
        <Block
          title="Пары файлов"
          note={`${matches.length} ${plural(matches.length, ["пара", "пары", "пар"])} · сначала самые подозрительные`}
        >
          <div className="grid gap-x-10 border-t border-hairline md:grid-cols-2">
            {matches.map((m, i) => (
              <motion.div key={m.a + m.b} {...step(3 + i)} className="border-b border-hairline py-5">
                <div className="num flex flex-wrap items-baseline gap-x-2 text-[13px] text-fg-muted">
                  <span className="text-fg">{short(m.a)}</span>
                  <span className="text-fg-faint">↔</span>
                  <span className="text-fg">{short(m.b)}</span>
                </div>
                <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1.5 text-[14px]">
                  <dt className="text-fg-muted">Один автор</dt>
                  <dd className={cn("text-right", m.same_author ? "text-fg" : "text-fg-faint")}>{m.same_author ? "да" : "нет"}</dd>
                  <dt className="text-fg-muted">Созданы с разницей</dt>
                  <dd className={cn("num text-right", m.minutes_apart <= 30 ? "text-fg" : "text-fg-faint")}>
                    {fmtInterval(m.minutes_apart)}
                  </dd>
                  <dt className="text-fg-muted">Сходство текста</dt>
                  <dd className="num text-right text-fg">{fmtPct(m.text_similarity, 0)}</dd>
                </dl>
                <div className="mt-2 h-px bg-hairline">
                  <div className="h-px bg-white/60" style={{ width: `${m.text_similarity * 100}%` }} />
                </div>
                <div className="mt-3 text-[14px]">
                  <span className="text-fg-muted">Общие опечатки: </span>
                  {m.shared_typos.length ? (
                    m.shared_typos.map((t, j) => (
                      <span key={t}>
                        {j > 0 && ", "}
                        <mark className="rounded-sm bg-amber/15 px-1 text-amber decoration-amber/60">«{t}»</mark>
                      </span>
                    ))
                  ) : (
                    <span className="text-fg-faint">нет</span>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </Block>
      </motion.div>
    </div>
  );
}

function Meta({ value, repeated }: { value: string; repeated: boolean }) {
  return (
    <TableCell className={cn("whitespace-nowrap", repeated ? "text-fg" : "text-fg-muted")}>
      {value ? (
        <>
          {repeated && <span className="mr-1.5 inline-block h-1.5 w-1.5 translate-y-[-2px] rounded-full bg-fg" />}
          {value}
        </>
      ) : (
        <span className="text-fg-faint">—</span>
      )}
    </TableCell>
  );
}

function short(name: string) {
  return name.replace(/\.(docx|pdf)$/i, "").replace(/_/g, " ");
}

function score(m: DocumentsCheck["matches"][number]) {
  return (m.same_author ? 2 : 0) + (m.minutes_apart <= 30 ? 1 : 0) + m.shared_typos.length * 2 + m.text_similarity;
}
