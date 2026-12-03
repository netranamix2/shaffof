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
 * Filled = `isWinner` (this tender's winner, or on the group page: anyone who wins), hollow = others.
 * Fixed node size by default; `sizeByWins` scales the radius with wins. Hover shows a company's ties.
 */
export default function ForceGroupCanvas({
  nodes,
  links,
  height = 230,
  reduce = false,
  sizeByWins = false,
  onNodeClick,
}: {
  nodes: GNode[];
  links: GLink[];
  height?: number;
  reduce?: boolean;
  sizeByWins?: boolean;
  onNodeClick?: (id: string) => void;
}) {
  const maxWins = Math.max(1, ...nodes.map((n) => n.wins));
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

  // Larger graphs (group page) need more room between nodes so labels don't collide.
  useEffect(() => {
    const g = fg.current;
    if (!g) return;
    // Default d3 spacing is too tight for labelled nodes: spread them, then refit.
    (g.d3Force("charge") as unknown as { strength: (v: number) => void } | undefined)?.strength(sizeByWins ? -320 : -140);
    (g.d3Force("link") as unknown as { distance: (v: number) => void } | undefined)?.distance(sizeByWins ? 110 : 55);
    g.d3ReheatSimulation();
    // Refit once the layout has settled (onEngineStop alone is not reliable when frames are throttled).
    const cap = sizeByWins ? 1.6 : 2.2;
    const t = window.setTimeout(() => {
      g.zoomToFit(reduce ? 0 : 500, sizeByWins ? 80 : 28);
      window.setTimeout(() => g.zoom() > cap && g.zoom(cap, 0), reduce ? 0 : 520);
    }, reduce ? 50 : 1400);
    return () => window.clearTimeout(t);
  }, [sizeByWins, width, data, reduce]);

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
            g.zoomToFit(0, sizeByWins ? 80 : 28);
            const cap = sizeByWins ? 1.6 : 2.2;
            if (g.zoom() > cap) g.zoom(cap, 0);
          }}
          onNodeHover={(n) => setHover(n ? String(n.id) : null)}
          onNodeClick={onNodeClick ? (n) => onNodeClick(String(n.id)) : undefined}
          onNodeDragEnd={(n) => {
            n.fx = n.x;
            n.fy = n.y;
          }}
          nodeLabel={(n) => `${n.name}: побед ${n.wins}`}
          linkLabel={(l) => `Совместных торгов: ${l.shared}`}
          linkColor={(l) => (linkLit(l) ? "rgba(59,91,253,0.85)" : hover ? "rgba(11,18,32,0.07)" : "rgba(131,145,167,0.5)")}
          linkWidth={(l) => 0.6 + Math.min(l.shared, 40) / 16}
          nodeCanvasObject={(n, ctx, scale) => {
            zoomRef.current = scale;
            const r = (sizeByWins ? 5 + Math.sqrt(n.wins / maxWins) * 9 : 6) / scale;
            const dim = nodeDim(String(n.id));
            ctx.save();
            ctx.globalAlpha = dim ? 0.25 : 1;
            ctx.beginPath();
            ctx.arc(n.x!, n.y!, r, 0, 2 * Math.PI);
            // Roles: winner = solid blue, perennial loser = white with a dashed slate ring, others = solid slate.
            if (n.isWinner) {
              // accent gradient + soft accent shadow (same language as the landing illustrations)
              // first frames can have no position / zero wins yet: fall back to the solid accent
              const ok = [n.x, n.y, r].every((v) => typeof v === "number" && Number.isFinite(v));
              let g: CanvasGradient | string = "#3B5BFD";
              if (ok) {
                g = ctx.createLinearGradient(n.x! - r, n.y! - r, n.x! + r, n.y! + r);
                g.addColorStop(0, "#3B5BFD");
                g.addColorStop(1, "#6D5BFF");
              }
              ctx.shadowColor = dim ? "transparent" : "rgba(59,91,253,0.35)";
              ctx.shadowBlur = 10;
              ctx.shadowOffsetY = 2;
              ctx.fillStyle = g;
              ctx.fill();
              ctx.shadowColor = "transparent";
              ctx.lineWidth = 2 / scale;
              ctx.strokeStyle = "#FFFFFF";
              ctx.stroke();
            } else if (n.loser) {
              ctx.fillStyle = "#FFFFFF";
              ctx.fill();
              ctx.lineWidth = 2.2 / scale;
              ctx.setLineDash([3 / scale, 2.5 / scale]);
              ctx.strokeStyle = "#8391A7";
              ctx.stroke();
              ctx.setLineDash([]);
            } else {
              ctx.fillStyle = "#B8C1D3";
              ctx.fill();
              ctx.lineWidth = 2 / scale;
              ctx.strokeStyle = "#FFFFFF";
              ctx.stroke();
            }
            const fs = 13 / scale;
            ctx.font = `500 ${fs}px ${font}`;
            ctx.textAlign = "center";
            ctx.textBaseline = "top";
            ctx.fillStyle = dim ? "rgba(11,18,32,0.3)" : "#0B1220";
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
      <div className="glass pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-4 gap-y-1 !rounded-full px-3.5 py-1.5 text-[12.5px] text-fg-muted">
        <span className="flex items-center gap-1.5">
          <span className="bg-accent-grad h-3 w-3 rounded-full shadow-[0_2px_6px_-1px_rgba(59,91,253,0.5)]" /> {sizeByWins ? "победитель лотов группы" : "победитель лота"}
        </span>
        {nodes.some((n) => n.loser) && (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border-2 border-dashed border-[#8391A7] bg-paper" /> вечный проигравший
          </span>
        )}
        {nodes.some((n) => !n.loser && !n.isWinner) && (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#B8C1D3]" /> другие участники
          </span>
        )}
      </div>
    </div>
  );
}
