"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo } from "react";
import { useSettings } from "@/components/providers";
import { api } from "@/lib/api";
import { fmtPct } from "@/lib/format";
import type { Tender } from "@/lib/types";
import type { GLink, GNode } from "./force-group-canvas";

const ForceGroupCanvas = dynamic(() => import("./force-group-canvas"), {
  ssr: false,
  loading: () => <div className="h-[190px]" />,
});

/**
 * Co-bidding group around the winner. Fewer than 3 companies → a simple pair diagram;
 * otherwise a small force graph. Names are always display names (masked by the API),
 * never raw keys; unknown members get a neutral "Участник N".
 */
export function MiniGroup({
  group,
  winnerKey,
  names,
}: {
  group: NonNullable<Tender["group"]>;
  winnerKey?: string;
  names: Map<string, string>;
}) {
  const { mask } = useSettings();
  const reduce = useReducedMotion();
  const q = useQuery({ queryKey: ["group", group.id, mask], queryFn: () => api.group(group.id) });
  const g = q.data;

  const { nodes, links } = useMemo(() => {
    if (!g) return { nodes: [] as GNode[], links: [] as GLink[] };
    const losers = new Set(g.perennial_losers);
    const map = new Map<string, GNode>();
    let unknown = 0;
    const nameOf = (key: string, given?: string) => given ?? names.get(key) ?? `Участник ${++unknown}`;
    g.members.forEach((m) =>
      map.set(m.key, { id: m.key, name: nameOf(m.key, m.name), wins: m.wins, loser: losers.has(m.key), isWinner: m.key === winnerKey }),
    );
    g.edges.forEach((e) =>
      [e.source, e.target].forEach((id) => {
        if (!map.has(id)) map.set(id, { id, name: nameOf(id), wins: 0, loser: losers.has(id), isWinner: id === winnerKey });
      }),
    );
    return {
      nodes: [...map.values()],
      links: g.edges.map((e) => ({ source: e.source, target: e.target, shared: e.shared_tenders })),
    };
  }, [g, winnerKey, names]);

  return (
    <div className="space-y-4">
      {!g ? (
        <div className="flex h-[150px] items-center justify-center text-[14.5px] text-fg-faint">
          {q.isLoading ? "Загрузка…" : "Нет данных группы"}
        </div>
      ) : nodes.length < 3 ? (
        <PairDiagram nodes={nodes} links={links} reduce={!!reduce} />
      ) : (
        <ForceGroupCanvas nodes={nodes} links={links} reduce={!!reduce} height={240} />
      )}
      <dl className="grid grid-cols-3 gap-2">
        <Stat label="в группе" value={String(group.size)} />
        <Stat label="ротация" value={fmtPct(group.rotation, 0)} />
        <Stat label="побед внутри" value={fmtPct(group.wins_inside, 0)} />
      </dl>
      <Link
        href={`/groups/${group.id}`}
        className="group/link flex items-center justify-between text-[15.5px] text-fg-muted transition-colors hover:text-fg"
      >
        <span>
          Открыть группу <span className="num">{group.id}</span>
        </span>
        <ArrowRight className="h-4 w-4 stroke-[1.5] transition-transform group-hover/link:translate-x-0.5" />
      </Link>
    </div>
  );
}

/** Two companies and the tie between them, labelled with shared tenders. */
function PairDiagram({ nodes, links, reduce }: { nodes: GNode[]; links: GLink[]; reduce: boolean }) {
  const [a, b] = nodes;
  const shared = links[0]?.shared;
  if (!b) {
    return <div className="py-6 text-center text-[15.5px] text-fg-muted">{a?.name}</div>;
  }
  return (
    <div className="flex items-start justify-between py-2">
      <Node n={a} />
      <div className="relative mx-2 mt-[6px] flex-1">
        <motion.div
          className="h-px origin-left bg-white/40"
          initial={reduce ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
        {shared != null && (
          <div className="mt-1.5 text-center text-[14.5px] leading-tight text-fg-muted">
            <span className="num text-fg">{shared}</span>
            <br />
            общих торгов
          </div>
        )}
      </div>
      <Node n={b} />
    </div>
  );
}

function Node({ n }: { n: GNode }) {
  return (
    <div className="flex w-[96px] flex-col items-center gap-1.5 text-center">
      <span
        className={
          n.isWinner ? "h-3.5 w-3.5 rounded-full bg-fg" : "h-3.5 w-3.5 rounded-full border-2 border-fg-muted"
        }
      />
      <span className="text-[15.5px] leading-tight text-fg">{n.name}</span>
      <span className="text-[14.5px] text-fg-faint">{n.isWinner ? "победитель" : n.loser ? "вечный проигравший" : `побед: ${n.wins}`}</span>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dd className="num text-[18px] text-fg">{value}</dd>
      <dt className="text-[14.5px] text-fg-faint">{label}</dt>
    </div>
  );
}
