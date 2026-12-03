"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, Coins, Eye, Inbox, Keyboard, Percent, ShieldAlert, UserCheck } from "lucide-react";
import { motion, useInView, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { LayerBreakdown, LayerIcons, severityOf, StatusChip } from "@/components/case-ui";
import { CountUp } from "@/components/fx/count-up";
import { PageShell } from "@/components/page-shell";
import { periodRange, useSettings } from "@/components/providers";
import { ErrorBox } from "@/components/query-state";
import { LAYER_ICON, LEVEL_BG, RiskChip } from "@/components/risk";
import { BidLadder } from "@/components/tender/bid-ladder";
import { DossierButton } from "@/components/tender/dossier-button";
import { Button } from "@/components/ui/button";
import { ChipSelect } from "@/components/ui/chip-select";
import { EmptyState, Kpis, Panel, Skeleton, ViewHeader } from "@/components/ui/panel";
import { api } from "@/lib/api";
import { caseNumber, STATUS_LABEL, useCase, useCases, type CaseStatus } from "@/lib/cases";
import { fmtDate, fmtDateTime, fmtInt, fmtMoney, fmtPct, plural } from "@/lib/format";
import { signalLabel } from "@/lib/labels";
import { isNewAlert } from "@/lib/pipeline";
import type { AlertItem, Level } from "@/lib/types";
import { cn } from "@/lib/utils";
import { whyFromAlert, whyLine, whySentences } from "@/lib/why";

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
  // «Сегодня в приоритете»: the three riskiest open cases (ties: larger overpay first).
  const priority = useMemo(
    () =>
      [...(all.data?.items ?? [])]
        .filter((a) => {
          const s = get(a.tender_id, a)?.status;
          return s !== "confirmed" && s !== "false_alarm";
        })
        .sort((a, b) => b.risk - a.risk || b.overpay_uzs - a.overpay_uzs)
        .slice(0, 3),
    [all.data, get],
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

      <Priority items={priority} />

      <Kpis
        className="mb-6"
        items={[
          {
            icon: <ShieldAlert />,
            label: "Высокий риск",
            value: d ? <CountUp value={d.alerts.high} /> : "—",
            note: d ? `${fmtInt(d.alerts.medium)} со средним` : undefined,
            explain: "Лоты, где признаки сговора нашлись сразу в двух и более группах улик.",
          },
          {
            icon: <Inbox />,
            label: "Новые дела",
            value: <CountUp value={counts.new} />,
            note: `${counts.in_progress} в работе`,
            explain: "Дела, которые ещё никто не открыл и не взял в работу.",
          },
          {
            icon: <Coins />,
            label: "Оценка переплаты",
            value: d ? <CountUp value={d.overpay_total_uzs} format={(n) => fmtMoney(n, "")} /> : "—",
            note: d ? `сум · диапазон ${fmtMoney(d.overpay_range_uzs[0], "")}–${fmtMoney(d.overpay_range_uzs[1])}` : undefined,
            explain: "Сколько бюджет мог переплатить по сравнению с конкурентными лотами той же категории.",
          },
          {
            icon: <Percent />,
            label: "Сделок ≥ 98% стартовой",
            value: d ? <CountUp value={d.share_near_start} format={(n) => fmtPct(n, 0)} /> : "—",
            note: d ? `${fmtPct(d.share_1_2_bidders, 0)} торгов с 1–2 участниками` : undefined,
            explain: "Доля сделок почти по стартовой цене: при живой конкуренции цена обычно снижается.",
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
                      <span className={cn("num rounded-md px-1.5 py-px text-[12.5px]", on ? "bg-amber/10 text-amber" : "bg-white/[0.06] text-fg-muted")}>{n}</span>
                    )}
                    {on && (
                      <motion.span
                        layoutId="view-underline"
                        className="bg-accent-grad absolute inset-x-3 -bottom-px h-[3px] rounded-full"
                        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                      />
                    )}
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

          <div className="hidden grid-cols-[minmax(0,1fr)_auto] gap-4 border-b border-line bg-surface-2/60 px-5 py-2.5 text-[12px] font-medium uppercase tracking-[0.06em] text-fg-faint sm:grid">
            <span>Дело и почему оно подозрительно</span>
            <span className="text-right">цена · переплата</span>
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
  const { mask, lang } = useSettings();
  const reduce = useReducedMotion();
  const ofStart = a.contract_price / a.start_price;
  // The plain reason needs the case evidence: fetched once the row scrolls into view.
  const ref = useRef<HTMLLIElement>(null);
  const seen = useInView(ref, { once: true, margin: "200px 0px" });
  const t = useQuery({
    queryKey: ["tender", a.tender_id, mask],
    queryFn: () => api.tender(a.tender_id),
    enabled: seen,
    retry: false,
    staleTime: Infinity,
  });
  const reason = t.data ? whyLine(t.data) : whyFromAlert(a, lang);
  return (
    <motion.li
      ref={ref}
      data-id={a.tender_id}
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }}
      transition={{ duration: 0.3, delay: Math.min(i, 12) * 0.03, ease: [0.16, 1, 0.3, 1] }}
    >
      <Link
        href={`/tenders/${a.tender_id}`}
        onClick={onSelect}
        aria-current={active || undefined}
        className={cn(
          "relative grid min-h-[92px] grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-line px-4 py-4 transition-colors duration-200 sm:px-5",
          active ? "bg-amber/[0.045]" : "hover:bg-[#F5F7FD]",
        )}
      >
        {active && <motion.span layoutId="row-active" className="bg-accent-grad absolute inset-y-2 left-0 w-[3px] rounded-r-full" />}
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2.5">
            <RiskChip level={a.level} risk={a.risk} size="sm" />
            <span className={cn("min-w-0 truncate text-[16px] text-fg", active ? "font-semibold" : "font-medium")} title={a.category}>
              {a.category}
            </span>
            {isNewAlert(a) && (
              <span className="shrink-0 rounded-md bg-amber/10 px-1.5 py-px text-[12px] font-semibold text-amber" title="Появилось при последнем ежедневном обновлении">
                Новое
              </span>
            )}
          </div>
          <p className="mt-1.5 line-clamp-2 text-[14.5px] leading-snug text-fg-body" title={reason}>
            {reason}
          </p>
          <div className="mt-1.5 flex min-w-0 items-center gap-2 text-[13px] text-fg-faint">
            {rec && rec.status !== "new" && <StatusChip status={rec.status} className="h-6 text-[12px]" />}
            <span className="num shrink-0">{caseNumber(a.tender_id, a.date)}</span>
            <span className="text-decor">·</span>
            <span className="truncate">{a.region}</span>
            <span className="text-decor">·</span>
            <span className="num shrink-0">{fmtDate(a.date)}</span>
            <LayerIcons layers={a.layers} size="xs" className="ml-auto hidden shrink-0 sm:inline-flex" />
          </div>
        </div>
        <div className="text-right">
          <div className="num text-[17px] font-semibold tracking-[-0.02em] text-fg">{fmtPct(ofStart)}</div>
          <div className="text-[12px] text-fg-faint">от стартовой</div>
          <div className="num mt-1 text-[13.5px] text-fg-muted">{a.overpay_uzs ? fmtMoney(a.overpay_uzs) : "—"}</div>
        </div>
      </Link>
    </motion.li>
  );
}

/* ───────────────────────── priority ───────────────────────── */

function Priority({ items }: { items: AlertItem[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="prio-title" className="mb-6">
      <div className="mb-3 flex items-baseline gap-3">
        <h2 id="prio-title" className="text-[18px] font-semibold tracking-[-0.02em] text-fg">
          Сегодня в приоритете
        </h2>
        <span className="text-[14px] text-fg-faint">три самых рискованных открытых дела — начните с них</span>
      </div>
      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        {items.map((a, i) => (
          <PriorityCard key={a.tender_id} a={a} i={i} />
        ))}
      </div>
    </section>
  );
}

function PriorityCard({ a, i }: { a: AlertItem; i: number }) {
  const { mask, lang } = useSettings();
  const reduce = useReducedMotion();
  const t = useQuery({ queryKey: ["tender", a.tender_id, mask], queryFn: () => api.tender(a.tender_id), retry: false, staleTime: Infinity });
  const why = t.data ? whySentences(t.data)[0] : whyFromAlert(a, lang);
  return (
    <motion.article
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }}
      transition={{ duration: 0.45, delay: 0.05 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        "panel lift relative flex min-w-0 flex-col overflow-hidden p-5",
        i === 0 && "ring-1 ring-amber/20",
      )}
    >
      {i === 0 && <span className="bg-accent-grad absolute inset-x-0 top-0 h-[3px]" />}
      <div className="flex items-center gap-2.5">
        <span className={cn("num grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold", i === 0 ? "bg-accent-grad text-on-accent" : "bg-amber/[0.08] text-amber")}>
          {i + 1}
        </span>
        <RiskChip level={a.level} risk={a.risk} />
        <span className="num ml-auto truncate text-[13px] text-fg-faint">{caseNumber(a.tender_id, a.date)}</span>
      </div>
      <h3 className="mt-3.5 text-[18px] font-semibold leading-snug tracking-[-0.02em] text-fg">{a.category}</h3>
      <div className="mt-0.5 text-[14px] text-fg-faint">{a.region}</div>
      <div className="mt-3 rounded-xl bg-surface-2 px-3.5 py-3 ring-1 ring-inset ring-line">
        <div className="text-[12px] font-medium uppercase tracking-[0.06em] text-fg-faint">Почему подозрительно</div>
        <p className="mt-1 text-[14.5px] leading-snug text-fg">{why}</p>
      </div>
      <div className="mt-auto flex items-end justify-between gap-3 pt-4">
        <div className="min-w-0">
          <div className="text-[12.5px] text-fg-faint">Возможная переплата</div>
          <div className="num text-[18px] font-semibold tracking-[-0.02em] text-fg">{a.overpay_uzs ? fmtMoney(a.overpay_uzs) : "—"}</div>
        </div>
        <Button asChild variant={i === 0 ? "accent" : "outline"} size="sm" className="h-9 px-3.5">
          <Link href={`/tenders/${a.tender_id}`}>
            Открыть дело <ArrowRight />
          </Link>
        </Button>
      </div>
    </motion.article>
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
    <motion.section
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0, transitionEnd: { transform: "none" } }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="glass flex max-h-[calc(100dvh-104px)] flex-col overflow-hidden !rounded-2xl"
    >
      <div className="border-b border-line/80 px-6 py-5">
        <div className="flex items-center gap-2.5">
          <span className="num text-[17px] font-medium text-fg-muted">{caseNumber(a.tender_id, a.date)}</span>
          {rec && <StatusChip status={rec.status} />}
          <Button asChild size="sm" className="ml-auto h-9 px-3.5 text-[14px]">
            <Link href={`/tenders/${a.tender_id}`}>
              Открыть дело <ArrowRight />
            </Link>
          </Button>
        </div>
        <div className="mt-2 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-fg">{a.category}</div>
        <div className="num mt-1 flex flex-wrap gap-x-3 text-[14px] text-fg-faint">
          <span>лот № {a.tender_id}</span>
          <span className="font-sans">{a.region}</span>
          <span>{rec?.assignee ? <span className="font-sans">исп.: {rec.assignee}</span> : <span className="font-sans">не назначено</span>}</span>
          {updated_at && <span>обновлено {fmtDateTime(updated_at)}</span>}
        </div>
      </div>

      <div className="app-scroll min-h-0 flex-1 overflow-y-auto">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-6 border-b border-line/80 px-6 py-6">
          <div className="relative w-[104px]">
            <div className="num text-[52px] font-semibold leading-none tracking-[-0.045em] text-fg">
              <CountUp value={a.risk} duration={0.8} />
            </div>
            <div className="mt-1 text-[13px] text-fg-faint">риск из 100</div>
            <RiskChip level={a.level} className="mt-2" />
            <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-line">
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
                  <li key={s.code} className="relative flex gap-3 overflow-hidden rounded-xl border border-line bg-paper/80 py-3 pl-4 pr-4">
                    <span className={cn("absolute inset-y-2 left-0 w-[3px] rounded-r-full", LEVEL_BG[severityOf(s.points)])} />
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-amber/[0.07] text-amber">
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
    </motion.section>
  );
}

function Mini({ label, value, note, hot }: { label: string; value: React.ReactNode; note?: string; hot?: boolean }) {
  return (
    <div className="kpi-cell min-w-0 px-5 py-4">
      <dt className="text-[13.5px] text-fg-faint">{label}</dt>
      <dd className={cn("num mt-1 line-clamp-2 text-[16px] font-semibold leading-snug tracking-[-0.015em]", hot ? "text-amber" : "text-fg")}>{value}</dd>
      {note && <div className="num truncate text-[13px] text-fg-faint">{note}</div>}
    </div>
  );
}
