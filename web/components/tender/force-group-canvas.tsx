"use client";

// Client-only (canvas). Loaded through next/dynamic from mini-group.tsx.
import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D, { type ForceGraphMethods, type LinkObject, type NodeObject } from "react-force-graph-2d";

export interface GNode {
  id: string;
  name: string;
  wins: number;
  loser: boolean;
  isWinner: boolean;
}
export interface GLink {
  source: string;
  target: string;
  shared: number;
}

type N = NodeObject<GNode>;
type L = LinkObject<GNode, GLink>;

const idOf = (v: unknown) => (typeof v === "object" && v ? (v as N).id : (v as string));

/**
 * Co-bidding graph: companies are nodes, shared tenders are links (thicker = more shared).
 * Amber = this tender's winner, slate = perennial losers. Drag nodes; hover shows a company's ties.
 */
export default function ForceGroupCanvas({
  nodes,
  links,
  height = 230,
  reduce = false,
}: {
  nodes: GNode[];
  links: GLink[];
  height?: number;
  reduce?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const fg = useRef<ForceGraphMethods<N, L> | undefined>(undefined);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  const zoomRef = useRef(1);
  const font = useMemo(() => getComputedStyle(document.body).fontFamily || "system-ui, sans-serif", []);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fresh objects: the library mutates them with x/y.
  const data = useMemo(
    () => ({ nodes: nodes.map((n) => ({ ...n })), links: links.map((l) => ({ ...l })) }),
    [nodes, links],
  );
  const maxWins = Math.max(1, ...nodes.map((n) => n.wins));
  const neighbours = useMemo(() => {
    const m = new Map<string, Set<string>>();
    links.forEach((l) => {
      if (!m.has(l.source)) m.set(l.source, new Set());
      if (!m.has(l.target)) m.set(l.target, new Set());
      m.get(l.source)!.add(l.target);
      m.get(l.target)!.add(l.source);
    });
    return m;
  }, [links]);

  const linkLit = (l: L) => hover != null && (idOf(l.source) === hover || idOf(l.target) === hover);
  const nodeDim = (id: string) => hover != null && id !== hover && !neighbours.get(hover)?.has(id);

  return (
    <div ref={wrap} className="relative w-full cursor-grab active:cursor-grabbing" style={{ height }}>
      {width > 0 && (
        <ForceGraph2D<GNode, GLink>
          ref={fg}
          width={width}
          height={height}
          graphData={data}
          backgroundColor="rgba(0,0,0,0)"
          enableZoomInteraction={false}
          enablePanInteraction={false}
          cooldownTicks={reduce ? 0 : 120}
          warmupTicks={reduce ? 120 : 10}
          d3VelocityDecay={0.3}
          onEngineStop={() => {
            const g = fg.current;
            if (!g) return;
            g.zoomToFit(0, 60);
            if (g.zoom() > 2.2) g.zoom(2.2, 0);
          }}
          onNodeHover={(n) => setHover(n ? String(n.id) : null)}
          onNodeDragEnd={(n) => {
            n.fx = n.x;
            n.fy = n.y;
          }}
          nodeLabel={(n) => `${n.name}: побед ${n.wins}`}
          linkLabel={(l) => `Совместных торгов: ${l.shared}`}
          linkColor={(l) => (linkLit(l) ? "rgba(245,158,11,0.9)" : hover ? "rgba(255,255,255,0.06)" : "rgba(148,180,220,0.28)")}
          linkWidth={(l) => (linkLit(l) ? 1.5 : 0.6) + Math.min(l.shared, 40) / 12}
          linkDirectionalParticles={(l) => (linkLit(l) && !reduce ? 3 : 0)}
          linkDirectionalParticleWidth={2.5}
          linkDirectionalParticleColor={() => "#FBBF24"}
          nodeCanvasObject={(n, ctx, scale) => {
            zoomRef.current = scale;
            const r = (6 + (n.wins / maxWins) * 7) / scale;
            const dim = nodeDim(String(n.id));
            const color = n.isWinner ? "#F59E0B" : n.loser ? "#64748B" : "#9FC3E7";
            ctx.save();
            ctx.globalAlpha = dim ? 0.25 : 1;
            ctx.shadowColor = n.isWinner ? "rgba(245,158,11,0.9)" : n.loser ? "rgba(100,116,139,0.5)" : "rgba(159,195,231,0.6)";
            ctx.shadowBlur = n.id === hover ? 26 : 14;
            ctx.beginPath();
            ctx.arc(n.x!, n.y!, r, 0, 2 * Math.PI);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.lineWidth = 1.5 / scale;
            ctx.strokeStyle = "rgba(6,11,22,0.9)";
            ctx.stroke();
            const fs = 11 / scale;
            ctx.font = `500 ${fs}px ${font}`;
            ctx.textAlign = "center";
            ctx.textBaseline = "top";
            ctx.fillStyle = dim ? "rgba(232,238,247,0.3)" : "rgba(232,238,247,0.85)";
            ctx.fillText(n.name, n.x!, n.y! + r + 4 / scale);
            ctx.restore();
          }}
          nodePointerAreaPaint={(n, color, ctx) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(n.x!, n.y!, 16 / zoomRef.current, 0, 2 * Math.PI);
            ctx.fill();
          }}
        />
      )}
    </div>
  );
}
