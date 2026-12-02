"use client";

import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fmtInt, fmtMoney, fmtPct } from "@/lib/format";
import type { Bid } from "@/lib/types";

const NAVY = "#0B1F3A";
const AMBER = "#F59E0B";
const MUTED = "#8A98AD";

interface Point {
  name: string;
  price: number;
  noVat: number;
  ofStart: number;
  isWinner: boolean;
  isReserve: boolean;
}

/** Dot plot of bid prices (with VAT) on one price axis, start price as a reference line. */
export function BidsChart({ bids, startPrice }: { bids: Bid[]; startPrice: number }) {
  const data: Point[] = [...bids]
    .sort((a, b) => a.price - b.price)
    .map((b) => ({
      name: b.company.name,
      price: b.price,
      noVat: b.price_no_vat,
      ofStart: b.price / startPrice,
      isWinner: b.is_winner,
      isReserve: b.is_reserve,
    }));

  const prices = data.map((d) => d.price);
  const lo0 = Math.min(...prices, startPrice);
  const hi0 = Math.max(...prices, startPrice);
  const pad = Math.max((hi0 - lo0) * 0.15, startPrice * 0.003);
  const domain: [number, number] = [lo0 - pad, hi0 + pad];

  return (
    <ResponsiveContainer width="100%" height={70 + data.length * 44}>
      <ScatterChart margin={{ top: 24, right: 24, bottom: 8, left: 8 }}>
        <CartesianGrid horizontal={false} stroke="#E6EAF0" />
        <XAxis
          type="number"
          dataKey="price"
          domain={domain}
          tickFormatter={(v: number) => fmtMoney(v, "").trim()}
          tick={{ fontSize: 11, fill: "#5B6B82" }}
          tickCount={6}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={130}
          tick={{ fontSize: 12, fill: NAVY }}
          allowDuplicatedCategory={false}
        />
        <ReferenceLine
          x={startPrice}
          stroke={NAVY}
          strokeDasharray="4 3"
          label={{ value: "Стартовая", position: "top", fontSize: 11, fill: NAVY }}
        />
        <Tooltip
          cursor={false}
          content={({ payload }) => {
            const p = payload?.[0]?.payload as Point | undefined;
            if (!p) return null;
            return (
              <div className="num rounded-md border border-border bg-card px-3 py-2 text-xs shadow">
                <div className="font-semibold">{p.name}</div>
                <div>С НДС: {fmtInt(p.price)} сум</div>
                <div>Без НДС: {fmtInt(p.noVat)} сум</div>
                <div>От стартовой: {fmtPct(p.ofStart, 2)}</div>
              </div>
            );
          }}
        />
        <Scatter
          data={data}
          isAnimationActive={false}
          shape={(props: unknown) => {
            const { cx, cy, payload } = props as { cx: number; cy: number; payload: Point };
            return (
              <circle
                cx={cx}
                cy={cy}
                r={payload.isWinner ? 9 : 7}
                fill={payload.isWinner ? AMBER : payload.isReserve ? NAVY : MUTED}
                stroke={payload.isWinner ? NAVY : "none"}
                strokeWidth={1.5}
              />
            );
          }}
        />
      </ScatterChart>
    </ResponsiveContainer>
  );
}

export function BidsLegend() {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-full border border-navy bg-amber" /> победитель
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-full bg-navy" /> запасной
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-full" style={{ background: MUTED }} /> остальные
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-px w-5 border-t border-dashed border-navy" /> стартовая цена
      </span>
    </div>
  );
}
