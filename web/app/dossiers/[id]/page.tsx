"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, Printer, TriangleAlert } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Fragment, useState } from "react";
import { LogoMark } from "@/components/logo";
import { useSettings } from "@/components/providers";
import { ErrorBox, Loading } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import type { Dossier, Ref } from "@/lib/types";
import { cn } from "@/lib/utils";

type Lang = "ru" | "uz";

const T = {
  ru: {
    kind: "Служебная записка",
    about: "о признаках сговора участников торгов",
    lot: "Лот",
    created: "Подготовлено",
    checked: "Проверка фактов пройдена",
    notChecked: "Проверка фактов не пройдена",
    replaced: "заменено абзацев",
    template: "текст по шаблону, без языковой модели",
    llm: "формулировки — локальная модель, факты сверены",
    llmUnavailable: "локальная модель недоступна — текст по шаблону",
    rewritten: "переписано абзацев",
    rejected: "отклонено валидатором",
    llmSection: "формулировка модели",
    sources: "Источники",
    print: "Печать / PDF",
    back: "К лоту",
    assembling: "Собираем записку",
  },
  uz: {
    kind: "Xizmat xati",
    about: "savdo ishtirokchilari til biriktirishi belgilari haqida",
    lot: "Lot",
    created: "Tayyorlangan",
    checked: "Faktlar tekshiruvidan o'tdi",
    notChecked: "Faktlar tekshiruvidan o'tmadi",
    replaced: "almashtirilgan xatboshilar",
    template: "matn shablon asosida, til modelisiz",
    llm: "ifodalar — mahalliy model, faktlar tekshirilgan",
    llmUnavailable: "mahalliy model mavjud emas — matn shablon asosida",
    rewritten: "qayta yozilgan xatboshilar",
    rejected: "validator rad etgan",
    llmSection: "model ifodasi",
    sources: "Manbalar",
    print: "Chop etish / PDF",
    back: "Lotga",
    assembling: "Xat yig'ilmoqda",
  },
} as const;

export default function DossierPage() {
  const { id } = useParams<{ id: string }>();
  const { mask } = useSettings();
  const base = useQuery({ queryKey: ["dossier", id, mask], queryFn: () => api.dossier(id) });
  const [lang, setLang] = useState<Lang | null>(null);
  const current = lang ?? base.data?.lang ?? "ru";
  // The other language is generated on demand (POST /tenders/{id}/dossier?lang=…).
  const other = useQuery({
    queryKey: ["dossier-lang", base.data?.tender_id, current, mask],
    queryFn: () => api.createDossier(base.data!.tender_id, current),
    enabled: !!base.data && current !== base.data.lang,
  });
  const d = base.data && current === base.data.lang ? base.data : other.data;
  const t = T[current];

  return (
    <div data-print-shell className="mx-auto w-full max-w-[1320px] px-4 pb-24 pt-36 sm:px-6 sm:pt-28 lg:px-8">
      {/* toolbar */}
      <div className="no-print mx-auto mb-8 flex max-w-[860px] flex-wrap items-center justify-between gap-3">
        {base.data ? (
          <Link
            href={`/tenders/${base.data.tender_id}`}
            className="group inline-flex items-center gap-2 text-[14px] text-fg-muted transition-colors hover:text-fg"
          >
            <ArrowLeft className="h-4 w-4 stroke-[1.5] transition-transform group-hover:-translate-x-0.5" />
            {t.back} <span className="num">{base.data.tender_id}</span>
          </Link>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-hairline-strong p-0.5 text-[13px]">
            {(["ru", "uz"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={cn(
                  "rounded-md px-3 py-1 transition-colors",
                  current === l ? "bg-white/[0.1] text-fg" : "text-fg-muted hover:text-fg",
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => window.print()} disabled={!d}>
            <Printer /> {t.print}
          </Button>
        </div>
      </div>

      {base.isLoading || (!d && other.isLoading) ? (
        <div className="mx-auto max-w-[860px]">
          <div className="mb-2 text-[14px] text-fg-faint">{t.assembling}…</div>
          <Loading rows={5} />
        </div>
      ) : base.error || other.error ? (
        <div className="mx-auto max-w-[860px]">
          <ErrorBox error={base.error ?? other.error} />
        </div>
      ) : d ? (
        <Paper key={`${d.id}-${d.lang}`} d={d} lang={current} />
      ) : null}
    </div>
  );
}

/** Numbered footnotes in reading order: each fact gets one number. */
function numberFacts(d: Dossier) {
  let n = 0;
  return d.sections.map((s) => s.facts.map((f) => ({ ...f, n: ++n })));
}

function refHref(r: Ref) {
  if (r.type === "protocol") return `/tenders/${r.id}#protocol`;
  if (r.type === "lot" || r.type === "tender") return `/tenders/${r.id}`;
  if (r.type === "group") return `/groups/${r.id}`;
  if (r.type === "company") return `/companies/${encodeURIComponent(r.id)}`;
  return null;
}

function Paper({ d, lang }: { d: Dossier; lang: Lang }) {
  const reduce = useReducedMotion();
  const t = T[lang];
  const facts = numberFacts(d);
  const all = facts.flat();
  // Assembly: header, then each section, then the sources, one after another.
  const step = (i: number) => ({
    initial: reduce ? false : ({ opacity: 0, y: 10 } as const),
    animate: { opacity: 1, y: 0, transitionEnd: { transform: "none" } },
    transition: { delay: reduce ? 0 : 0.15 + i * 0.22, duration: 0.5, ease: [0.16, 1, 0.3, 1] as const },
  });

  return (
    <article
      data-paper
      className="mx-auto max-w-[860px] rounded-lg border border-line bg-paper px-5 py-8 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_16px_40px_rgba(15,23,42,0.08)] sm:px-14 sm:py-14"
    >
      <motion.header {...step(0)} className="border-b border-hairline-strong pb-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[13px] text-fg-faint">
          <span className="flex items-center gap-2.5">
            <LogoMark className="h-5 w-5 text-fg-muted" animate={false} />
            <span className="font-medium text-fg-muted">Shaffof</span>
            <span className="num">· № {d.id}</span>
          </span>
          <span className="num">
            {t.created}: {fmtDateTime(d.created_at)}
          </span>
        </div>
        <h1 className="doc-serif mt-5 text-[40px] sm:text-[52px]">{t.kind}</h1>
        <p className="mt-1 text-[17px] text-fg-muted">
          {t.about} · {t.lot}{" "}
          <Link href={`/tenders/${d.tender_id}`} className="num underline decoration-white/25 underline-offset-4">
            {d.tender_id}
          </Link>
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
          <span
            className={cn(
              "inline-flex items-start gap-1.5 rounded-md border px-2.5 py-1 sm:items-center",
              d.validation.passed ? "border-white/20 text-fg" : "border-amber/60 text-amber",
            )}
          >
            {d.validation.passed ? <Check className="h-3.5 w-3.5" /> : <TriangleAlert className="h-3.5 w-3.5" />}
            <span>
              {d.validation.passed ? t.checked : t.notChecked} · {t.replaced}:{" "}
              <span className="num">{d.validation.replaced_paragraphs}</span>
            </span>
          </span>
          <span className="text-fg-faint">
            {d.llm_used ? (
              <>
                {t.llm}
                {d.llm?.model && <span className="num"> · {d.llm.model}</span>}
                {d.llm && (
                  <span className="num">
                    {" "}
                    · {t.rewritten}: {d.llm.paragraphs_rewritten}, {t.rejected}: {d.llm.paragraphs_rejected_by_validator}
                  </span>
                )}
              </>
            ) : d.llm?.requested && !d.llm.available ? (
              t.llmUnavailable
            ) : (
              t.template
            )}
          </span>
        </div>
      </motion.header>

      {d.sections.map((s, i) => (
        <motion.section key={s.title + i} {...step(i + 1)} className="border-b border-hairline py-7 last:border-b-0">
          <h2 className="doc-serif text-[26px] sm:text-[30px]">
            <span className="num mr-3 align-[0.15em] text-[15px] text-fg-faint">{i + 1}.</span>
            {s.title}
            {s.source === "llm" && (
              <span className="ml-3 align-middle font-sans text-[12px] font-normal text-fg-faint">· {t.llmSection}</span>
            )}
          </h2>
          <p className="mt-3 text-[16px] leading-[1.7] text-fg sm:text-[17px]">
            <Annotated text={s.text} facts={facts[i]} />
          </p>
        </motion.section>
      ))}

      {all.length > 0 && (
        <motion.footer {...step(d.sections.length + 1)} className="pt-6">
          <div className="text-[14px] text-fg-faint">{t.sources}</div>
          <ol className="mt-3 space-y-2 text-[14px]">
            {all.map((f) => {
              const href = refHref(f.ref);
              const label = f.ref.label ?? `${f.ref.type} ${f.ref.id}`;
              return (
                <li key={f.n} id={`fn-${f.n}`} className="grid scroll-mt-28 grid-cols-[28px_1fr] gap-2 target:text-fg">
                  <span className="num text-fg-faint">{f.n}</span>
                  <span className="text-fg-muted">
                    {f.text} —{" "}
                    {href ? (
                      <Link href={href} className="text-fg underline decoration-white/25 underline-offset-4 hover:decoration-white">
                        {label}
                      </Link>
                    ) : (
                      label
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        </motion.footer>
      )}
    </article>
  );
}

/** Section text with a superscript footnote after each fact; facts not found verbatim follow the text. */
function Annotated({ text, facts }: { text: string; facts: (Dossier["sections"][number]["facts"][number] & { n: number })[] }) {
  const placed: { at: number; end: number; n: number }[] = [];
  const loose: number[] = [];
  for (const f of facts) {
    const at = text.indexOf(f.text);
    if (at >= 0) placed.push({ at, end: at + f.text.length, n: f.n });
    else loose.push(f.n);
  }
  placed.sort((a, b) => a.end - b.end);
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  placed.forEach((p) => {
    parts.push(<Fragment key={`t${p.n}`}>{text.slice(cursor, p.end)}</Fragment>);
    parts.push(<Sup key={`s${p.n}`} n={p.n} />);
    cursor = p.end;
  });
  parts.push(<Fragment key="rest">{text.slice(cursor)}</Fragment>);
  loose.forEach((n) => parts.push(<Sup key={`l${n}`} n={n} />));
  return <>{parts}</>;
}

function Sup({ n }: { n: number }) {
  return (
    <sup className="num ml-0.5 text-[13px]">
      <a href={`#fn-${n}`} className="text-amber/90 no-underline hover:text-amber">
        {n}
      </a>
    </sup>
  );
}
