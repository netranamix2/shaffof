"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChartColumn, Database, Handshake, Percent, ShieldAlert, Tags } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const MONO = { fontFamily: "\"Geist Mono\", \"Geist Mono Fallback\", ui-monospace, monospace" };
import { CountUp } from "@/components/fx/count-up";
import { EmptyState, Kpis, Panel, ViewHeader, ViewSkeleton } from "@/components/ui/panel";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox } from "@/components/query-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { fmtDate, fmtInt, fmtNum, fmtPct } from "@/lib/format";
import { categoryLabel } from "@/lib/labels";
import type { MarketOverview } from "@/lib/types";
import { cn } from "@/lib/utils";

type Cat = MarketOverview["categories"][number];
type SortKey = "category" | "deals" | "median_winner_to_start" | "share_near_start" | "median_bidders" | "alerts_high" | "alerts_medium";

const COLS: { key: SortKey; label: string; num?: boolean }[] = [
  { key: "category", label: "Категория" },
  { key: "deals", label: "Сделок", num: true },
  { key: "median_winner_to_start", label: "Итог / старт, медиана", num: true },
  { key: "share_near_start", label: "Доля ≥ 98% старта", num: true },
  { key: "median_bidders", label: "Участников, медиана", num: true },
  { key: "alerts_high", label: "Высокий риск", num: true },
  { key: "alerts_medium", label: "Средний", num: true },
];

export default function MarketPage() {
  const { mask } = useSettings();
  const q = useQuery({ queryKey: ["market", mask], queryFn: () => api.market() });
  const dash = useQuery({ queryKey: ["dashboard", mask], queryFn: api.dashboard });
  const period = dash.data?.period;

  return (
    <PageShell>
      <ViewHeader
        title="Рынок"
        meta={
          <>
            Нормы категорий, с которыми Shaffof сравнивает каждый лот · etender.uzex.uz
            {period && (
              <span className="num">
                {" "}
                · {fmtDate(period.from)} — {fmtDate(period.to)}
              </span>
            )}
          </>
        }
      />
      {q.isLoading ? <ViewSkeleton /> : q.error ? <ErrorBox error={q.error} /> : <MarketView m={q.data!} />}
    </PageShell>
  );
}

function MarketView({ m }: { m: MarketOverview }) {
  const total = m.categories.reduce((s, c) => s + c.deals, 0);
  const near = m.near_start_hist.find((b) => b.bucket.startsWith("0.98"))?.share ?? null;
  const scored = m.categories.some((c) => c.alerts_high != null);

  return (
    <div className="space-y-4 lg:space-y-6">
      <Kpis
        items={[
          { icon: <Database />, label: "Сделок в обзоре", value: <CountUp value={total} /> },
          { icon: <Tags />, label: "Категорий", value: <CountUp value={m.categories.length} /> },
          {
            icon: <Percent />,
            label: "Сделок по цене ≥ 98% стартовой",
            value: near == null ? "—" : <CountUp value={near} format={(n) => fmtPct(n, 0)} />,
            hot: true,
          },
          { icon: <Handshake />, label: "Устойчивых пар в топе", value: <CountUp value={m.top_pairs.length} /> },
        ]}
      />

      <div className="grid grid-cols-12 gap-4 lg:gap-6">
        <Panel
          className="col-span-12 xl:col-span-7"
          icon={<ChartColumn />} title="Насколько падает цена"
          info="Доля сделок по отношению итоговой цены к стартовой. Янтарный столбец — сделки, где цена почти не упала (≥ 98% стартовой)."
          expandable
          csv={() => ({ filename: "shaffof_market_final_to_start", rows: m.near_start_hist.map((b) => ({ bucket: b.bucket, share: b.share })) })}
        >
          <Histogram data={m.near_start_hist} />
        </Panel>

        <Panel
          className="col-span-12 xl:col-span-5"
          icon={<Handshake />} title="Устойчивые пары «заказчик — поставщик»"
          info="Пары с наибольшим числом лотов вместе. Справа — средняя итоговая цена к стартовой."
          csv={() => ({ filename: "shaffof_market_top_pairs", rows: m.top_pairs.map((p) => ({ customer: p.customer, supplier: p.supplier, lots: p.lots, avg_winner_to_start: p.avg_winner_to_start })) })}
          bodyClassName="px-4 pb-2 pt-1"
        >
          <div className="grid grid-cols-[minmax(0,1fr)_56px_64px] gap-3 border-b border-line py-2 text-[13px] text-fg-faint">
            <span>Пара</span>
            <span className="text-right">Лотов</span>
            <span className="text-right">Итог/старт</span>
          </div>
          <ul>
            {m.top_pairs.map((p, i) => (
              <li key={i} className="grid grid-cols-[minmax(0,1fr)_56px_64px] items-baseline gap-3 border-b border-line py-2 text-[14.5px] last:border-0">
                <span className="truncate">
                  {p.customer} <span className="text-fg-faint">—</span>{" "}
                  {p.supplier_key ? (
                    <Link
                      href={`/companies/${encodeURIComponent(p.supplier_key)}`}
                      className="underline decoration-white/20 underline-offset-4 transition-colors hover:decoration-white/60"
                    >
                      {p.supplier}
                    </Link>
                  ) : (
                    p.supplier
                  )}
                  {p.category && <span className="block truncate text-[13px] text-fg-faint">{p.category}</span>}
                </span>
                <span className="num text-right text-fg">{fmtInt(p.lots)}</span>
                <span className={cn("num text-right", p.avg_winner_to_start >= 0.98 ? "text-amber" : "text-fg-muted")}>{fmtPct(p.avg_winner_to_start)}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          className="col-span-12 xl:col-span-8"
          icon={<Tags />} title="Категории"
          info="Нажмите на заголовок столбца, чтобы отсортировать. «Высокий риск» заполнится после запуска модели оценки риска."
          csv={() => ({
            filename: "shaffof_market_categories",
            rows: m.categories.map((c) => ({
              category: c.category,
              label: categoryLabel(c.category),
              deals: c.deals,
              median_winner_to_start: c.median_winner_to_start,
              share_near_start: c.share_near_start,
              median_bidders: c.median_bidders ?? "",
              alerts_high: c.alerts_high ?? "",
              alerts_medium: c.alerts_medium ?? "",
            })),
          })}
          bodyClassName="overflow-x-auto px-4 pb-2 pt-1"
        >
          <CategoryTable rows={m.categories} />
        </Panel>

        <Panel className="col-span-12 xl:col-span-4" icon={<ShieldAlert />} title="Где больше всего алертов" info="Число лотов высокого риска по категориям.">
          {scored ? (
            <TopAlerts rows={m.categories} />
          ) : (
            <EmptyState title="Ожидает расчёта" className="py-8">
              Число алертов по категориям появится после запуска модели оценки риска на реальных данных.
            </EmptyState>
          )}
        </Panel>
      </div>
    </div>
  );
}

function bucketLabel(b: string) {
  return b.replace(/0\.(\d\d)/g, (_, d) => `${Number(d)}%`).replace("1.00", "100%").replace("-", "–");
}

function Histogram({ data }: { data: MarketOverview["near_start_hist"] }) {
  const rows = data.map((d) => ({ ...d, label: bucketLabel(d.bucket), hot: d.bucket.startsWith("0.98") }));
  return (
    <div className="overflow-x-auto">
    <div className="h-[380px] w-full min-w-[560px]" role="img" aria-label="Распределение отношения итоговой цены к стартовой">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 24, right: 0, bottom: 0, left: 0 }} barCategoryGap={2}>
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: "rgba(255,255,255,0.16)" }}
            tick={{ fill: "#8d9bb3", fontSize: 13, style: MONO }}
            interval={0}
            height={32}
          />
          <YAxis hide domain={[0, "dataMax"]} />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            content={({ active, payload }) =>
              active && payload?.[0] ? (
                <div className="glass px-3 py-2 text-[14.5px]">
                  <div className="text-fg-muted">итог / старт {payload[0].payload.label}</div>
                  <div className="num text-fg">{fmtPct(payload[0].payload.share, 1)} сделок</div>
                </div>
              ) : null
            }
          />
          <Bar
            dataKey="share"
            radius={[4, 4, 0, 0]}
            isAnimationActive
            animationDuration={900}
          >
            {rows.map((r) => (
              <Cell key={r.bucket} fill={r.hot ? "#f59e0b" : "rgba(232,238,247,0.28)"} />
            ))}
            <LabelList
              dataKey="share"
              position="top"
              offset={8}
              fill="#b3bed0"
              fontSize={13}
              style={MONO}
              formatter={(v: unknown) => fmtPct(Number(v), 0)}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    </div>
  );
}

function CategoryTable({ rows }: { rows: Cat[] }) {
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "deals", desc: true });
  const sorted = useMemo(() => {
    const v = (c: Cat) => (sort.key === "category" ? categoryLabel(c.category) : (c[sort.key] ?? -1));
    return [...rows].sort((a, b) => {
      const x = v(a);
      const y = v(b);
      const r = typeof x === "string" ? x.localeCompare(y as string, "ru") : (x as number) - (y as number);
      return sort.desc ? -r : r;
    });
  }, [rows, sort]);

  return (
    <Table className="min-w-[680px]">
      <TableHeader>
        <TableRow>
          {COLS.map((c, i) => (
            <TableHead key={c.key} className={cn(c.num && "text-right", i === 0 && "pl-0", i === COLS.length - 1 && "pr-0")}>
              <button
                type="button"
                onClick={() => setSort((s) => ({ key: c.key, desc: s.key === c.key ? !s.desc : c.key !== "category" }))}
                className={cn("inline-flex items-center gap-1 transition-colors hover:text-fg", sort.key === c.key && "text-fg")}
              >
                {c.label}
                {sort.key === c.key && (sort.desc ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowUp className="h-3.5 w-3.5" />)}
              </button>
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((c) => (
          <TableRow key={c.category}>
            <TableCell className="pl-0">{categoryLabel(c.category)}</TableCell>
            <TableCell className="num text-right">{fmtInt(c.deals)}</TableCell>
            <TableCell className="num text-right">{fmtPct(c.median_winner_to_start)}</TableCell>
            <TableCell className="num text-right">
              <ShareBar v={c.share_near_start} />
            </TableCell>
            <TableCell className="num text-right">{c.median_bidders == null ? "—" : fmtNum(c.median_bidders, 1)}</TableCell>
            <TableCell className="num text-right">
              {c.alerts_high == null ? <span className="text-fg-faint">—</span> : fmtInt(c.alerts_high)}
            </TableCell>
            <TableCell className="num pr-0 text-right text-fg-muted">
              {c.alerts_medium == null ? <span className="text-fg-faint">—</span> : fmtInt(c.alerts_medium)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function ShareBar({ v }: { v: number }) {
  return (
    <span className="inline-flex items-center justify-end gap-2.5">
      <span className="hidden h-1 w-16 overflow-hidden rounded-full bg-white/[0.07] sm:inline-block">
        <span className="block h-full rounded-full bg-white/50" style={{ width: `${v * 100}%` }} />
      </span>
      {fmtPct(v, 0)}
    </span>
  );
}

function TopAlerts({ rows }: { rows: Cat[] }) {
  const top = [...rows].filter((c) => c.alerts_high != null).sort((a, b) => b.alerts_high! - a.alerts_high!).slice(0, 6);
  const max = Math.max(1, ...top.map((c) => c.alerts_high!));
  return (
    <ul className="-my-1">
      {top.map((c) => (
        <li key={c.category} className="grid grid-cols-[minmax(0,1fr)_120px_40px] items-center gap-4 border-b border-line py-2 text-[14.5px] last:border-0">
          <span className="truncate">{categoryLabel(c.category)}</span>
          <span className="h-1 overflow-hidden rounded-full bg-white/[0.07]">
            <span className="block h-full rounded-full bg-white/60" style={{ width: `${(c.alerts_high! / max) * 100}%` }} />
          </span>
          <span className="num text-right">{fmtInt(c.alerts_high!)}</span>
        </li>
      ))}
    </ul>
  );
}
