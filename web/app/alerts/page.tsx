"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, X } from "lucide-react";
import { motion, useReducedMotion, type Variants } from "motion/react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CountUp } from "@/components/fx/count-up";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox, Loading } from "@/components/query-state";
import { LayerIcons, RiskBadge } from "@/components/risk";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { fmtDate, fmtInt, fmtMoney, fmtPct } from "@/lib/format";
import type { AlertItem, AlertsQuery, Level } from "@/lib/types";
import { cn } from "@/lib/utils";

const EMPTY: AlertsQuery = { level: "", category: "", region: "", from: "", to: "" };
const EASE = [0.16, 1, 0.3, 1] as const;

export default function AlertsPage() {
  const { t, mask } = useSettings();
  const router = useRouter();
  const reduce = useReducedMotion();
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
  const open = (a: AlertItem) => router.push(`/tenders/${a.tender_id}`);

  const stagger: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: reduce ? 0 : 0.08 } },
  };
  const item: Variants = {
    hidden: reduce ? {} : { opacity: 0, y: 18, filter: "blur(6px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.7, ease: EASE }, transitionEnd: { filter: "none" } },
  };

  return (
    <PageShell className="space-y-8">
      {/* Heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.2em] text-amber">
            <span className="h-1.5 w-1.5 rounded-full bg-amber shadow-[0_0_10px_2px_rgba(245,158,11,0.7)]" />
            Мониторинг торгов
          </div>
          <h1 className="text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">{t("alerts.title")}</h1>
        </div>
        {d && (
          <div className="num flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-fg-muted">
            <span>
              {fmtDate(d.period.from)} — {fmtDate(d.period.to)}
            </span>
            <span className="text-fg-faint">/</span>
            <span>сделок {fmtInt(d.deals)}</span>
            <span className="text-fg-faint">/</span>
            <span>с протоколами {fmtInt(d.tenders_with_bids)}</span>
          </div>
        )}
      </div>

      {/* KPI */}
      <motion.div
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
        variants={stagger}
        initial="hidden"
        animate={d ? "show" : "hidden"}
      >
        <motion.div variants={item}>
          <Kpi
            label={t("alerts.kpi.high")}
            dot="bg-gradient-to-r from-[#F59E0B] to-[#EF4444] shadow-[0_0_10px_2px_rgba(239,68,68,0.6)]"
            active={filters.level === "high"}
            onClick={() => set({ level: filters.level === "high" ? "" : "high" })}
            glow
          >
            {d ? <CountUp value={d.alerts.high} /> : "—"}
          </Kpi>
        </motion.div>
        <motion.div variants={item}>
          <Kpi
            label={t("alerts.kpi.medium")}
            dot="bg-[#B4862F]"
            active={filters.level === "medium"}
            onClick={() => set({ level: filters.level === "medium" ? "" : "medium" })}
          >
            {d ? <CountUp value={d.alerts.medium} delay={0.08} /> : "—"}
          </Kpi>
        </motion.div>
        <motion.div variants={item}>
          <Kpi
            label={t("alerts.kpi.overpay")}
            sub={d ? `${fmtMoney(d.overpay_range_uzs[0])} – ${fmtMoney(d.overpay_range_uzs[1])}` : undefined}
          >
            {d ? <CountUp value={d.overpay_total_uzs} format={(n) => fmtMoney(n)} delay={0.16} /> : "—"}
          </Kpi>
        </motion.div>
        <motion.div variants={item}>
          <Kpi label={t("alerts.kpi.nearStart")} sub="сделок с ценой ≥ 98% стартовой">
            {d ? <CountUp value={d.share_near_start} format={(n) => fmtPct(n)} delay={0.24} /> : "—"}
          </Kpi>
        </motion.div>
      </motion.div>

      {/* Filters */}
      <Card className="flex flex-wrap items-end gap-3 p-4 sm:p-5">
        <Field label={t("alerts.filter.level")} className="w-[calc(50%-6px)] sm:w-40">
          <NativeSelect value={filters.level} onChange={(e) => set({ level: e.target.value as Level | "" })}>
            <option value="">{t("alerts.filter.all")}</option>
            <option value="high">{t("level.high")}</option>
            <option value="medium">{t("level.medium")}</option>
            <option value="low">{t("level.low")}</option>
          </NativeSelect>
        </Field>
        <Field label={t("alerts.filter.region")} className="w-[calc(50%-6px)] sm:w-44">
          <NativeSelect value={filters.region} onChange={(e) => set({ region: e.target.value })}>
            <option value="">{t("alerts.filter.all")}</option>
            {regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t("alerts.filter.category")} className="w-full sm:w-64">
          <NativeSelect value={filters.category} onChange={(e) => set({ category: e.target.value })}>
            <option value="">{t("alerts.filter.all")}</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t("alerts.filter.period")} className="w-full sm:w-auto">
          <div className="flex items-center gap-2">
            <Input type="date" className="min-w-0 flex-1 sm:w-40 sm:flex-none" value={filters.from} onChange={(e) => set({ from: e.target.value })} />
            <span className="text-fg-faint">—</span>
            <Input type="date" className="min-w-0 flex-1 sm:w-40 sm:flex-none" value={filters.to} onChange={(e) => set({ to: e.target.value })} />
          </div>
        </Field>
        {filtersOn && (
          <Button variant="ghost" size="sm" className="mb-1" onClick={() => setFilters(EMPTY)}>
            <X /> {t("alerts.filter.reset")}
          </Button>
        )}
      </Card>

      {/* Results */}
      <Card className="overflow-hidden">
        {alerts.isLoading ? (
          <div className="px-5">
            <Loading rows={5} />
          </div>
        ) : alerts.error ? (
          <div className="p-5">
            <ErrorBox error={alerts.error} />
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="relative hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-6">{t("col.date")}</TableHead>
                    <TableHead>{t("col.category")}</TableHead>
                    <TableHead>{t("col.customer")}</TableHead>
                    <TableHead>{t("col.winner")}</TableHead>
                    <TableHead className="text-right">{t("col.bidders")}</TableHead>
                    <TableHead className="text-right">{t("col.ofStart")}</TableHead>
                    <TableHead className="text-center">{t("col.risk")}</TableHead>
                    <TableHead>{t("col.layers")}</TableHead>
                    <TableHead className="pr-6 text-right">{t("col.overpay")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {alerts.data!.items.map((a, i) => (
                    <motion.tr
                      key={a.tender_id}
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: 0.15 + i * 0.06, ease: EASE }}
                      className="group cursor-pointer transition-colors hover:bg-white/[0.035] [&>td]:border-b [&>td]:border-white/[0.05]"
                      onClick={() => open(a)}
                    >
                      <TableCell className="relative pl-6">
                        <span className="absolute inset-y-2 left-0 w-[2px] origin-center scale-y-0 rounded-full bg-amber shadow-[0_0_10px_rgba(245,158,11,0.9)] transition-transform duration-300 group-hover:scale-y-100" />
                        <div className="num whitespace-nowrap">{fmtDate(a.date)}</div>
                        <div className="num text-[11px] text-fg-faint">№ {a.tender_id}</div>
                      </TableCell>
                      <TableCell>
                        <div>{a.category}</div>
                        <div className="text-[12px] text-fg-faint">{a.region}</div>
                      </TableCell>
                      <TableCell className="text-fg-muted">{a.customer.name}</TableCell>
                      <TableCell className="font-medium">{a.winner.name}</TableCell>
                      <TableCell className="num text-right">{a.n_bidders}</TableCell>
                      <TableCell className="num text-right">{fmtPct(a.contract_price / a.start_price)}</TableCell>
                      <TableCell className="text-center">
                        <RiskBadge level={a.level} risk={a.risk} />
                      </TableCell>
                      <TableCell>
                        <LayerIcons layers={a.layers} />
                      </TableCell>
                      <TableCell className="num whitespace-nowrap pr-6 text-right">
                        <span className="inline-flex items-center gap-2">
                          {a.overpay_uzs ? fmtMoney(a.overpay_uzs) : "—"}
                          <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.5] text-fg-faint opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-amber group-hover:opacity-100" />
                        </span>
                      </TableCell>
                    </motion.tr>
                  ))}
                  {alerts.data!.items.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={9} className="py-14 text-center text-fg-muted">
                        {t("alerts.empty")}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-white/[0.06] md:hidden">
              {alerts.data!.items.map((a, i) => (
                <motion.button
                  key={a.tender_id}
                  type="button"
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.1 + i * 0.06, ease: EASE }}
                  onClick={() => open(a)}
                  className="group flex w-full items-start gap-3 p-4 text-left active:bg-white/[0.04]"
                >
                  <RiskBadge level={a.level} risk={a.risk} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-medium">{a.category}</div>
                    <div className="text-[13px] text-fg-muted">
                      {a.winner.name} · {a.customer.name}
                    </div>
                    <div className="num flex flex-wrap gap-x-3 text-[12px] text-fg-faint">
                      <span>{fmtDate(a.date)}</span>
                      <span>{fmtPct(a.contract_price / a.start_price)}</span>
                      <span>{a.n_bidders} уч.</span>
                      {a.overpay_uzs > 0 && <span className="text-fg-muted">{fmtMoney(a.overpay_uzs)}</span>}
                    </div>
                  </div>
                  <LayerIcons layers={a.layers} />
                </motion.button>
              ))}
              {alerts.data!.items.length === 0 && (
                <div className="py-12 text-center text-fg-muted">{t("alerts.empty")}</div>
              )}
            </div>

            <div className="num flex items-center justify-between border-t border-white/[0.06] px-6 py-3 text-[11px] text-fg-faint">
              <span>
                Показано {alerts.data!.items.length} из {fmtInt(alerts.data!.total)}
              </span>
              <span className="hidden sm:inline">сортировка: риск ↓</span>
            </div>
          </>
        )}
      </Card>
    </PageShell>
  );
}

function Kpi({
  label,
  children,
  sub,
  dot,
  glow,
  active,
  onClick,
}: {
  label: string;
  children: React.ReactNode;
  sub?: string;
  dot?: string;
  glow?: boolean;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <Card
      hover
      className={cn("h-full p-4 sm:p-5", onClick && "cursor-pointer", active && "!border-amber/40")}
      onClick={onClick}
    >
      <div className="relative flex items-center gap-2 text-[10.5px] font-medium uppercase tracking-[0.16em] text-fg-muted">
        {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dot)} />}
        {label}
      </div>
      <div
        className={cn(
          "num relative mt-3 text-[28px] font-semibold leading-none tracking-[-0.03em] sm:text-[34px]",
          glow && "text-glow",
        )}
      >
        {children}
      </div>
      {sub && <div className="num relative mt-2 text-[11px] text-fg-faint">{sub}</div>}
    </Card>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={className}>
      <span className="mb-1.5 block text-[10.5px] font-medium uppercase tracking-[0.14em] text-fg-faint">{label}</span>
      {children}
    </label>
  );
}
