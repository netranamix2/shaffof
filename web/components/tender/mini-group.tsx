"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo } from "react";
import { CountUp } from "@/components/fx/count-up";
import { useSettings } from "@/components/providers";
import { api } from "@/lib/api";
import { fmtPct } from "@/lib/format";
import type { Tender } from "@/lib/types";
import type { GLink, GNode } from "./force-group-canvas";

const ForceGroupCanvas = dynamic(() => import("./force-group-canvas"), {
  ssr: false,
  loading: () => <div className="h-[230px] animate-pulse rounded-xl bg-white/[0.03]" />,
});

/** Co-bidding group around the winner; the full graph lives on /groups/[id]. */
export function MiniGroup({ group, winnerKey }: { group: NonNullable<Tender["group"]>; winnerKey?: string }) {
  const { mask } = useSettings();
  const reduce = useReducedMotion();
  const q = useQuery({ queryKey: ["group", group.id, mask], queryFn: () => api.group(group.id) });
  const g = q.data;

  const { nodes, links } = useMemo(() => {
    if (!g) return { nodes: [] as GNode[], links: [] as GLink[] };
    const losers = new Set(g.perennial_losers);
    const map = new Map<string, GNode>();
    g.members.forEach((m) =>
      map.set(m.key, { id: m.key, name: m.name, wins: m.wins, loser: losers.has(m.key), isWinner: m.key === winnerKey }),
    );
    g.edges.forEach((e) =>
      [e.source, e.target].forEach((id) => {
        if (!map.has(id))
          map.set(id, {
            id,
            name: id.replace(/^name:|^inn:/, ""),
            wins: 0,
            loser: losers.has(id),
            isWinner: id === winnerKey,
          });
      }),
    );
    return {
      nodes: [...map.values()],
      links: g.edges.map((e) => ({ source: e.source, target: e.target, shared: e.shared_tenders })),
    };
  }, [g, winnerKey]);

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-xl border border-white/[0.06] bg-[radial-gradient(circle_at_50%_40%,rgba(45,212,191,0.06),transparent_70%)]">
        {g ? (
          <ForceGroupCanvas nodes={nodes} links={links} reduce={!!reduce} />
        ) : (
          <div className="flex h-[230px] items-center justify-center text-[12px] text-fg-faint">
            {q.isLoading ? "Загрузка…" : "Нет данных группы"}
          </div>
        )}
        <div className="pointer-events-none absolute bottom-2 left-3 flex gap-3 text-[10px] text-fg-faint">
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-amber" /> победитель
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-slate-500" /> вечный проигравший
          </span>
        </div>
      </div>
      <dl className="num grid grid-cols-3 gap-2 text-center">
        <Stat label="участников" value={<CountUp value={group.size} />} />
        <Stat label="ротация" value={<CountUp value={group.rotation} format={(n) => fmtPct(n, 0)} />} hot={group.rotation >= 0.7} />
        <Stat
          label="побед внутри"
          value={<CountUp value={group.wins_inside} format={(n) => fmtPct(n, 0)} />}
          hot={group.wins_inside >= 0.7}
        />
      </dl>
      <Link
        href={`/groups/${group.id}`}
        className="group/link flex items-center justify-between rounded-xl border border-white/[0.07] px-3 py-2.5 text-sm text-fg-muted transition-colors hover:border-amber/40 hover:text-fg"
      >
        <span>
          Открыть группу <span className="num text-fg">{group.id}</span>
        </span>
        <ArrowRight className="h-4 w-4 stroke-[1.5] transition-transform group-hover/link:translate-x-1" />
      </Link>
    </div>
  );
}

function Stat({ label, value, hot }: { label: string; value: React.ReactNode; hot?: boolean }) {
  return (
    <div>
      <dd className={hot ? "text-xl font-semibold text-amber text-glow" : "text-xl font-semibold"}>{value}</dd>
      <dt className="mt-0.5 font-sans text-[10px] uppercase tracking-[0.12em] text-fg-faint">{label}</dt>
    </div>
  );
}
