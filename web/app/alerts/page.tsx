"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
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
import type { AlertsQuery, Level } from "@/lib/types";

const EMPTY: AlertsQuery = { level: "", category: "", region: "", from: "", to: "" };

export default function AlertsPage() {
  const { t, mask } = useSettings();
  const router = useRouter();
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
    <div className="space-y-6">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">{t("alerts.title")}</h1>
        {d && (
          <span className="num text-sm text-muted-foreground">
            {fmtDate(d.period.from)} — {fmtDate(d.period.to)} · сделок {fmtInt(d.deals)} · с протоколами{" "}
            {fmtInt(d.tenders_with_bids)}
          </span>
        )}
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          label={t("alerts.kpi.high")}
          value={d ? fmtInt(d.alerts.high) : "—"}
          marker="bg-risk-high"
          onClick={() => set({ level: "high" })}
        />
        <Kpi
          label={t("alerts.kpi.medium")}
          value={d ? fmtInt(d.alerts.medium) : "—"}
          marker="bg-risk-medium"
          onClick={() => set({ level: "medium" })}
        />
        <Kpi
          label={t("alerts.kpi.overpay")}
          value={d ? fmtMoney(d.overpay_total_uzs) : "—"}
          sub={d ? `диапазон ${fmtMoney(d.overpay_range_uzs[0])} – ${fmtMoney(d.overpay_range_uzs[1])}` : undefined}
        />
        <Kpi
          label={t("alerts.kpi.nearStart")}
          value={d ? fmtPct(d.share_near_start) : "—"}
          sub="сделок с ценой ≥ 98% стартовой"
        />
      </div>

      {/* Filters */}
      <Card className="flex flex-wrap items-end gap-3 p-4">
        <Field label={t("alerts.filter.level")} className="w-40">
          <NativeSelect value={filters.level} onChange={(e) => set({ level: e.target.value as Level | "" })}>
            <option value="">{t("alerts.filter.all")}</option>
            <option value="high">{t("level.high")}</option>
            <option value="medium">{t("level.medium")}</option>
            <option value="low">{t("level.low")}</option>
          </NativeSelect>
        </Field>
        <Field label={t("alerts.filter.category")} className="w-64">
          <NativeSelect value={filters.category} onChange={(e) => set({ category: e.target.value })}>
            <option value="">{t("alerts.filter.all")}</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t("alerts.filter.region")} className="w-48">
          <NativeSelect value={filters.region} onChange={(e) => set({ region: e.target.value })}>
            <option value="">{t("alerts.filter.all")}</option>
            {regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t("alerts.filter.period")}>
          <div className="flex items-center gap-2">
            <Input type="date" className="w-40" value={filters.from} onChange={(e) => set({ from: e.target.value })} />
            <span className="text-muted-foreground">—</span>
            <Input type="date" className="w-40" value={filters.to} onChange={(e) => set({ to: e.target.value })} />
          </div>
        </Field>
        {filtersOn && (
          <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY)}>
            {t("alerts.filter.reset")}
          </Button>
        )}
      </Card>

      {/* Table */}
      <Card>
        {alerts.isLoading ? (
          <div className="px-5">
            <Loading />
          </div>
        ) : alerts.error ? (
          <div className="p-5">
            <ErrorBox error={alerts.error} />
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("col.date")}</TableHead>
                  <TableHead>{t("col.category")}</TableHead>
                  <TableHead>{t("col.customer")}</TableHead>
                  <TableHead>{t("col.winner")}</TableHead>
                  <TableHead className="text-right">{t("col.bidders")}</TableHead>
                  <TableHead className="text-right">{t("col.ofStart")}</TableHead>
                  <TableHead className="text-center">{t("col.risk")}</TableHead>
                  <TableHead>{t("col.layers")}</TableHead>
                  <TableHead className="text-right">{t("col.overpay")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {alerts.data!.items.map((a) => (
                  <TableRow
                    key={a.tender_id}
                    className="cursor-pointer hover:bg-muted/60"
                    onClick={() => router.push(`/tenders/${a.tender_id}`)}
                  >
                    <TableCell className="num whitespace-nowrap">
                      {fmtDate(a.date)}
                      <div className="text-xs text-muted-foreground">№ {a.tender_id}</div>
                    </TableCell>
                    <TableCell>
                      {a.category}
                      <div className="text-xs text-muted-foreground">{a.region}</div>
                    </TableCell>
                    <TableCell>{a.customer.name}</TableCell>
                    <TableCell className="font-medium">{a.winner.name}</TableCell>
                    <TableCell className="num text-right">{a.n_bidders}</TableCell>
                    <TableCell className="num text-right">{fmtPct(a.contract_price / a.start_price)}</TableCell>
                    <TableCell className="text-center">
                      <RiskBadge level={a.level} risk={a.risk} />
                    </TableCell>
                    <TableCell>
                      <LayerIcons layers={a.layers} />
                    </TableCell>
                    <TableCell className="num whitespace-nowrap text-right">
                      {a.overpay_uzs ? fmtMoney(a.overpay_uzs) : "—"}
                    </TableCell>
                  </TableRow>
                ))}
                {alerts.data!.items.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                      {t("alerts.empty")}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <div className="num border-t border-border px-4 py-2 text-xs text-muted-foreground">
              Показано {alerts.data!.items.length} из {fmtInt(alerts.data!.total)}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

function Kpi({
  label,
  value,
  sub,
  marker,
  onClick,
}: {
  label: string;
  value: string;
  sub?: string;
  marker?: string;
  onClick?: () => void;
}) {
  return (
    <Card
      className={onClick ? "cursor-pointer p-4 transition-shadow hover:shadow-md" : "p-4"}
      onClick={onClick}
    >
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {marker && <span className={`h-2 w-2 rounded-full ${marker}`} />}
        {label}
      </div>
      <div className="num mt-2 text-2xl font-semibold">{value}</div>
      {sub && <div className="num mt-1 text-xs text-muted-foreground">{sub}</div>}
    </Card>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={className}>
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
