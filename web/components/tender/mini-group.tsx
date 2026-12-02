"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSettings } from "@/components/providers";
import { api } from "@/lib/api";
import { fmtPct } from "@/lib/format";
import type { Tender } from "@/lib/types";

const W = 260;
const H = 170;

/** Small circular sketch of the co-bidding group; full graph lives on /groups/[id]. */
export function MiniGroup({ group, winnerKey }: { group: NonNullable<Tender["group"]>; winnerKey?: string }) {
  const { mask } = useSettings();
  const q = useQuery({ queryKey: ["group", group.id, mask], queryFn: () => api.group(group.id) });

  const g = q.data;
  const ids = new Set<string>();
  const names = new Map<string, string>();
  const wins = new Map<string, number>();
  g?.members.forEach((m) => {
    ids.add(m.key);
    names.set(m.key, m.name);
    wins.set(m.key, m.wins);
  });
  g?.edges.forEach((e) => {
    ids.add(e.source);
    ids.add(e.target);
  });
  const nodes = [...ids];
  const maxWins = Math.max(1, ...wins.values());
  const r = Math.min(W, H) / 2 - 28;
  const pos = new Map(
    nodes.map((id, i) => {
      const a = (2 * Math.PI * i) / Math.max(nodes.length, 1) - Math.PI / 2;
      return [id, { x: W / 2 + r * Math.cos(a), y: H / 2 + r * Math.sin(a) }];
    }),
  );
  const losers = new Set(g?.perennial_losers ?? []);

  return (
    <div className="space-y-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full rounded-md bg-muted/50">
        {g?.edges.map((e) => {
          const a = pos.get(e.source)!;
          const b = pos.get(e.target)!;
          return (
            <line
              key={`${e.source}-${e.target}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="#0B1F3A"
              strokeOpacity={0.35}
              strokeWidth={1 + Math.min(e.shared_tenders, 40) / 10}
            >
              <title>{`Совместных торгов: ${e.shared_tenders}`}</title>
            </line>
          );
        })}
        {nodes.map((id) => {
          const p = pos.get(id)!;
          const w = wins.get(id) ?? 0;
          const isWinner = id === winnerKey;
          return (
            <g key={id}>
              <circle
                cx={p.x}
                cy={p.y}
                r={8 + (w / maxWins) * 6}
                fill={losers.has(id) ? "#8A98AD" : "#0B1F3A"}
                fillOpacity={losers.has(id) ? 1 : 0.4 + 0.6 * (w / maxWins)}
                stroke={isWinner ? "#F59E0B" : "#fff"}
                strokeWidth={isWinner ? 3 : 1.5}
              />
              <text x={p.x} y={p.y + 26} textAnchor="middle" fontSize="10" fill="#0B1F3A">
                {names.get(id) ?? id.replace(/^name:|^inn:/, "")}
              </text>
            </g>
          );
        })}
        {!g && (
          <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="11" fill="#5B6B82">
            {q.isLoading ? "Загрузка…" : "Нет данных группы"}
          </text>
        )}
      </svg>
      <dl className="num grid grid-cols-3 gap-2 text-center text-xs">
        <div>
          <dt className="text-muted-foreground">участников</dt>
          <dd className="text-base font-semibold">{group.size}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">ротация</dt>
          <dd className="text-base font-semibold">{fmtPct(group.rotation, 0)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">побед внутри</dt>
          <dd className="text-base font-semibold">{fmtPct(group.wins_inside, 0)}</dd>
        </div>
      </dl>
      <Link href={`/groups/${group.id}`} className="block text-sm font-medium text-navy underline-offset-4 hover:underline">
        Открыть группу {group.id} →
      </Link>
    </div>
  );
}
