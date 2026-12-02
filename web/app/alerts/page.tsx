"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox, Loading } from "@/components/query-state";
import { LayerDots, LEVEL_BG, RiskNumber } from "@/components/risk";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { api } from "@/lib/api";
import { fmtDate, fmtInt, fmtMoney, fmtPct, plural } from "@/lib/format";
import type { AlertItem, AlertsQuery, Level } from "@/lib/types";
import { cn } from "@/lib/utils";

const EMPTY: AlertsQuery = { level: "", category: "", region: "", from: "", to: "" };
const EASE = [0.16, 1, 0.3, 1] as const;
/** Desktop row grid: risk · lot · parties · layers · % of start · overpay · arrow. */
const COLS = "md:grid-cols-[72px_minmax(0,1.3fr)_minmax(0,1fr)_64px_80px_112px_20px]";

export default function AlertsPage() {
  const { t, mask } = useSettings();
  const [filters, setFilters] = useState<AlertsQuery>(EMPTY);

  const dashboard = useQuery({ queryKey: ["dashboard", mask], queryFn: api.dashboard });
  const alerts = useQuery({ queryKey: ["alerts", filters, mask], queryFn: () => api.alerts(filters) });
  // Unfiltered list feeds the category/region options.
  const all = useQuery({ queryKey: ["alerts", EMPTY, mask], queryFn: () => api.alerts({ limit: 500 }) });

  const categories = useMemo(() => {
    const s = new Set<string>(dashboard.data?.top_categories.map((c) => c.category) ?? []);
    all.data?.items.forEach((a) => s.add(a.category));
    return [...s].sort((a, b) => a.localeCompare(b, "ru"));
  }, [dashboard.data, all.data]);
  const regions = useMemo(
    () => [...new Set(all.data?.items.map((a) => a.region) ?? [])].sort((a, b) => a.localeCompare(b, "ru")),
    [all.data],
  );

  const set = (patch: Partial<AlertsQuery>) => setFilters((f) => ({ ...f, ...patch }));
  const d = dashboard.data;
  const filtersOn = Object.values(filters).some(Boolean);

  return (
    <PageShell>
      {/* Headline sentence */}
      <div className="max-w-[980px]">
        {d ? (
          <h1 className="serif text-[38px] sm:text-[56px]">
            <span className="num font-sans text-[0.8em] font-medium tracking-[-0.04em]">{fmtInt(d.alerts.high)}</span>{" "}
            {plural(d.alerts.high, ["тендер требует", "тендера требуют", "тендеров требуют"])} внимания
            <span className="text-fg-faint"> · </span>
            <span className="text-fg-muted">
              ~<span className="num font-sans text-[0.8em] font-medium tracking-[-0.04em]">{fmtMoney(d.overpay_total_uzs, "")}</span>
              сум возможной переплаты
            </span>
          </h1>
        ) : (
          <h1 className="serif text-[38px] sm:text-[56px]">{t("alerts.title")}</h1>
        )}
      </div>

      {/* Three small stats */}
      {d && (
        <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 text-[14px]">
          <SmallStat value={fmtInt(d.alerts.medium)} label="со средним риском" />
          <SmallStat value={fmtPct(d.share_near_start, 0)} label="сделок по цене ≥ 98% стартовой" />
          <SmallStat value={fmtPct(d.share_1_2_bidders, 0)} label="торгов с 1–2 участниками" />
          <div className="num text-[13px] text-fg-faint sm:ml-auto sm:self-end">
            {fmtDate(d.period.from)} — {fmtDate(d.period.to)} · {fmtInt(d.deals)} сделок
          </div>
        </dl>
      )}

      {/* Inline filter bar */}
      <div className="mt-10 grid grid-cols-2 gap-2 border-y border-hairline py-3 sm:flex sm:flex-wrap sm:items-center">
        <NativeSelect
          aria-label={t("alerts.filter.level")}
          className="sm:w-40"
          value={filters.level}
          onChange={(e) => set({ level: e.target.value as Level | "" })}
        >
          <option value="">Любой риск</option>
          <option value="high">{t("level.high")}</option>
          <option value="medium">{t("level.medium")}</option>
          <option value="low">{t("level.low")}</option>
        </NativeSelect>
        <NativeSelect
          aria-label={t("alerts.filter.region")}
          className="sm:w-44"
          value={filters.region}
          onChange={(e) => set({ region: e.target.value })}
        >
          <option value="">Все регионы</option>
          {regions.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label={t("alerts.filter.category")}
          className="col-span-2 sm:w-60"
          value={filters.category}
          onChange={(e) => set({ category: e.target.value })}
        >
          <option value="">Все категории</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </NativeSelect>
        <div className="col-span-2 flex items-center gap-2">
          <Input
            type="date"
            aria-label="С даты"
            className="min-w-0 flex-1 sm:w-[150px] sm:flex-none"
            value={filters.from}
            onChange={(e) => set({ from: e.target.value })}
          />
          <span className="text-fg-faint">—</span>
          <Input
            type="date"
            aria-label="По дату"
            className="min-w-0 flex-1 sm:w-[150px] sm:flex-none"
            value={filters.to}
            onChange={(e) => set({ to: e.target.value })}
          />
        </div>
        {filtersOn && (
          <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY)}>
            <X /> {t("alerts.filter.reset")}
          </Button>
        )}
      </div>

      {/* Rows */}
      <div className="mt-2">
        {alerts.isLoading ? (
          <Loading rows={5} />
        ) : alerts.error ? (
          <ErrorBox error={alerts.error} className="mt-4" />
        ) : (
          <Rows items={alerts.data!.items} total={alerts.data!.total} />
        )}
      </div>
    </PageShell>
  );
}

function SmallStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <dd className="num text-[17px] text-fg">{value}</dd>
      <dt className="text-fg-faint">{label}</dt>
    </div>
  );
}

function Rows({ items, total }: { items: AlertItem[]; total: number }) {
  const { t } = useSettings();
  const reduce = useReducedMotion();
  // Rows cascade in once; later filter changes swap them without replaying.
  const played = useRef(false);
  const cascade = !played.current && !reduce;
  useEffect(() => {
    played.current = true;
  }, []);

  return (
    <>
      <div className={cn("hidden gap-4 py-2 text-[13px] text-fg-faint md:grid", COLS)}>
        <span className="pl-4">{t("col.risk")}</span>
        <span>Лот</span>
        <span>
          {t("col.winner")} · {t("col.customer").toLowerCase()}
        </span>
        <span>{t("col.layers")}</span>
        <span className="text-right">{t("col.ofStart")}</span>
        <span className="text-right">{t("col.overpay")}</span>
        <span />
      </div>
      <ul>
        {items.map((a, i) => (
          <motion.li
            key={a.tender_id}
            initial={cascade ? { opacity: 0, y: 8 } : false}
            animate={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }}
            transition={{ duration: 0.5, delay: 0.1 + i * 0.05, ease: EASE }}
          >
            <Link
              href={`/tenders/${a.tender_id}`}
              className={cn(
                "group relative grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-t border-hairline py-4 transition-colors hover:bg-white/[0.025] md:gap-4",
                COLS,
              )}
            >
              <span className={cn("absolute inset-y-4 left-0 w-[2px] rounded-full", LEVEL_BG[a.level])} aria-hidden />
              <RiskNumber level={a.level} risk={a.risk} className="pl-4 text-[22px] leading-none" />

              <div className="min-w-0">
                <div className="truncate text-[15px] text-fg">{a.category}</div>
                <div className="num truncate text-[13px] text-fg-faint">
                  № {a.tender_id} · {fmtDate(a.date)} · <span className="font-sans">{a.region}</span>
                </div>
                {/* mobile: parties + layers under the title */}
                <div className="mt-1 flex items-center gap-3 md:hidden">
                  <LayerDots layers={a.layers} />
                  <span className="truncate text-[13px] text-fg-muted">{a.winner.name}</span>
                </div>
              </div>

              <div className="hidden min-w-0 md:block">
                <div className="truncate text-[14px] text-fg">{a.winner.name}</div>
                <div className="truncate text-[13px] text-fg-faint">{a.customer.name}</div>
              </div>

              <span className="hidden md:block">
                <LayerDots layers={a.layers} />
              </span>

              <div className="text-right">
                <span className="num text-[15px] text-fg">{fmtPct(a.contract_price / a.start_price)}</span>
                <div className="num text-[13px] text-fg-faint md:hidden">
                  {a.overpay_uzs ? fmtMoney(a.overpay_uzs) : `${a.n_bidders} уч.`}
                </div>
              </div>

              <span className="num hidden whitespace-nowrap text-right text-[14px] text-fg-muted md:block">
                {a.overpay_uzs ? fmtMoney(a.overpay_uzs) : "—"}
              </span>
              <ArrowRight className="hidden h-4 w-4 stroke-[1.5] text-fg-faint transition-all group-hover:translate-x-0.5 group-hover:text-fg md:block" />
            </Link>
          </motion.li>
        ))}
      </ul>
      {items.length === 0 && <div className="border-t border-hairline py-14 text-center text-fg-muted">{t("alerts.empty")}</div>}
      <div className="num flex items-center justify-between border-t border-hairline pt-3 text-[13px] text-fg-faint">
        <span>
          Показано {items.length} из {fmtInt(total)}
        </span>
        <span className="hidden sm:inline">по убыванию риска</span>
      </div>
    </>
  );
}
