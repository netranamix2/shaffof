"use client";

import { useMutation } from "@tanstack/react-query";
import { Copy, Download, FileSearch, FileText, FolderOpen, ListChecks, ScanSearch, Upload } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { PageShell } from "@/components/page-shell";
import { ErrorBox } from "@/components/query-state";
import { EmptyState, Panel, Skeleton, ViewHeader } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, DEMO_SETS, type DemoSet } from "@/lib/api";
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
    title: "Сильный сигнал",
    text: "Документы «разных» компаний подготовлены одним автором, почти одновременно, с одинаковыми опечатками.",
    hot: true,
  },
  medium: {
    title: "Средний сигнал",
    text: "Часть признаков общего источника есть, но не все сразу. Стоит запросить у участников исходные файлы.",
  },
  weak: {
    title: "Не сильный сигнал",
    text: "Тексты похожи, но авторы, программы и дни разные — вероятно, участники заполнили типовую форму заказчика. Само по себе это риск не повышает.",
  },
  none: { title: "Совпадений нет", text: "Разные авторы, программы, дни и тексты. Документы не указывают на общий источник." },
};

export default function DocumentsPage() {
  const [set, setSet] = useState<DemoSet | "upload" | null>(null);
  // null = checking; true = backend answers, the check runs live (even when the rest of the app is on mocks)
  const [live, setLive] = useState<boolean | null>(null);
  const [source, setSource] = useState<"live" | "saved">("saved");
  const input = useRef<HTMLInputElement>(null);
  const demo = useMutation({
    mutationFn: async (s: DemoSet) => {
      const on = (await api.pingLive()) === true;
      setLive(on);
      setSource(on ? "live" : "saved");
      return api.checkDemoSet(s, on);
    },
  });
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      setSource("live");
      return api.checkDocumentsLive(files);
    },
  });
  const active = set === "upload" ? upload : demo;

  const pick = (s: DemoSet) => {
    setSet(s);
    demo.mutate(s);
    window.history.replaceState(null, "", `?set=${s}`);
  };
  useEffect(() => {
    let alive = true;
    api.pingLive().then((on) => alive && setLive(on));
    // Deep link: /documents?set=set_collusion opens a set directly.
    const s = new URLSearchParams(window.location.search).get("set");
    if (s && s in DEMO_SETS) {
      setSet(s as DemoSet);
      demo.mutate(s as DemoSet);
    }
    return () => {
      alive = false;
    };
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
                <div key={s.id} className="flex items-stretch border-b border-line last:border-0">
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => pick(s.id)}
                  className={cn(
                    "relative flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition-colors",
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
                <a
                  href={`/demo_docs/${s.id}.zip`}
                  download
                  className="flex shrink-0 items-center gap-1.5 border-l border-line px-3 text-[13.5px] text-fg-muted hover:text-fg"
                  title="Скачать файлы набора (zip), чтобы загрузить их вручную в «Свои файлы»"
                >
                  <Download className="h-3.5 w-3.5" /> Скачать файлы набора
                </a>
                </div>
              );
            })}
          </div>
        </Panel>
        <Panel className="col-span-12 lg:col-span-4" icon={<Upload />} title="Свои файлы">
          <input ref={input} type="file" multiple accept=".docx,.pdf" className="hidden" onChange={(e) => {
              onFiles(e.target.files);
              e.target.value = "";
            }} />
          <Button variant="outline" size="sm" className="w-full" disabled={live !== true} onClick={() => input.current?.click()}>
            <Upload /> Загрузить 2–10 файлов docx / pdf
          </Button>
          <p className="mt-2 text-[14px] leading-relaxed text-fg-faint">
            {live === null
              ? "Проверяем, доступен ли сервер анализа…"
              : live
                ? "Сервер анализа доступен: файлы читаются на вашем сервере Shaffof в памяти и нигде не сохраняются, во внешние сервисы ничего не уходит."
                : "В режиме моков загрузка отключена: анализ файлов делает бэкенд. Демо-наборы показывают заранее извлечённые метаданные."}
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
          <Result key={set + source} r={active.data} source={source} />
        ) : null}
      </div>
    </PageShell>
  );
}

type Check = DocumentsCheck;
type FileRow = Check["files"][number];

const CLOSE_MIN = 60; // backend: files created within an hour of each other count as "close"
const norm = (v: string | undefined) => (v ?? "").trim().toLowerCase();
const ts = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : NaN);

/** "Kompaniya_3_taklif.docx" → "Компания 3" (demo files are named after the bidder). */
function company(name: string) {
  const m = name.match(/kompaniya[_ -]?(\d+)/i);
  return m ? `Компания ${m[1]}` : "—";
}

/** The largest group of files sharing a non-empty value of a field. */
function biggestGroup(files: FileRow[], field: "author" | "last_modified_by" | "app") {
  const by = new Map<string, FileRow[]>();
  files.forEach((f) => {
    const k = norm(f[field]);
    if (k) by.set(k, [...(by.get(k) ?? []), f]);
  });
  const best = [...by.values()].sort((x, y) => y.length - x.length)[0] ?? [];
  return { files: best, value: best[0]?.[field] ?? "" };
}

function spanMinutes(files: FileRow[]) {
  const t = files.map((f) => ts(f.created)).filter((x) => !Number.isNaN(x));
  return t.length > 1 ? Math.round((Math.max(...t) - Math.min(...t)) / 60000) : null;
}

function dayCount(files: FileRow[]) {
  return new Set(files.map((f) => (f.created ?? "").slice(0, 10)).filter(Boolean)).size;
}

const fileWord = (n: number) => plural(n, ["заявка", "заявки", "заявок"]);
const fileWordGen = (n: number) => plural(n, ["заявки", "заявок", "заявок"]);

/** One plain-language verdict line, built only from what the backend returned. */
function verdictLine(r: Check): string {
  const n = r.files.length;
  const au = biggestGroup(r.files, "author");
  const span = spanMinutes(au.files);
  const sims = r.matches.map((m) => m.text_similarity);
  const maxSim = sims.length ? Math.max(...sims) : 0;
  const typos = [...new Set(r.matches.flatMap((m) => m.shared_typos))];
  if (r.verdict === "strong") {
    let line = `Сильный сигнал: ${au.files.length} из ${n} ${fileWordGen(n)} созданы одним автором («${au.value}»)`;
    if (span != null) line += ` в течение ${fmtInterval(span)}`;
    if (typos.length) line += `, с общей опечаткой «${typos[0]}»`;
    return line;
  }
  if (r.verdict === "medium") {
    return `Средний сигнал: у ${au.files.length || "части"} из ${n} ${fileWordGen(n)} совпадают автор или время создания — нужна дополнительная проверка`;
  }
  const authors = new Set(r.files.map((f) => norm(f.author)).filter(Boolean)).size;
  const days = dayCount(r.files);
  if (r.verdict === "weak") {
    return `Слабый сигнал, не улика: тексты ${fileWordGen(n)} совпадают на ${fmtPct(maxSim, 0)}, но у них ${authors} ${plural(authors, ["автор", "разных автора", "разных авторов"])} и они созданы в ${days} ${plural(days, ["день", "разных дня", "разных дней"])} — похоже на типовую форму заказчика`;
  }
  const apps = new Set(r.files.map((f) => norm(f.app)).filter(Boolean)).size;
  const noAuthor = r.files.filter((f) => !norm(f.author)).length;
  const authorsText = `${authors} ${plural(authors, ["автор", "разных автора", "разных авторов"])}${noAuthor ? ` (ещё у ${noAuthor} автор не указан)` : ""}`;
  return `Совпадений нет: ${n} ${fileWord(n)}, ${authorsText}, ${apps} ${plural(apps, ["программа", "разные программы", "разных программ"])}, созданы в ${days} ${plural(days, ["день", "разных дня", "разных дней"])}`;
}

type Sig = { on: boolean; title: string; text: string };

/** Every check the backend makes, with a one-line explanation: found or not found. */
function signalsOf(r: Check): Sig[] {
  const n = r.files.length;
  const au = biggestGroup(r.files, "author");
  const ed = biggestGroup(r.files, "last_modified_by");
  const app = biggestGroup(r.files, "app");
  const closePairs = r.matches.filter((m) => m.minutes_apart != null && m.minutes_apart <= CLOSE_MIN);
  const closeFiles = new Set(closePairs.flatMap((m) => [m.a, m.b]));
  const closeSpan = spanMinutes(r.files.filter((f) => closeFiles.has(f.name)));
  const sims = r.matches.map((m) => m.text_similarity);
  const maxSim = sims.length ? Math.max(...sims) : 0;
  const minSim = sims.length ? Math.min(...sims) : 0;
  const typos = [...new Set(r.matches.flatMap((m) => m.shared_typos))];
  const typoFiles = new Set(r.matches.filter((m) => m.shared_typos.length).flatMap((m) => [m.a, m.b]));
  const minGap = r.matches.length ? Math.min(...r.matches.map((m) => m.minutes_apart ?? Infinity)) : Infinity;
  return [
    {
      on: au.files.length > 1,
      title: "Один автор",
      text:
        au.files.length > 1
          ? `Поле «Автор» у ${au.files.length} из ${n} файлов «разных» компаний одинаковое: «${au.value}». Так бывает, когда заявки готовит один человек на одном компьютере.`
          : "У всех файлов разные авторы (или поле пустое).",
    },
    {
      on: ed.files.length > 1,
      title: "Один последний редактор",
      text:
        ed.files.length > 1
          ? `«Изменил» у ${ed.files.length} файлов — один и тот же пользователь «${ed.value}».`
          : "Последние редакторы разные или не записаны (в PDF этого поля обычно нет).",
    },
    {
      on: closePairs.length > 0,
      title: "Созданы почти одновременно",
      text:
        closePairs.length > 0
          ? `${closeFiles.size} ${plural(closeFiles.size, ["файл создан", "файла созданы", "файлов созданы"])} в пределах ${fmtInterval(closeSpan ?? 0)} — независимые компании редко пишут заявки в одни и те же минуты.`
          : Number.isFinite(minGap)
            ? `Самые близкие по времени файлы созданы с разницей ${fmtInterval(minGap)} — это не «одновременно».`
            : "Время создания не записано.",
    },
    {
      on: app.files.length > 1,
      title: "Одна и та же программа",
      text:
        app.files.length > 1
          ? `${app.files.length} ${plural(app.files.length, ["файл сделан", "файла сделаны", "файлов сделаны"])} в одной сборке программы: «${app.value}». Само по себе это слабый признак (Word есть у всех), но усиливает остальные.`
          : "Все файлы сделаны в разных программах.",
    },
    {
      on: maxSim >= 0.8,
      title: "Похожий текст",
      text:
        maxSim >= 0.8
          ? `Тексты совпадают на ${fmtPct(minSim, 0) === fmtPct(maxSim, 0) ? fmtPct(maxSim, 0) : `${fmtPct(minSim, 0)}–${fmtPct(maxSim, 0)}`}. Важно: это ещё не улика — участники часто заполняют одну типовую форму заказчика. Сильным сигнал становится только вместе с общим автором и временем.`
          : `Тексты разные (сходство до ${fmtPct(maxSim, 0)}).`,
    },
    {
      on: typos.length > 0,
      title: "Одинаковые опечатки",
      text:
        typos.length > 0
          ? `Одна и та же ошибка ${typos.map((t) => `«${t}»`).join(", ")} повторяется в ${typoFiles.size} файлах — так случается, когда текст копируют из одного источника.`
          : "Общих опечаток не найдено.",
    },
  ];
}

function Result({ r, source }: { r: Check; source: "live" | "saved" }) {
  const reduce = useReducedMotion();
  const v = VERDICT[r.verdict] ?? { title: r.verdict, text: "" };
  const count = (field: "author" | "app" | "last_modified_by", value: string) =>
    value ? r.files.filter((f) => norm(f[field]) === norm(value)).length : 0;
  const isClose = (f: FileRow) =>
    r.files.some((g) => g.name !== f.name && Math.abs(ts(g.created) - ts(f.created)) <= CLOSE_MIN * 60000);
  const matches = [...r.matches].sort((a, b) => score(b) - score(a));
  const sigs = signalsOf(r);
  const strong = r.verdict === "strong";

  return (
    <div className="grid grid-cols-12 gap-4 lg:gap-6">
      <motion.section
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        className="panel relative col-span-12 overflow-hidden px-5 py-4"
      >
        <span className={cn("absolute inset-y-0 left-0 w-[3px]", v.hot ? "bg-amber" : r.verdict === "weak" ? "bg-risk-medium" : "bg-risk-low")} />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-fg-faint">
          <span>Итог проверки · {r.files.length} {plural(r.files.length, ["файл", "файла", "файлов"])}</span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 ring-1 ring-inset",
              source === "live" ? "text-risk-low ring-risk-low/30" : "text-fg-muted ring-line-strong",
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", source === "live" ? "bg-risk-low" : "bg-fg-faint")} />
            {source === "live" ? "живой анализ файлов на сервере" : "сервер недоступен: сохранённый результат"}
          </span>
        </div>
        <div className={cn("mt-1 text-[22px] font-semibold", v.hot ? "text-amber" : "text-fg")}>{v.title}</div>
        <p className={cn("mt-1 max-w-4xl text-[17px] font-medium leading-snug", strong ? "text-fg" : "text-fg")}>{verdictLine(r)}.</p>
        <p className="mt-1.5 max-w-3xl text-[15px] leading-relaxed text-fg-muted">{v.text}</p>
      </motion.section>

      <Panel className="col-span-12" icon={<ListChecks />} title="Что проверили" info="Каждая проверка с объяснением; найденные совпадения выделены." delay={0.03}>
        <ul className="grid gap-x-6 gap-y-3 md:grid-cols-2">
          {sigs.map((g) => (
            <li key={g.title} className="flex gap-2.5">
              <span
                className={cn(
                  "mt-[3px] inline-flex h-5 shrink-0 items-center rounded px-1.5 text-[12.5px] font-medium",
                  g.on ? "bg-amber/15 text-amber" : "bg-white/[0.06] text-fg-faint",
                )}
              >
                {g.on ? "найдено" : "нет"}
              </span>
              <span className="text-[14.5px] leading-snug">
                <span className={cn("font-medium", g.on ? "text-fg" : "text-fg-muted")}>{g.title}.</span>{" "}
                <span className="text-fg-muted">{g.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel
        className="col-span-12"
        icon={<FileText />} title="Метаданные файлов"
        info="Совпадающие значения выделены: один автор, редактор или программа у «разных» компаний; время создания в пределах часа от другого файла."
        csv={() => ({
          filename: "shaffof_documents_metadata",
          rows: r.files.map((f) => ({ file: f.name, company: company(f.name), author: f.author, last_modified_by: f.last_modified_by ?? "", app: f.app, created: f.created, modified: f.modified })),
        })}
        bodyClassName="px-4 pb-2 pt-1"
        delay={0.05}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-0">Файл</TableHead>
              <TableHead>Компания</TableHead>
              <TableHead>Автор</TableHead>
              <TableHead>Изменил</TableHead>
              <TableHead>Программа / версия</TableHead>
              <TableHead>Создан</TableHead>
              <TableHead className="pr-0">Изменён</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {r.files.map((f) => (
              <TableRow key={f.name}>
                <TableCell className="num whitespace-nowrap pl-0 text-[14px]">{f.name}</TableCell>
                <TableCell className="whitespace-nowrap text-fg-muted">{company(f.name)}</TableCell>
                <Meta value={f.author} repeated={count("author", f.author) > 1} />
                <Meta value={f.last_modified_by ?? ""} repeated={count("last_modified_by", f.last_modified_by ?? "") > 1} />
                <Meta value={f.app} repeated={count("app", f.app) > 1} />
                <Meta value={fmtDateTime(f.created)} repeated={!!f.created && isClose(f)} num />
                <TableCell className="num whitespace-nowrap pr-0 text-fg-muted">{fmtDateTime(f.modified)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>

      <Panel
        className="col-span-12"
        icon={<Copy />} title={`Пары файлов · ${matches.length} ${plural(matches.length, ["пара", "пары", "пар"])}`}
        info="Сначала самые подозрительные: один автор, создание с разницей до часа, общие опечатки, сходство текста."
        csv={() => ({
          filename: "shaffof_documents_pairs",
          rows: matches.map((m) => ({ a: m.a, b: m.b, same_author: m.same_author, minutes_apart: m.minutes_apart, text_similarity: m.text_similarity, shared_typos: m.shared_typos.join(", ") })),
        })}
        delay={0.1}
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {matches.map((m) => {
            const hot = m.strength ? m.strength === "strong" || m.strength === "medium" : m.same_author || m.shared_typos.length > 0;
            return (
              <article key={m.a + m.b} className="relative overflow-hidden rounded-lg border border-line bg-surface-2 py-3 pl-4 pr-3.5">
                <span className={cn("absolute inset-y-0 left-0 w-[3px]", hot ? "bg-amber" : m.text_similarity >= 0.8 ? "bg-risk-medium" : "bg-risk-low")} />
                <div className="num flex flex-wrap items-baseline gap-x-2 text-[14px]">
                  <span className="text-fg">{short(m.a)}</span>
                  <span className="text-fg-faint">↔</span>
                  <span className="text-fg">{short(m.b)}</span>
                </div>
                <dl className="mt-2.5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 text-[14px]">
                  <dt className="text-fg-faint">Один автор</dt>
                  <dd className={cn("text-right", m.same_author ? "font-medium text-amber" : "text-fg-faint")}>{m.same_author ? "да" : "нет"}</dd>
                  <dt className="text-fg-faint">Один редактор</dt>
                  <dd className={cn("text-right", m.same_editor ? "font-medium text-amber" : "text-fg-faint")}>{m.same_editor ? "да" : "нет"}</dd>
                  <dt className="text-fg-faint">Созданы с разницей</dt>
                  <dd className={cn("num text-right", m.minutes_apart != null && m.minutes_apart <= CLOSE_MIN ? "font-medium text-amber" : "text-fg-faint")}>
                    {m.minutes_apart != null ? fmtInterval(m.minutes_apart) : "—"}
                  </dd>
                  <dt className="text-fg-faint">Сходство текста</dt>
                  <dd className="num text-right text-fg">{fmtPct(m.text_similarity, 0)}</dd>
                </dl>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div className="h-full rounded-full bg-fg-faint" style={{ width: `${m.text_similarity * 100}%` }} />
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

function Meta({ value, repeated, num }: { value: string; repeated: boolean; num?: boolean }) {
  return (
    <TableCell className={cn("whitespace-nowrap", num && "num")}>
      {value && value !== "—" ? (
        repeated ? (
          <mark className="rounded-sm bg-amber/15 px-1 font-medium text-amber">{value}</mark>
        ) : (
          <span className="text-fg-muted">{value}</span>
        )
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
  return (m.same_author ? 2 : 0) + (m.minutes_apart != null && m.minutes_apart <= CLOSE_MIN ? 1 : 0) + m.shared_typos.length * 2 + m.text_similarity;
}
