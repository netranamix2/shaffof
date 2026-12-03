"use client";

import { useMutation } from "@tanstack/react-query";
import { Copy, FileSearch, FileText, FolderOpen, ScanSearch, Upload } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { PageShell } from "@/components/page-shell";
import { ErrorBox } from "@/components/query-state";
import { EmptyState, Panel, Skeleton, ViewHeader } from "@/components/ui/panel";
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
      <ViewHeader
        title="Проверка документов (демо)"
        meta="Документы (слой D) · в каждом Word- и PDF-файле записано, кто и когда его создал и в какой программе. Один автор у «конкурентов», минуты разницы и одинаковые опечатки — улика."
        actions={
          <span className="inline-flex items-center gap-2 rounded-md bg-amber/10 px-2.5 py-1 text-[14px] text-amber ring-1 ring-inset ring-amber/30">
            <span className="h-1.5 w-1.5 rounded-full bg-amber" />
            Демонстрационные файлы: компании, ИНН и лот DEMO-2026-0001 вымышлены
          </span>
        }
      />

      <div className="grid grid-cols-12 gap-4 lg:gap-6">
        <Panel className="col-span-12 lg:col-span-8" icon={<FolderOpen />} title="Демо-наборы" info="Файлы лежат в data/demo_docs; метаданные извлечены из самих файлов." bodyClassName="p-0">
          <div role="radiogroup" aria-label="Демо-набор">
            {SETS.map((s) => {
              const on = set === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => pick(s.id)}
                  className={cn(
                    "relative flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left transition-colors last:border-0",
                    on ? "bg-white/[0.05]" : "hover:bg-white/[0.025]",
                  )}
                >
                  {on && <span className="absolute inset-y-0 left-0 w-[2px] bg-amber" />}
                  <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full border", on ? "border-fg" : "border-line-strong")}>
                    {on && <span className="h-2 w-2 rounded-full bg-fg" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15.5px] font-medium text-fg">{s.title}</span>
                    <span className="block truncate text-[14px] text-fg-faint">{s.note}</span>
                  </span>
                  <span className="num hidden shrink-0 text-[13.5px] text-fg-faint sm:block">
                    {s.id} · {DEMO_SETS[s.id].length} {plural(DEMO_SETS[s.id].length, ["файл", "файла", "файлов"])}
                  </span>
                </button>
              );
            })}
          </div>
        </Panel>
        <Panel className="col-span-12 lg:col-span-4" icon={<Upload />} title="Свои файлы">
          <input ref={input} type="file" multiple accept=".docx,.pdf" className="hidden" onChange={(e) => onFiles(e.target.files)} />
          <Button variant="outline" size="sm" className="w-full" disabled={USE_MOCKS} onClick={() => input.current?.click()}>
            <Upload /> Загрузить 2–10 файлов docx / pdf
          </Button>
          <p className="mt-2 text-[14px] leading-relaxed text-fg-faint">
            {USE_MOCKS
              ? "В режиме моков загрузка отключена: анализ файлов делает бэкенд. Демо-наборы показывают заранее извлечённые метаданные."
              : "Файлы отправляются только на ваш сервер Shaffof, во внешние сервисы ничего не уходит."}
          </p>
        </Panel>
      </div>

      <div className="mt-3 lg:mt-4">
        {!set ? (
          <Panel icon={<ScanSearch />} title="Результат">
            <EmptyState icon={<FileSearch />} title="Выберите набор">
              Метаданные файлов, совпадения по парам и итог проверки появятся здесь.
            </EmptyState>
          </Panel>
        ) : active.isPending ? (
          <div className="space-y-3" role="status" aria-label="Читаем метаданные">
            <Skeleton className="h-24 rounded-[10px]" />
            <Skeleton className="h-56 rounded-[10px]" />
          </div>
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

  return (
    <div className="grid grid-cols-12 gap-4 lg:gap-6">
      <motion.section
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        className="panel relative col-span-12 overflow-hidden px-5 py-4"
      >
        <span className={cn("absolute inset-y-0 left-0 w-[3px]", v.hot ? "bg-amber" : r.verdict === "weak" ? "bg-risk-medium" : "bg-risk-low")} />
        <div className="text-[13.5px] text-fg-faint">Итог проверки · {r.files.length} {plural(r.files.length, ["файл", "файла", "файлов"])}</div>
        <div className={cn("mt-1 text-[22px] font-semibold", v.hot ? "text-amber" : "text-fg")}>{v.title}</div>
        <p className="mt-1 max-w-3xl text-[15px] leading-relaxed text-fg-muted">{v.text}</p>
      </motion.section>

      <Panel
        className="col-span-12"
        icon={<FileText />} title="Метаданные файлов"
        info="Повторяющиеся значения отмечены точкой: один автор или одна программа у «разных» компаний."
        csv={() => ({
          filename: "shaffof_documents_metadata",
          rows: r.files.map((f) => ({ file: f.name, author: f.author, last_modified_by: f.last_modified_by ?? "", app: f.app, created: f.created, modified: f.modified })),
        })}
        bodyClassName="px-4 pb-2 pt-1"
        delay={0.05}
      >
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
                <TableCell className="num whitespace-nowrap pl-0 text-[14px]">{f.name}</TableCell>
                <Meta value={f.author} repeated={count("author", f.author) > 1} />
                <Meta value={f.last_modified_by ?? ""} repeated={count("last_modified_by", f.last_modified_by ?? "") > 1} />
                <Meta value={f.app} repeated={count("app", f.app) > 1} />
                <TableCell className="num whitespace-nowrap text-fg-muted">{fmtDateTime(f.created)}</TableCell>
                <TableCell className="num whitespace-nowrap pr-0 text-fg-muted">{fmtDateTime(f.modified)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>

      <Panel
        className="col-span-12"
        icon={<Copy />} title={`Пары файлов · ${matches.length} ${plural(matches.length, ["пара", "пары", "пар"])}`}
        info="Сначала самые подозрительные: один автор, создание с разницей до 30 минут, общие опечатки, сходство текста."
        csv={() => ({
          filename: "shaffof_documents_pairs",
          rows: matches.map((m) => ({ a: m.a, b: m.b, same_author: m.same_author, minutes_apart: m.minutes_apart, text_similarity: m.text_similarity, shared_typos: m.shared_typos.join(", ") })),
        })}
        delay={0.1}
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {matches.map((m) => {
            const strong = m.same_author || m.shared_typos.length > 0;
            return (
              <article key={m.a + m.b} className="relative overflow-hidden rounded-lg border border-line bg-surface-2 py-3 pl-4 pr-3.5">
                <span className={cn("absolute inset-y-0 left-0 w-[3px]", strong ? "bg-amber" : m.text_similarity > 0.9 ? "bg-risk-medium" : "bg-risk-low")} />
                <div className="num flex flex-wrap items-baseline gap-x-2 text-[14px]">
                  <span className="text-fg">{short(m.a)}</span>
                  <span className="text-fg-faint">↔</span>
                  <span className="text-fg">{short(m.b)}</span>
                </div>
                <dl className="mt-2.5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 text-[14px]">
                  <dt className="text-fg-faint">Один автор</dt>
                  <dd className={cn("text-right", m.same_author ? "text-fg" : "text-fg-faint")}>{m.same_author ? "да" : "нет"}</dd>
                  <dt className="text-fg-faint">Созданы с разницей</dt>
                  <dd className={cn("num text-right", m.minutes_apart <= 30 ? "text-fg" : "text-fg-faint")}>{fmtInterval(m.minutes_apart)}</dd>
                  <dt className="text-fg-faint">Сходство текста</dt>
                  <dd className="num text-right text-fg">{fmtPct(m.text_similarity, 0)}</dd>
                </dl>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div className="h-full rounded-full bg-white/55" style={{ width: `${m.text_similarity * 100}%` }} />
                </div>
                <div className="mt-2.5 text-[14px]">
                  <span className="text-fg-faint">Общие опечатки: </span>
                  {m.shared_typos.length ? (
                    m.shared_typos.map((t, j) => (
                      <span key={t}>
                        {j > 0 && ", "}
                        <mark className="rounded-sm bg-amber/15 px-1 text-amber">«{t}»</mark>
                      </span>
                    ))
                  ) : (
                    <span className="text-fg-faint">нет</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </Panel>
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
