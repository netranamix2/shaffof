"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, Coins, Eye, Inbox, Keyboard, Percent, ShieldAlert, UserCheck } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { LayerBreakdown, LayerIcons, RiskCell, severityOf, StatusChip } from "@/components/case-ui";
import { CountUp } from "@/components/fx/count-up";
import { PageShell } from "@/components/page-shell";
import { periodRange, useSettings } from "@/components/providers";
import { ErrorBox } from "@/components/query-state";
import { LAYER_ICON, LEVEL_BG, LEVEL_TEXT } from "@/components/risk";
import { BidLadder } from "@/components/tender/bid-ladder";
import { DossierButton } from "@/components/tender/dossier-button";
import { Button } from "@/components/ui/button";
import { ChipSelect } from "@/components/ui/chip-select";
import { EmptyState, Kpis, Panel, Skeleton, Sparkline, ViewHeader } from "@/components/ui/panel";
import { api } from "@/lib/api";
import { caseNumber, STATUS_LABEL, useCase, useCases, type CaseStatus } from "@/lib/cases";
import { fmtDate, fmtDateTime, fmtInt, fmtMoney, fmtPct, plural } from "@/lib/format";
import { signalLabel } from "@/lib/labels";
import { isNewAlert } from "@/lib/pipeline";
import type { AlertItem, Level } from "@/lib/types";
import { cn } from "@/lib/utils";

type View = "all" | "high" | "new" | "in_progress";
type Sort = "risk" | "date" | "overpay" | "ofStart";

const VIEWS: { id: View; label: string }[] = [
  { id: "all", label: "Все дела" },
  { id: "high", label: "Высокий риск" },
  { id: "new", label: "Новые" },
  { id: "in_progress", label: "В работе" },
];
const SORTS: { value: Sort; label: string }[] = [
  { value: "risk", label: "по риску" },
  { value: "date", label: "по дате" },
  { value: "overpay", label: "по переплате" },
  { value: "ofStart", label: "по % от стартовой" },
];
const LEVELS: { value: Level; label: string }[] = [
  { value: "high", label: "Высокий" },
  { value: "medium", label: "Средний" },
  { value: "low", label: "Низкий" },
];

/** Split view only where both panes fit; below that a row opens the case. */
function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1280px)");
    const on = () => setWide(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return wide;
}

export default function AlertsPage() {
  const { mask, period } = useSettings();
  const { get } = useCases();
  const router = useRouter();
  const wide = useWide();

  const [view, setView] = useState<View>("all");
  const [level, setLevel] = useState("");
  const [category, setCategory] = useState("");
  const [region, setRegion] = useState("");
  const [onlyFresh, setOnlyFresh] = useState(false);
  const [sort, setSort] = useState<Sort>("risk");
  const [selected, setSelected] = useState<string | null>(null);

  const dashboard = useQuery({ queryKey: ["dashboard", mask], queryFn: api.dashboard });
  const until = dashboard.data?.period.to ?? "";
  const range = until ? periodRange(period, until) : { from: "", to: "" };
  const q = { level: (view === "high" ? "high" : level) as Level | "", category, region, from: range.from, to: range.to };
  const alerts = useQuery({ queryKey: ["alerts", q, mask], queryFn: () => api.alertsAll(q) });
  const all = useQuery({ queryKey: ["alerts-all", mask], queryFn: () => api.alertsAll() });

  const options = useMemo(() => {
    const items = all.data?.items ?? [];
    const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b, "ru")).map((v) => ({ value: v, label: v }));
    return { categories: uniq(items.map((a) => a.category)), regions: uniq(items.map((a) => a.region)) };
  }, [all.data]);

  const rows = useMemo(() => {
    let items = alerts.data?.items ?? [];
    if (view === "new" || view === "in_progress") items = items.filter((a) => get(a.tender_id, a)?.status === view);
    if (onlyFresh) items = items.filter(isNewAlert);
    const key: Record<Sort, (a: AlertItem) => number | string> = {
      risk: (a) => a.risk,
      date: (a) => a.date,
      overpay: (a) => a.overpay_uzs,
      ofStart: (a) => a.contract_price / a.start_price,
    };
    return [...items].sort((a, b) => {
      const x = key[sort](a);
      const y = key[sort](b);
      return x < y ? 1 : x > y ? -1 : 0;
    });
  }, [alerts.data, view, sort, get, onlyFresh]);
  const freshCount = useMemo(() => (alerts.data?.items ?? []).filter(isNewAlert).length, [alerts.data]);

  // Keep a valid selection: first row by default.
  const current = rows.find((r) => r.tender_id === selected) ?? rows[0] ?? null;
  const index = current ? rows.indexOf(current) : -1;

  // j / k move, Enter opens.
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!rows.length) return;
      if (e.key === "j" || e.key === "k") {
        e.preventDefault();
        const next = rows[Math.min(rows.length - 1, Math.max(0, index + (e.key === "j" ? 1 : -1)))];
        setSelected(next.tender_id);
        listRef.current?.querySelector(`[data-id="${next.tender_id}"]`)?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter" && current && el.tagName !== "A" && el.tagName !== "BUTTON") {
        router.push(`/tenders/${current.tender_id}`);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rows, index, current, router]);

  const d = dashboard.data;
  const counts = useMemo(() => {
    const items = all.data?.items ?? [];
    const by = (s: CaseStatus) => items.filter((a) => get(a.tender_id, a)?.status === s).length;
    return { new: by("new"), in_progress: by("in_progress") };
  }, [all.data, get]);
  const overpaySeries = useMemo(
    () => [...(all.data?.items ?? [])].sort((a, b) => a.date.localeCompare(b.date)).map((a) => a.overpay_uzs),
    [all.data],
  );

  const filtersOn = level || category || region;

  return (
    <PageShell>
      <ViewHeader
        title="Лента дел"
        meta={
          d ? (
            <span className="num">
              {fmtDate(d.period.from)} — {fmtDate(d.period.to)} · {fmtInt(d.deals)} сделок · {fmtInt(d.tenders_with_bids)} протоколов
            </span>
          ) : (
            "…"
          )
        }
      />

      <Kpis
        className="mb-6"
        items={[
          {
            icon: <ShieldAlert />,
            label: "Высокий риск",
            value: d ? <CountUp value={d.alerts.high} /> : "—",
            note: d ? `${fmtInt(d.alerts.medium)} со средним` : undefined,
          },
          { icon: <Inbox />, label: "Новые дела", value: <CountUp value={counts.new} />, note: `${counts.in_progress} в работе` },
          {
            icon: <Coins />,
            label: "Оценка переплаты",
            value: d ? <CountUp value={d.overpay_total_uzs} format={(n) => fmtMoney(n, "")} /> : "—",
            note: d ? `сум · ${fmtMoney(d.overpay_range_uzs[0], "")}–${fmtMoney(d.overpay_range_uzs[1])}` : undefined,
            spark: overpaySeries.length > 2 ? <span className="block h-full" title="переплата по делам ленты, по дате"><Sparkline values={overpaySeries} width={200} height={48} stretch /></span> : undefined,
          },
          {
            icon: <Percent />,
            label: "Сделок ≥ 98% стартовой",
            value: d ? <CountUp value={d.share_near_start} format={(n) => fmtPct(n, 0)} /> : "—",
            note: d ? `${fmtPct(d.share_1_2_bidders, 0)} торгов с 1–2 участниками` : undefined,
            hot: true,
          },
        ]}
      />

      <div className="grid grid-cols-12 gap-4 lg:gap-6">
        {/* ───── case list ───── */}
        <section id="tour-feed" className="panel col-span-12 flex min-w-0 flex-col xl:col-span-7 xl:h-[calc(100dvh-150px)] xl:min-h-[640px]">
          <div className="border-b border-line px-4 pt-1 sm:px-5">
            <div className="flex items-center gap-1">
              <div className="no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto">
              {VIEWS.map((v) => {
                const on = view === v.id;
                const n = v.id === "new" ? counts.new : v.id === "in_progress" ? counts.in_progress : undefined;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setView(v.id)}
                    className={cn(
                      "relative flex h-12 shrink-0 items-center gap-2 px-3 text-[15px] transition-colors",
                      on ? "font-medium text-fg" : "text-fg-faint hover:text-fg",
                    )}
                  >
                    {v.label}
                    {n != null && (
                      <span className={cn("num rounded-md px-1.5 py-px text-[12.5px]", on ? "bg-amber/15 text-amber" : "bg-white/[0.07] text-fg-muted")}>{n}</span>
                    )}
                    {on && <motion.span layoutId="view-underline" className="absolute inset-x-3 -bottom-px h-[3px] rounded-full bg-amber" />}
                  </button>
                );
              })}
              </div>

            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 sm:px-5">
            {view !== "high" && <ChipSelect label="Риск" value={level} onChange={setLevel} options={LEVELS} allLabel="любой" />}
            <ChipSelect label="Категория" value={category} onChange={setCategory} options={options.categories} />
            <ChipSelect label="Регион" value={region} onChange={setRegion} options={options.regions} />
            {(freshCount > 0 || onlyFresh) && (
              <button
                type="button"
                aria-pressed={onlyFresh}
                onClick={() => setOnlyFresh((x) => !x)}
                title="Дела, появившиеся при последнем ежедневном обновлении"
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[14.5px] transition-colors",
                  onlyFresh ? "border-amber/40 bg-amber/[0.08] font-medium text-amber" : "border-line-strong text-fg-muted hover:border-white/25 hover:text-fg",
                )}
              >
                Новые с обновления <span className="num">{freshCount}</span>
              </button>
            )}
            {filtersOn && (
              <button
                type="button"
                onClick={() => {
                  setLevel("");
                  setCategory("");
                  setRegion("");
                }}
                className="px-1.5 text-[14px] text-fg-faint underline-offset-4 hover:text-fg hover:underline"
              >
                Сбросить
              </button>
            )}
            <div className="ml-auto flex items-center gap-2">
              <ChipSelect label="Сортировка" value={sort === "risk" ? "" : sort} onChange={(v) => setSort((v || "risk") as Sort)} options={SORTS.slice(1)} allLabel="по риску" align="right" />
              <ExportButton rows={rows} get={get} />
            </div>
          </div>

          <div className="hidden grid-cols-[72px_minmax(0,1fr)_128px] gap-4 border-b border-line px-5 py-2.5 text-[12.5px] font-medium uppercase tracking-[0.05em] text-fg-faint sm:grid">
            <span>Риск</span>
            <span>Дело</span>
            <span className="text-right">% старт. · сум</span>
          </div>

          <div ref={listRef} className="app-scroll min-h-0 flex-1 overflow-y-auto">
            {alerts.isLoading ? (
              <div className="space-y-px p-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-[84px]" />
                ))}
              </div>
            ) : alerts.error ? (
              <ErrorBox error={alerts.error} className="m-3" />
            ) : rows.length === 0 ? (
              <EmptyState icon={<Inbox />} title="Нет дел в этом представлении">
                Измените фильтры, период или выберите другое сохранённое представление.
              </EmptyState>
            ) : (
              <ul>
                {rows.map((a, i) => (
                  <CaseRow
                    key={a.tender_id}
                    a={a}
                    i={i}
                    active={wide && current?.tender_id === a.tender_id}
                    onSelect={(e) => {
                      if (!wide) return;
                      e.preventDefault();
                      setSelected(a.tender_id);
                    }}
                  />
                ))}
              </ul>
            )}
          </div>
          <div className="num flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-[14px] text-fg-faint">
            <span>
              {rows.length} {plural(rows.length, ["дело", "дела", "дел"])} в представлении
              {alerts.data && alerts.data.total > rows.length && <> · всего по запросу {fmtInt(alerts.data.total)}</>}
            </span>
            <span className="hidden items-center gap-1.5 font-sans xl:flex">
              <Keyboard className="h-4 w-4" />
              <Kbd>j</Kbd>/<Kbd>k</Kbd> выбор · <Kbd>Enter</Kbd> открыть · <Kbd>/</Kbd> поиск
            </span>
          </div>
        </section>

        {/* ───── preview ───── */}
        <div className="hidden xl:col-span-5 xl:block">
          <div className="sticky top-[84px]">
            {current ? <Preview key={current.tender_id} a={current} /> : <Panel icon={<Eye />} title="Просмотр"><EmptyState title="Выберите дело слева" /></Panel>}
          </div>
        </div>
      </div>
    </PageShell>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="num rounded-md border border-line-strong px-1.5 py-px text-[12.5px] text-fg-muted">{children}</kbd>;
}

function ExportButton({ rows, get }: { rows: AlertItem[]; get: ReturnType<typeof useCases>["get"] }) {
  return (
    <button
      type="button"
      onClick={async () => {
        const { downloadCsv } = await import("@/lib/csv");
        downloadCsv(
          "shaffof_cases",
          rows.map((a) => {
            const c = get(a.tender_id, a);
            return {
              case: caseNumber(a.tender_id, a.date),
              status: c ? STATUS_LABEL[c.status] : "",
              tender_id: a.tender_id,
              date: a.date,
              category: a.category,
              region: a.region,
              risk: a.risk,
              level: a.level,
              layers: a.layers.join(","),
              start_price: a.start_price,
              contract_price: a.contract_price,
              of_start: (a.contract_price / a.start_price).toFixed(4),
              overpay_uzs: a.overpay_uzs,
              group_id: a.group_id ?? "",
            };
          }),
        );
      }}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3.5 text-[14.5px] text-fg-muted transition-colors hover:border-white/25 hover:text-fg"
    >
      <ArrowUpRight className="h-4 w-4 rotate-90" /> CSV
    </button>
  );
}

function CaseRow({
  a,
  i,
  active,
  onSelect,
}: {
  a: AlertItem;
  i: number;
  active: boolean;
  onSelect: (e: React.MouseEvent) => void;
}) {
  const { rec } = useCase(a);
  const reduce = useReducedMotion();
  const ofStart = a.contract_price / a.start_price;
  return (
    <motion.li
      data-id={a.tender_id}
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3, delay: Math.min(i, 12) * 0.03 }}
    >
      <Link
        href={`/tenders/${a.tender_id}`}
        onClick={onSelect}
        aria-current={active || undefined}
        className={cn(
          "relative grid min-h-[88px] grid-cols-[60px_minmax(0,1fr)_auto] items-center gap-4 border-b border-line px-4 py-4 transition-colors sm:grid-cols-[72px_minmax(0,1fr)_128px] sm:px-5",
          active ? "bg-gradient-to-r from-amber/[0.09] via-white/[0.035] to-white/[0.02]" : "hover:bg-white/[0.03]",
        )}
      >
        {active && <span className="absolute inset-y-0 left-0 w-[3px] bg-amber" />}
        <RiskCell risk={a.risk} level={a.level} />
        <div className="min-w-0">
          <div className="flex min-w-0 items-baseline gap-2.5">
            <span className="num shrink-0 text-[14.5px] text-fg-muted">{caseNumber(a.tender_id, a.date)}</span>
            <span className={cn("truncate text-[16.5px] text-fg", active && "font-medium")}>{a.category}</span>
            {isNewAlert(a) && (
              <span className="shrink-0 rounded-md bg-amber/10 px-1.5 py-px text-[12px] font-semibold text-amber" title="Появилось при последнем ежедневном обновлении">
                Новое
              </span>
            )}
          </div>
          <div className="mt-2 flex min-w-0 items-center gap-2.5">
            {rec && <StatusChip status={rec.status} />}
            <LayerIcons layers={a.layers} size="sm" className="hidden sm:inline-flex" />
            <span className="truncate text-[14px] text-fg-faint">
              {a.region} · <span className="num">{fmtDate(a.date)}</span>
            </span>
          </div>
        </div>
        <div className="text-right">
          <div className={cn("num text-[17px] font-medium", ofStart >= 0.98 ? "text-amber" : "text-fg")}>{fmtPct(ofStart)}</div>
          <div className="num mt-1 text-[14px] text-fg-faint">{a.overpay_uzs ? fmtMoney(a.overpay_uzs) : "—"}</div>
        </div>
      </Link>
    </motion.li>
  );
}

/* ───────────────────────── preview ───────────────────────── */

function Preview({ a }: { a: AlertItem }) {
  const { mask, lang } = useSettings();
  const t = useQuery({ queryKey: ["tender", a.tender_id, mask], queryFn: () => api.tender(a.tender_id) });
  const { rec, updated_at, actions } = useCase(a);
  const d = t.data;
  const top = d ? [...d.signals].sort((x, y) => y.points - x.points).slice(0, 3) : [];
  const ofStart = a.contract_price / a.start_price;
  const mine = rec?.status === "in_progress";

  return (
    <section className="panel flex max-h-[calc(100dvh-104px)] flex-col overflow-hidden">
      <div className="border-b border-line px-6 py-5">
        <div className="flex items-center gap-2.5">
          <span className="num text-[17px] font-medium text-fg-muted">{caseNumber(a.tender_id, a.date)}</span>
          {rec && <StatusChip status={rec.status} />}
          <Button asChild size="sm" className="ml-auto h-9 px-3.5 text-[14px]">
            <Link href={`/tenders/${a.tender_id}`}>
              Открыть дело <ArrowRight />
            </Link>
          </Button>
        </div>
        <div className="mt-2 truncate text-[22px] font-semibold tracking-[-0.01em] text-fg">{a.category}</div>
        <div className="num mt-1 flex flex-wrap gap-x-3 text-[14px] text-fg-faint">
          <span>лот № {a.tender_id}</span>
          <span className="font-sans">{a.region}</span>
          <span>{rec?.assignee ? <span className="font-sans">исп.: {rec.assignee}</span> : <span className="font-sans">не назначено</span>}</span>
          {updated_at && <span>обновлено {fmtDateTime(updated_at)}</span>}
        </div>
      </div>

      <div className="app-scroll min-h-0 flex-1 overflow-y-auto">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-6 border-b border-line px-6 py-6">
          <div className="relative">
            <div className={cn("num text-[60px] font-semibold leading-none tracking-[-0.04em]", LEVEL_TEXT[a.level])}>{a.risk}</div>
            <div className="mt-2 text-[14px] text-fg-faint">риск из 100</div>
            <div className="mt-2 h-1.5 w-[84px] overflow-hidden rounded-full bg-white/[0.08]">
              <div className={cn("h-full rounded-full", LEVEL_BG[a.level])} style={{ width: `${a.risk}%` }} />
            </div>
          </div>
          {d ? <LayerBreakdown signals={d.signals} layers={d.layers} /> : <Skeleton className="h-20" />}
        </div>

        <dl className="grid grid-cols-3 border-b border-line">
          <Mini label="Победитель" value={<span className="font-sans">{a.winner.name}</span>} />
          <Mini label="От стартовой" value={fmtPct(ofStart)} hot={ofStart >= 0.98} note={d ? `норма ${fmtPct(d.category_norms.median_winner_to_start, 0)}` : undefined} />
          <Mini label="Переплата" value={a.overpay_uzs ? fmtMoney(a.overpay_uzs) : "—"} />
        </dl>

        <div className="border-b border-line px-6 py-5">
          <div className="mb-3 text-[13px] font-medium uppercase tracking-[0.05em] text-fg-faint">Главные улики</div>
          {!d ? (
            <div className="space-y-2">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : (
            <ol className="space-y-2.5">
              {top.map((s) => {
                const Icon = LAYER_ICON[s.layer];
                return (
                  <li key={s.code} className="relative flex gap-3 overflow-hidden rounded-xl border border-line bg-white/[0.025] py-3 pl-4 pr-4">
                    <span className={cn("absolute inset-y-0 left-0 w-1", LEVEL_BG[severityOf(s.points)])} />
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-fg-muted">
                      <Icon className="h-4 w-4 stroke-[1.75]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-[15.5px] font-medium text-fg">{signalLabel(s.code, lang)}</span>
                        <span className="num shrink-0 rounded-md bg-white/[0.06] px-1.5 text-[13.5px] text-fg">+{s.points}</span>
                      </div>
                      <div className="mt-1 line-clamp-2 text-[14.5px] leading-snug text-fg-muted">{s.reason}</div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {d && d.bids.length > 0 && (
          <div className="border-b border-line px-6 py-5">
            <div className="mb-2 text-[13px] font-medium uppercase tracking-[0.05em] text-fg-faint">Ставки</div>
            <BidLadder bids={d.bids} startPrice={d.start_price} />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line px-6 py-4">
        <Button variant="outline" onClick={() => actions?.take()} disabled={!actions || mine}>
          <UserCheck /> {mine ? "В работе" : "Взять в работу"}
        </Button>
        {d && <DossierButton tender={d} className="" onCreated={(id) => actions?.dossier(id)} />}
        <Button variant="ghost" asChild className="ml-auto">
          <Link href={`/tenders/${a.tender_id}`}>Все улики</Link>
        </Button>
      </div>
    </section>
  );
}

function Mini({ label, value, note, hot }: { label: string; value: React.ReactNode; note?: string; hot?: boolean }) {
  return (
    <div className="kpi-cell min-w-0 px-5 py-4">
      <dt className="text-[13.5px] text-fg-faint">{label}</dt>
      <dd className={cn("num mt-1 truncate text-[16.5px] font-medium", hot ? "text-amber" : "text-fg")}>{value}</dd>
      {note && <div className="num truncate text-[13px] text-fg-faint">{note}</div>}
    </div>
  );
}
