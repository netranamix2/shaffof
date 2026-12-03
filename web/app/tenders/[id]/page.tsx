"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, Banknote, BarChartHorizontal, Check, ChevronDown, CircleHelp, Clock3, Coins, Download, FileSearch, FileText, Flag, Handshake, History as HistoryIcon, ListChecks, MessageSquarePlus, Network, Percent, Receipt, Scale, ScanSearch, UserCheck, Users, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { LayerBreakdown, LayerTag, severityOf, StatusChip } from "@/components/case-ui";
import { PageGuide, Term } from "@/components/help";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox } from "@/components/query-state";
import { CountUp } from "@/components/fx/count-up";
import { LAYER_ICON, LEVEL_BG, RiskChip } from "@/components/risk";
import { BidLadder } from "@/components/tender/bid-ladder";
import { DossierButton } from "@/components/tender/dossier-button";
import type { GLink, GNode } from "@/components/tender/force-group-canvas";
import { MiniGroup } from "@/components/tender/mini-group";
import { Overpay } from "@/components/tender/overpay";
import { SubmissionTimeline } from "@/components/tender/submission-timeline";
import { Button } from "@/components/ui/button";
import { EmptyState, Kpis, Money, Panel, Tabs, ViewSkeleton } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { caseNumber, CURRENT_USER, type LogEntry, useCase } from "@/lib/cases";
import { downloadCsv } from "@/lib/csv";
import { normFor, normRows, type NormRow } from "@/lib/evidence";
import { fmtDate, fmtDateTime, fmtInt, fmtMoney, fmtPct } from "@/lib/format";
import { groupNumber } from "@/lib/groups";
import type { I18nKey } from "@/lib/i18n";
import { evidenceRows, LAYERS, signalLabel } from "@/lib/labels";
import type { Signal, Tender, Verdict } from "@/lib/types";
import { whySentences } from "@/lib/why";
import { cn } from "@/lib/utils";

const ForceGroupCanvas = dynamic(() => import("@/components/tender/force-group-canvas"), {
  ssr: false,
  loading: () => <div className="h-[460px]" />,
});

/** Submissions closer than this to the previous one are highlighted. */
const FAST_SUBMISSION_MIN = 30;

type Tab = "overview" | "bids" | "links" | "documents" | "history";
const HASH: Record<string, Tab> = { protocol: "bids", bids: "bids", links: "links", documents: "documents", history: "history" };

export default function TenderPage() {
  const { id } = useParams<{ id: string }>();
  const { mask } = useSettings();
  const q = useQuery({ queryKey: ["tender", id, mask], queryFn: () => api.tender(id) });

  return (
    <PageShell>
      {q.isLoading ? <ViewSkeleton /> : q.error ? <ErrorBox error={q.error} /> : <Workspace d={q.data!} />}
    </PageShell>
  );
}

function Workspace({ d }: { d: Tender }) {
  const [tab, setTab] = useState<Tab>("overview");
  const { rec, updated_at, actions } = useCase(d);

  // #protocol (links from the dossier) and other hashes open the matching tab.
  useEffect(() => {
    const sync = () => {
      const h = window.location.hash.slice(1);
      if (HASH[h]) setTab(HASH[h]);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const go = (t: Tab) => {
    setTab(t);
    window.history.replaceState(null, "", t === "overview" ? window.location.pathname : `#${t === "bids" ? "protocol" : t}`);
  };

  const ofStart = d.contract_price / d.start_price;
  const norm = d.category_norms;

  return (
    <div className="space-y-6">
      <div className="-mt-2">
        <PageGuide />
      </div>
      <CaseHeader d={d} rec={rec} updatedAt={updated_at} actions={actions} />

      <Kpis
        items={[
          { icon: <Banknote />, label: "Стартовая цена", value: <Money text={fmtMoney(d.start_price)} /> },
          { icon: <Receipt />, label: "Итоговая цена", value: <Money text={fmtMoney(d.contract_price)} /> },
          {
            icon: <Percent />,
            label: "От стартовой",
            value: fmtPct(ofStart),
            note: `норма категории ${fmtPct(norm.median_winner_to_start)}`,
            hot: ofStart > norm.median_winner_to_start,
          },
          { icon: <Users />, label: "Участников", value: fmtInt(d.bids.length), note: `норма категории ${fmtInt(norm.median_bidders)}` },
          {
            icon: <Coins />,
            label: "Оценка переплаты",
            value: d.overpay ? <Money text={fmtMoney(d.overpay.uzs)} /> : "—",
            note: d.overpay ? `${fmtMoney(d.overpay.range[0], "")}–${fmtMoney(d.overpay.range[1])}` : "нет оценки",
          },
        ]}
      />

      <Tabs<Tab>
        value={tab}
        onChange={go}
        tabs={[
          { id: "overview", label: "Обзор", count: d.signals.length },
          { id: "bids", label: "Ставки", count: d.bids.length },
          { id: "links", label: "Связи" },
          { id: "documents", label: "Документы" },
          { id: "history", label: "История", count: rec?.log.length },
        ]}
      />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          {tab === "overview" && <Overview d={d} log={rec?.log ?? []} onTab={go} />}
          {tab === "bids" && <Bids d={d} />}
          {tab === "links" && <Links d={d} />}
          {tab === "documents" && <Documents d={d} />}
          {tab === "history" && <History log={rec?.log ?? []} onNote={(t) => actions?.note("Заметка", t)} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ───────────────────────── header + actions ───────────────────────── */

type CaseState = ReturnType<typeof useCase>;

function CaseHeader({
  d,
  rec,
  updatedAt,
  actions,
}: {
  d: Tender;
  rec: CaseState["rec"];
  updatedAt?: string;
  actions: CaseState["actions"];
}) {
  const winner = d.bids.find((b) => b.is_winner);
  const mine = rec?.status === "in_progress" && rec.assignee === CURRENT_USER;

  return (
    <section className="panel">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-4 border-b border-line px-4 py-5 sm:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="num text-[26px] font-semibold tracking-[-0.03em] text-fg">{caseNumber(d.tender_id, d.date)}</h1>
            {rec && <StatusChip status={rec.status} />}
            <RiskChip level={d.level} />
          </div>
          <div className="mt-1.5 text-[20px] font-semibold tracking-[-0.02em] text-fg">{d.category}</div>
          {d.description && (
            <p
              className="mt-1.5 line-clamp-2 max-w-3xl text-[15px] leading-relaxed text-fg-muted [overflow-wrap:anywhere]"
              title={d.description}
            >
              {d.description}
            </p>
          )}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => actions?.take()} disabled={!actions || mine}>
            <UserCheck /> {mine ? "В работе у вас" : "Взять в работу"}
          </Button>
          <span id="tour-dossier" className="inline-flex">
            <DossierButton tender={d} className="" onCreated={(id) => actions?.dossier(id)} />
          </span>
          <MarkMenu tenderId={d.tender_id} onMarked={(v, total) => actions?.mark(v, total)} />
          <Button variant="ghost" onClick={() => exportCase(d)}>
            <Download /> Экспорт
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-5 border-b border-line px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div id="tour-why" className="relative min-w-0 overflow-hidden rounded-2xl bg-[linear-gradient(135deg,rgba(59,91,253,0.06),rgba(109,91,255,0.03))] px-5 py-4 ring-1 ring-inset ring-amber/15">
          <span className="bg-accent-grad absolute inset-y-3 left-0 w-[3px] rounded-r-full" />
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.07em] text-amber">Почему это подозрительно</h2>
          <div className="prose-w mt-2 space-y-1.5 text-[17px] leading-relaxed text-fg">
            {whySentences(d).map((s) => (
              <p key={s}>{s}</p>
            ))}
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-4 border-t border-line pt-5 sm:gap-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <div>
            <div className="num text-[60px] font-semibold leading-none tracking-[-0.05em] text-fg">
              <CountUp value={d.risk} duration={1} />
            </div>
            <div className="mt-1.5 text-[14px] text-fg-faint">
              <Term k="risk">риск</Term> из 100
            </div>
            <div className="mt-2 h-[3px] w-[88px] overflow-hidden rounded-full bg-line">
              <div className={cn("h-full rounded-full", LEVEL_BG[d.level])} style={{ width: `${d.risk}%` }} />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-2 text-[13px] text-fg-faint">
              Вклад <Term k="layer">слоёв улик</Term>
            </div>
            <LayerBreakdown signals={d.signals} layers={d.layers} />
          </div>
        </div>
      </div>

      <div className="px-4 py-5 sm:px-6">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-[15.5px] sm:grid-cols-3 lg:grid-cols-5">
          <Meta label="Лот">
            <span className="num">№ {d.tender_id}</span> ·{" "}
            <a href={d.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 underline decoration-white/20 underline-offset-4 hover:decoration-white/60">
              {d.portal} <ArrowUpRight className="h-3 w-3" />
            </a>
          </Meta>
          <Meta label="Дата торгов">
            <span className="num">{fmtDate(d.date)}</span>
          </Meta>
          <Meta label="Регион · способ">
            {d.region} · {d.method}, {d.financing}
          </Meta>
          <Meta label="Заказчик">{d.customer.name}</Meta>
          <Meta label="Победитель">
            {winner ? (
              <Link href={`/companies/${encodeURIComponent(winner.company.key)}`} className="underline decoration-white/20 underline-offset-4 hover:decoration-white/60">
                {winner.company.name}
              </Link>
            ) : (
              "—"
            )}
          </Meta>
          <Meta label="Исполнитель">{rec?.assignee ?? <span className="text-fg-faint">не назначен</span>}</Meta>
          <Meta label="Создано">
            <span className="num">{rec ? fmtDateTime(rec.created_at) : "—"}</span>
          </Meta>
          <Meta label="Обновлено">
            <span className="num">{updatedAt ? fmtDateTime(updatedAt) : "—"}</span>
          </Meta>
          <Meta label="Группа">
            {d.group ? (
              <Link href={`/groups/${d.group.id}`} className="text-amber underline decoration-amber/30 underline-offset-4 hover:decoration-amber">
                Группа {groupNumber(d.group.id)}
              </Link>
            ) : (
              <span className="text-fg-faint">не выявлена</span>
            )}
          </Meta>
        </dl>
      </div>
    </section>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13.5px] text-fg-faint">{label}</dt>
      <dd className="mt-1 text-fg [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

const MARKS: { v: Verdict; label: string; Icon: typeof Check }[] = [
  { v: "confirmed", label: "Подтверждён", Icon: Check },
  { v: "false_alarm", label: "Ложная тревога", Icon: X },
  { v: "needs_more", label: "Нужно больше данных", Icon: CircleHelp },
];

/** "Отметить" → verdict; sent to the API (feedback for retraining), then the case status changes. */
function MarkMenu({ tenderId, onMarked }: { tenderId: string; onMarked: (v: Verdict, total: number) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const feedback = useMutation({
    mutationFn: (v: Verdict) => api.feedback(tenderId, v),
    onSuccess: (res, v) => onMarked(v, res.feedback_total),
  });
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <Button variant="outline" onClick={() => setOpen((o) => !o)} disabled={feedback.isPending} aria-expanded={open}>
        <Flag /> Отметить <ChevronDown className="!h-3 !w-3" />
      </Button>
      {open && (
        <div className="glass !absolute right-0 top-full z-50 mt-1.5 w-56 !rounded-lg p-1">
          {MARKS.map(({ v, label, Icon }) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                feedback.mutate(v);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[14.5px] text-fg-muted hover:bg-white/[0.06] hover:text-fg"
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
          <div className="border-t border-line px-2.5 pb-1 pt-2 text-[13px] leading-snug text-fg-faint">
            Отметка сохраняется как отзыв для дообучения модели
          </div>
        </div>
      )}
      {feedback.error && <ErrorBox error={feedback.error} className="absolute right-0 top-full z-50 mt-1.5 w-72 bg-surface" />}
    </div>
  );
}

function exportCase(d: Tender) {
  downloadCsv(`shaffof_${caseNumber(d.tender_id, d.date)}`, [
    ...d.signals.map((s) => ({
      section: "signal",
      layer: s.layer,
      code: s.code,
      points: s.points,
      text: s.reason,
      company: "",
      price: "",
      price_no_vat: "",
      submitted_at: "",
    })),
    ...d.bids.map((b) => ({
      section: "bid",
      layer: "",
      code: b.is_winner ? "winner" : b.is_reserve ? "reserve" : "",
      points: "",
      text: "",
      company: b.company.name,
      price: b.price,
      price_no_vat: b.price_no_vat,
      submitted_at: b.submitted_at ?? "",
    })),
  ]);
}

/* ───────────────────────── tab: overview ───────────────────────── */

function Overview({ d, log, onTab }: { d: Tender; log: LogEntry[]; onTab: (t: Tab) => void }) {
  const norms = useMemo(() => normRows(d), [d]);
  const signals = [...d.signals].sort((a, b) => b.points - a.points);
  const names = useMemo(() => new Map(d.bids.map((b) => [b.company.key, b.company.name])), [d.bids]);
  const winner = d.bids.find((b) => b.is_winner);

  return (
    <div className="grid grid-cols-12 gap-4 lg:gap-6">
      <div className="col-span-12 space-y-3 lg:col-span-8 lg:space-y-4">
        <Panel
          id="tour-evidence"
          icon={<ScanSearch />} title="Улики"
          info="Каждый сигнал сравнивается с нормой своей категории. Цвет полосы — вклад в риск: красный ≥ 25 баллов, жёлтый ≥ 15, серый — меньше."
          csv={() => ({
            filename: `shaffof_${d.tender_id}_signals`,
            rows: signals.map((s) => ({ layer: s.layer, code: s.code, points: s.points, reason: s.reason, refs: s.refs.map((r) => r.label ?? r.id).join(" | ") })),
          })}
        >
          {signals.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {signals.map((s, i) => (
                <EvidenceCard key={`${s.code}-${i}`} s={s} norm={norms.find((r) => r.key === normFor(s.code))} d={d} onTab={onTab} />
              ))}
            </div>
          ) : (
            <EmptyState title="Сигналов нет">По этому лоту ни один детектор не сработал.</EmptyState>
          )}
        </Panel>
        <Panel icon={<Scale />} title={<Term k="norm">Норма категории</Term>} info="Медианы по сделкам той же категории за период данных.">
          <NormsTable rows={norms} />
        </Panel>
      </div>
      <div className="col-span-12 space-y-3 lg:col-span-4 lg:space-y-4">
        <Panel icon={<Coins />} title={<Term k="overpay">Переплата</Term>} info={d.overpay?.explanation ?? "Оценка строится по конкурентным лотам той же категории."}>
          {d.overpay ? <Overpay overpay={d.overpay} /> : <EmptyState title="Нет оценки" className="py-4" />}
        </Panel>
        <Panel icon={<Network />} title="Группа победителя">
          {d.group ? (
            <MiniGroup group={d.group} winnerKey={winner?.company.key} names={names} />
          ) : (
            <EmptyState title="Не входит в группу" className="py-4">
              Победитель не входит ни в одну выявленную группу совместных торгов.
            </EmptyState>
          )}
        </Panel>
        <Panel
          icon={<HistoryIcon />} title="Журнал действий"
          actions={
            <button type="button" onClick={() => onTab("history")} className="px-1.5 text-[13.5px] text-fg-faint hover:text-fg">
              Весь журнал
            </button>
          }
        >
          <LogList log={log.slice(-5)} compact />
        </Panel>
      </div>
    </div>
  );
}

function EvidenceCard({ s, norm, d, onTab }: { s: Signal; norm?: NormRow; d: Tender; onTab: (t: Tab) => void }) {
  const { t, lang } = useSettings();
  const layer = LAYERS.find((l) => l.id === s.layer);
  const Icon = LAYER_ICON[s.layer];
  const sev = severityOf(s.points);
  const entries = evidenceRows(s.evidence);
  return (
    <article className="relative flex flex-col overflow-hidden rounded-xl border border-line bg-paper py-5 pl-6 pr-5 transition-colors hover:border-line-strong">
      <span className={cn("absolute inset-y-0 left-0 w-1", LEVEL_BG[sev])} title={`вклад в риск: ${s.points}`} />
      <div className="flex items-center gap-2.5 text-[13.5px] text-fg-muted">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-fg-muted">
          <Icon className="h-4 w-4 stroke-[1.75]" />
        </span>
        {t(`layer.${s.layer}` as I18nKey)}
        {layer && <LayerTag letter={layer.letter} />}
        <span className="num ml-auto rounded-md bg-white/[0.07] px-2 py-0.5 text-[14px] font-medium text-fg">+{s.points}</span>
      </div>
      <h3 className="mt-3 text-[17.5px] font-semibold tracking-[-0.01em] text-fg">{signalLabel(s.code, lang)}</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-fg-muted">{s.reason}</p>
      {(entries.length > 0 || norm) && (
        <dl className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 border-t border-line pt-3.5 text-[14.5px]">
          {entries.map((r) => (
            <div key={r.key} className="contents">
              <dt className="truncate text-fg-faint" title={r.label}>{r.label}</dt>
              <dd className="num text-right text-fg">{r.value}</dd>
            </div>
          ))}
          {norm && (
            <div className="contents">
              <dt className="truncate text-fg-faint">Норма · {norm.label.toLowerCase()}</dt>
              <dd className="num text-right text-fg-muted">
                <span className="text-fg">{norm.here}</span> / {norm.norm}
              </dd>
            </div>
          )}
        </dl>
      )}
      {s.refs.length > 0 && (
        <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4">
          {s.refs.map((r) => (
            <RefLink key={`${r.type}-${r.id}`} r={r} d={d} onTab={onTab} />
          ))}
        </div>
      )}
    </article>
  );
}

function RefLink({ r, d, onTab }: { r: Signal["refs"][number]; d: Tender; onTab: (t: Tab) => void }) {
  const label = r.label ?? `${r.type === "protocol" ? "Протокол" : "Лот"} ${r.id}`;
  const cls = "inline-flex items-center gap-1 text-[13.5px] text-fg-muted underline decoration-white/20 underline-offset-4 transition-colors hover:text-fg hover:decoration-white/60";
  if ((r.type === "protocol" || r.type === "lot") && r.id === d.tender_id) {
    return (
      <button type="button" onClick={() => onTab("bids")} className={cls}>
        ↳ {label}
      </button>
    );
  }
  const href =
    r.type === "group" ? `/groups/${r.id}` : r.type === "company" ? `/companies/${encodeURIComponent(r.id)}` : `/tenders/${r.id}`;
  return (
    <Link href={href} className={cls}>
      ↳ {label}
    </Link>
  );
}

function NormsTable({ rows }: { rows: NormRow[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-0">Показатель</TableHead>
          <TableHead className="text-right">Этот лот</TableHead>
          <TableHead className="pr-0 text-right">Обычно в категории</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.key}>
            <TableCell className="pl-0 text-fg-muted">{r.label}</TableCell>
            <TableCell className={cn("num text-right", r.off ? "font-semibold text-risk-high" : "text-fg")}>{r.here}</TableCell>
            <TableCell className="num pr-0 text-right text-fg-muted">{r.norm}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/* ───────────────────────── tab: bids ───────────────────────── */

function Bids({ d }: { d: Tender }) {
  if (!d.bids.length) {
    return (
      <Panel icon={<FileText />} title="Протокол">
        <EmptyState icon={<FileSearch />} title="Протокол со ставками не разобран">
          Улики по ставкам (слой A) для этого лота недоступны.
        </EmptyState>
      </Panel>
    );
  }
  const sorted = [...d.bids].sort((a, b) => a.price - b.price);
  return (
    <div className="grid grid-cols-12 gap-4 lg:gap-6" id="protocol">
      <Panel
        className="col-span-12 lg:col-span-7"
        icon={<BarChartHorizontal />} title="Лестница ставок"
        info="Ставки на шкале от минимальной до стартовой цены. Скобка — разрыв до соседней ставки; выделенная — меньше 2%."
        expandable
      >
        <BidLadder bids={d.bids} startPrice={d.start_price} />
      </Panel>
      <Panel
        className="col-span-12 lg:col-span-5"
        icon={<Clock3 />} title="Подача заявок"
        info={`Порядок подачи, шаги не в масштабе. Интервалы ≤ ${FAST_SUBMISSION_MIN} мин подсвечены.`}
      >
        <SubmissionTimeline bids={d.bids} fastMinutes={FAST_SUBMISSION_MIN} />
      </Panel>
      <Panel
        className="col-span-12"
        icon={<FileText />} title={`Протокол лота ${d.tender_id}`}
        info="Цены сравниваются без НДС: часть протоколов оценивает ставки без НДС."
        csv={() => ({
          filename: `shaffof_${d.tender_id}_bids`,
          rows: sorted.map((b) => ({
            company: b.company.name,
            price: b.price,
            price_no_vat: b.price_no_vat,
            of_start: (b.price / d.start_price).toFixed(4),
            score: b.score ?? "",
            submitted_at: b.submitted_at ?? "",
            winner: b.is_winner,
            reserve: b.is_reserve,
          })),
        })}
        bodyClassName="px-4 pb-2 pt-1"
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-0">Участник</TableHead>
              <TableHead className="text-right">Цена с НДС</TableHead>
              <TableHead className="text-right">Без НДС</TableHead>
              <TableHead className="text-right">От стартовой</TableHead>
              <TableHead className="text-right">Балл</TableHead>
              <TableHead className="pr-0 text-right">Подача</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((b) => (
              <TableRow key={b.company.key}>
                <TableCell className="whitespace-nowrap pl-0">
                  <Link href={`/companies/${encodeURIComponent(b.company.key)}`} className="underline decoration-transparent underline-offset-4 hover:decoration-white/40">
                    {b.company.name}
                  </Link>
                  {b.is_winner && <span className="ml-2 rounded bg-white/[0.08] px-1.5 py-px text-[13px] text-fg">победитель</span>}
                  {b.is_reserve && <span className="ml-2 rounded px-1.5 py-px text-[13px] text-fg-faint ring-1 ring-inset ring-line-strong">резерв</span>}
                </TableCell>
                <TableCell className="num text-right">{fmtInt(b.price)}</TableCell>
                <TableCell className="num text-right text-fg-muted">{fmtInt(b.price_no_vat)}</TableCell>
                <TableCell className="num text-right">{fmtPct(b.price / d.start_price, 2)}</TableCell>
                <TableCell className="num text-right text-fg-muted">{b.score ?? "—"}</TableCell>
                <TableCell className="num whitespace-nowrap pr-0 text-right text-fg-muted">{fmtDateTime(b.submitted_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </div>
  );
}

/* ───────────────────────── tab: links ───────────────────────── */

function Links({ d }: { d: Tender }) {
  const { mask } = useSettings();
  const router = useRouter();
  const g = useQuery({ queryKey: ["group", d.group?.id, mask], queryFn: () => api.group(d.group!.id), enabled: !!d.group });
  const winner = d.bids.find((b) => b.is_winner);

  const { nodes, links } = useMemo(() => {
    if (!g.data) return { nodes: [] as GNode[], links: [] as GLink[] };
    const losers = new Set(g.data.perennial_losers);
    return {
      nodes: g.data.members.map((m) => ({ id: m.key, name: m.name, wins: m.wins, loser: losers.has(m.key), isWinner: m.key === winner?.company.key })),
      links: g.data.edges.map((e) => ({ source: e.source, target: e.target, shared: e.shared_tenders })),
    };
  }, [g.data, winner]);

  return (
    <div className="grid grid-cols-12 gap-4 lg:gap-6">
      <Panel
        className="col-span-12 lg:col-span-8"
        icon={<Network />} title={d.group ? `Граф: группа ${groupNumber(d.group.id)}` : "Граф связей"}
        info="Компании — узлы, совместные торги — связи (толще — чаще). Залит победитель этого лота; полые — остальные. Наведите, чтобы увидеть связи компании; клик открывает профиль."
        expandable
        bodyClassName="p-0"
      >
        {!d.group ? (
          <EmptyState title="Группа не выявлена">Победитель не входит в выявленную группу совместных торгов.</EmptyState>
        ) : g.data ? (
          <ForceGroupCanvas nodes={nodes} links={links} height={460} sizeByWins onNodeClick={(k) => router.push(`/companies/${encodeURIComponent(k)}`)} />
        ) : (
          <div className="h-[460px] animate-pulse bg-white/[0.02]" />
        )}
      </Panel>
      <div className="col-span-12 space-y-3 lg:col-span-4 lg:space-y-4">
        {d.group && (
          <Panel icon={<Users />} title="Группа">
            <dl className="grid grid-cols-3 gap-3">
              <Stat label="компаний" value={fmtInt(d.group.size)} />
              <Stat label={<Term k="rotation">ротация побед</Term>} value={fmtPct(d.group.rotation, 0)} />
              <Stat label="побед внутри" value={fmtPct(d.group.wins_inside, 0)} />
            </dl>
            <Link href={`/groups/${d.group.id}`} className="mt-4 flex items-center justify-between rounded-md border border-line px-3 py-2 text-[14.5px] text-fg-muted transition-colors hover:border-line-strong hover:text-fg">
              <span>
                Открыть группу {groupNumber(d.group.id)}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Panel>
        )}
        <Panel icon={<Handshake />} title="История пары «заказчик — поставщик»" info="Все лоты этого заказчика, выигранные этим победителем.">
          {d.pair_history ? (
            <dl className="grid grid-cols-3 gap-3">
              <Stat label="лотов вместе" value={fmtInt(d.pair_history.lots)} />
              <Stat label="в среднем от стартовой" value={fmtPct(d.pair_history.avg_winner_to_start)} />
              <Stat label="сум на сумму" value={fmtMoney(d.pair_history.total_uzs, "")} />
            </dl>
          ) : (
            <EmptyState title="Нет истории пары" className="py-4" />
          )}
        </Panel>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: React.ReactNode; value: string }) {
  return (
    <div className="min-w-0">
      <dd className="num whitespace-nowrap text-[17px] text-fg">{value}</dd>
      <dt className="text-[13.5px] leading-snug text-fg-faint">{label}</dt>
    </div>
  );
}

/* ───────────────────────── tab: documents ───────────────────────── */

function Documents({ d }: { d: Tender }) {
  const fired = d.layers.includes("documents");
  return (
    <div className="grid grid-cols-12 gap-4 lg:gap-6">
      <Panel className="col-span-12 lg:col-span-8" icon={<FileSearch />} title="Документы · метаданные файлов заявок">
        <EmptyState icon={<FileSearch />} title={fired ? "Документы проверены" : "Документы заявок по этому лоту не проверялись"}>
          Портал не публикует файлы заявок. Следователь может получить их у оператора и проверить автора, программу, время создания и общие
          опечатки.
        </EmptyState>
        <div className="flex justify-center pb-4">
          <Button asChild size="sm" variant="outline">
            <Link href="/documents?set=set_collusion">
              Открыть проверку документов (демо) <ArrowRight />
            </Link>
          </Button>
        </div>
      </Panel>
      <Panel className="col-span-12 lg:col-span-4" icon={<ListChecks />} title="Что проверяется">
        <ul className="space-y-2 text-[14.5px] text-fg-muted">
          {["один автор у «разных» компаний", "создание с разницей в минуты", "одна программа и версия", "сходство текста", "общие опечатки"].map((x) => (
            <li key={x} className="flex items-start gap-2">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-fg-faint" />
              {x}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

/* ───────────────────────── tab: history ───────────────────────── */

function History({ log, onNote }: { log: LogEntry[]; onNote: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <div className="grid grid-cols-12 gap-4 lg:gap-6">
      <Panel
        className="col-span-12 lg:col-span-8"
        icon={<HistoryIcon />} title="Журнал действий"
        info="Кто, что и когда сделал по делу. Записи добавляются автоматически при смене статуса, формировании досье и отметках."
        csv={() => ({ filename: "shaffof_case_log", rows: log.map((e) => ({ at: e.at, actor: e.actor, action: e.action, detail: e.detail ?? "" })) })}
      >
        <LogList log={[...log].reverse()} />
      </Panel>
      <Panel className="col-span-12 lg:col-span-4" icon={<MessageSquarePlus />} title="Добавить заметку">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            onNote(text.trim());
            setText("");
          }}
          className="space-y-2"
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="Например: запросить у оператора журнал подачи заявок"
            className="w-full resize-none rounded-md border border-line-strong bg-white/[0.03] px-3 py-2 text-[14.5px] text-fg placeholder:text-fg-faint focus:border-white/30 focus:outline-none"
          />
          <Button type="submit" size="sm" variant="outline" disabled={!text.trim()}>
            <MessageSquarePlus /> Добавить в журнал
          </Button>
        </form>
      </Panel>
    </div>
  );
}

function LogList({ log, compact }: { log: LogEntry[]; compact?: boolean }) {
  if (!log.length) return <EmptyState title="Записей нет" className="py-4" />;
  return (
    <ol className="relative">
      <AnimatePresence initial={false}>
        {log.map((e, i) => (
          <motion.li
            key={`${e.at}-${e.action}-${i}`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn("relative grid grid-cols-[14px_minmax(0,1fr)] gap-3", compact ? "pb-3 last:pb-0" : "pb-4 last:pb-0")}
          >
            {i < log.length - 1 && <span className="absolute bottom-0 left-[4px] top-3 w-px bg-line-strong" />}
            <span className={cn("mt-[5px] h-[9px] w-[9px] rounded-full ring-2 ring-surface", e.actor === "Система" ? "bg-fg-faint" : "bg-amber")} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 text-[14.5px]">
                <span className="font-medium text-fg">{e.action}</span>
                <span className="text-fg-faint">{e.actor}</span>
                <span className="num ml-auto text-[13.5px] text-fg-faint">{fmtDateTime(e.at)}</span>
              </div>
              {e.detail && <div className={cn("text-[14px] leading-snug text-fg-muted", compact && "line-clamp-2")}>{e.detail}</div>}
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}
