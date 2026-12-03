"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useSettings } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { caseNumber } from "@/lib/cases";
import { fmtInt, fmtPct } from "@/lib/format";
import type { Signal, Tender } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The demo case shown in the hero. Every figure on its card comes from GET /tenders/{id}. */
const DEMO_TENDER = "497687";

/** Seconds. */
const T = { netIn: [0, 0.9], pull: [1.1, 2.7], ignite: [2.3, 3.2], ring: [2.9, 3.6], card: 3.0 } as const;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const span = (t: number, [a, b]: readonly [number, number]) => clamp01((t - a) / (b - a));

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// Cluster centre in the visual, as a fraction of its box (the case card sits to its lower right).
const CLUSTER = { x: 0.34, y: 0.34 };
const CARTEL = [3, 11, 19];

export function Hero() {
  const { mask } = useSettings();
  const reduce = useReducedMotion();
  const health = useQuery({ queryKey: ["health"], queryFn: api.health });
  const tender = useQuery({ queryKey: ["tender", DEMO_TENDER, mask], queryFn: () => api.tender(DEMO_TENDER) });
  const deals = health.data?.deals;
  const dealsK = deals ? `${fmtInt(Math.floor(deals / 1000))} тыс.` : null;

  return (
    <section className="relative w-full overflow-hidden pt-28 sm:pt-32 lg:pt-28">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_78%_40%,rgba(245,158,11,0.07),transparent_70%),radial-gradient(50%_60%_at_10%_80%,rgba(37,99,235,0.08),transparent_70%)]" />
      <div className="relative mx-auto grid max-w-[1320px] items-center gap-6 px-5 sm:px-8 lg:min-h-[min(calc(100svh-112px),780px)] lg:grid-cols-[minmax(0,1.08fr)_minmax(0,600px)] lg:gap-8">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-[680px]"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[13.5px] text-fg-muted backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-amber shadow-[0_0_10px_2px_rgba(245,158,11,0.6)]" />
            ИИ для Комитета по конкуренции · сговор на госзакупках
          </div>
          <h1 className="serif mt-6 text-balance text-[44px] leading-[1.02] sm:text-[60px] xl:text-[68px]">
            Shaffof находит картели на&nbsp;госзакупках <span className="text-fg-muted">— и собирает улики</span>
          </h1>
          <p className="mt-6 max-w-[560px] text-[17px] leading-relaxed text-fg-muted sm:text-[18px]">
            Анализирует ставки, поведение и связи участников торгов{dealsK ? ` на ${dealsK} реальных сделок` : " на реальных сделках"} и
            готовит для следователя досье: что подозрительно, почему и сколько переплатил бюджет.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg">
              <Link href="/alerts">
                Открыть рабочее место <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="bg-white/[0.03] backdrop-blur">
              <a href="#how">Как это работает</a>
            </Button>
          </div>
        </motion.div>

        <div className="relative -mx-5 h-[540px] sm:mx-0 sm:h-[560px] lg:h-[620px]">
          <Network />
          {tender.data && <CaseCard t={tender.data} />}
          {deals != null && (
            <div className="num absolute bottom-2 left-0 hidden text-[12px] text-fg-faint sm:block">
              точки — компании, линии — совместные торги · основа: {fmtInt(deals)} сделок
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

function Network() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rand = rng(11);
    const N = 34;
    // Base positions in unit space, kept away from the card area (lower right).
    const base: { x: number; y: number; r: number; ph: number }[] = [];
    while (base.length < N) {
      const x = 0.05 + rand() * 0.9;
      const y = 0.05 + rand() * 0.88;
      const inCard = x > 0.44 && y > 0.42 && y < 0.92;
      if (inCard && rand() > 0.25) continue;
      if (base.some((b) => Math.hypot(b.x - x, b.y - y) < 0.085)) continue;
      base.push({ x, y, r: 2 + rand() * 1.8, ph: rand() * Math.PI * 2 });
    }
    // Cartel members start scattered, far from the cluster.
    const starts = [
      { x: 0.12, y: 0.12 },
      { x: 0.7, y: 0.14 },
      { x: 0.1, y: 0.68 },
    ];
    CARTEL.forEach((i, k) => Object.assign(base[i], starts[k], { r: 3 }));
    const edges: [number, number][] = [];
    const key = new Set<string>();
    base.forEach((a, i) => {
      base
        .map((b, j) => ({ j, d: Math.hypot(a.x - b.x, a.y - b.y) }))
        .filter((o) => o.j !== i)
        .sort((p, q) => p.d - q.d)
        .slice(0, 2)
        .forEach(({ j }) => {
          const k = i < j ? `${i}-${j}` : `${j}-${i}`;
          if (!key.has(k)) {
            key.add(k);
            edges.push([i, j]);
          }
        });
    });

    let w = 0;
    let h = 0;
    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (t: number, clock: number) => {
      ctx.clearRect(0, 0, w, h);
      const netA = ease(span(t, T.netIn));
      const pull = ease(span(t, T.pull));
      const ignite = ease(span(t, T.ignite));
      const ring = ease(span(t, T.ring));
      const s = Math.min(w, h);
      const cx = CLUSTER.x * w;
      const cy = CLUSTER.y * h;
      const triR = Math.max(26, s * 0.065);

      const pos = base.map((b, i) => {
        const drift = reduce ? 0 : 1;
        let x = b.x * w + Math.sin(clock * 0.5 + b.ph) * 5 * drift;
        let y = b.y * h + Math.cos(clock * 0.42 + b.ph) * 5 * drift;
        const k = CARTEL.indexOf(i);
        if (k >= 0) {
          const ang = -Math.PI / 2 + (k * 2 * Math.PI) / 3 + Math.sin(clock * 0.3) * 0.08 * drift;
          const tx = cx + Math.cos(ang) * triR;
          const ty = cy + Math.sin(ang) * triR;
          x += (tx - x) * pull;
          y += (ty - y) * pull;
        }
        return { x, y };
      });

      // background edges
      ctx.lineWidth = 1;
      for (const [a, b] of edges) {
        const cartelEdge = CARTEL.includes(a) || CARTEL.includes(b);
        ctx.strokeStyle = `rgba(160,178,205,${(cartelEdge ? 0.1 + 0.08 * (1 - ignite) : 0.12) * netA})`;
        ctx.beginPath();
        ctx.moveTo(pos[a].x, pos[a].y);
        ctx.lineTo(pos[b].x, pos[b].y);
        ctx.stroke();
      }

      // detection ring around the cluster
      if (ring > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(245,158,11,${0.45 * ring})`;
        ctx.setLineDash([3, 7]);
        ctx.lineDashOffset = -clock * 8;
        ctx.beginPath();
        ctx.arc(cx, cy, triR * 2 * (0.85 + 0.15 * ring), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        // connector to the case card
        const card = { x: w * 0.47, y: h * 0.49 };
        ctx.save();
        ctx.strokeStyle = `rgba(245,158,11,${0.35 * ring})`;
        ctx.setLineDash([2, 5]);
        ctx.beginPath();
        ctx.moveTo(cx + triR * 1.4, cy + triR * 1.4);
        ctx.lineTo(cx + (card.x - cx) * ring, cy + (card.y - cy) * ring);
        ctx.stroke();
        ctx.restore();
      }

      // cartel edges ignite
      if (ignite > 0) {
        const pulse = reduce ? 1 : 0.85 + 0.15 * Math.sin(clock * 2.2);
        ctx.save();
        ctx.shadowColor = "rgba(245,158,11,0.8)";
        ctx.shadowBlur = 14 * ignite;
        ctx.strokeStyle = `rgba(245,158,11,${0.9 * ignite * pulse})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = pos[CARTEL[k]];
          const b = pos[CARTEL[(k + 1) % 3]];
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(a.x + (b.x - a.x) * ignite, a.y + (b.y - a.y) * ignite);
        }
        ctx.stroke();
        ctx.restore();
      }

      // nodes
      base.forEach((b, i) => {
        const p = pos[i];
        const k = CARTEL.indexOf(i);
        if (k >= 0) {
          const heat = Math.max(pull * 0.5, ignite);
          if (heat > 0) {
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 22);
            g.addColorStop(0, `rgba(245,158,11,${0.35 * heat})`);
            g.addColorStop(1, "rgba(245,158,11,0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = heat > 0.5 ? "#f59e0b" : `rgba(232,238,247,${0.85 * netA})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.5 + 2.5 * heat, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#060b16";
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(160,178,205,${0.55 * netA})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, b.r, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    };

    layout();
    let raf = 0;
    let t0 = 0;
    let visible = true;
    // One loop at most; it parks while the hero is off screen.
    const frame = (now: number) => {
      if (!t0) t0 = now;
      const clock = (now - t0) / 1000;
      draw(clock, clock);
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !reduce && !raf) raf = requestAnimationFrame(frame);
    });
    if (reduce) draw(10, 0);
    else {
      io.observe(cv);
      raf = requestAnimationFrame(frame);
    }
    const onResize = () => {
      layout();
      if (reduce) draw(10, 0);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}

/* -------------------------------------------------------------------------- */

const LINE: Record<string, (s: Signal) => string | null> = {
  low_bid_spread: (s) => (typeof s.evidence.cv === "number" ? `ставки отличаются на ${fmtPct(s.evidence.cv, 1)}` : null),
  rotation_in_group: (s) =>
    typeof s.evidence.rotation === "number" ? `ротация побед в группе ${fmtPct(s.evidence.rotation, 0)}` : null,
  near_start_price: (s) =>
    typeof s.evidence.winner_to_start === "number" ? `цена ${fmtPct(s.evidence.winner_to_start, 1)} от стартовой` : null,
  fast_submissions: (s) =>
    typeof s.evidence.min_gap_minutes === "number" ? `заявки с разницей ${Math.round(s.evidence.min_gap_minutes)} мин` : null,
  customer_lock: (s) =>
    typeof s.evidence.group_lots === "number" && typeof s.evidence.customer_lots === "number"
      ? `группа выиграла ${s.evidence.group_lots} из ${s.evidence.customer_lots} лотов заказчика`
      : null,
  equal_prices: (s) =>
    typeof s.evidence.min_price_diff === "number" ? `цены совпадают до ${fmtPct(s.evidence.min_price_diff, 2)}` : null,
  equal_scores: (s) => (s.evidence.same_price ? "одинаковые балл и цена" : "одинаковые баллы"),
};
const ORDER = ["low_bid_spread", "customer_lock", "rotation_in_group", "near_start_price", "equal_scores", "equal_prices", "fast_submissions"];
const LAYER_TAG: Record<string, string> = { bids: "A", behavior: "B", graph: "C", documents: "D" };

function CaseCard({ t }: { t: Tender }) {
  const reduce = useReducedMotion();
  const lines = [...t.signals]
    .sort((a, b) => ORDER.indexOf(a.code) - ORDER.indexOf(b.code))
    .map((s) => ({ s, text: LINE[s.code]?.(s) }))
    .filter((x): x is { s: Signal; text: string } => !!x.text)
    .slice(0, 3);
  const d = (k: number) => (reduce ? 0 : T.card + k);
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: d(0), duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="glass !absolute bottom-4 right-4 w-[300px] sm:bottom-10 !rounded-2xl p-5 sm:right-0 sm:w-[330px] lg:left-[47%] lg:right-auto lg:top-[49%] lg:bottom-auto"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="num text-[13px] text-fg-faint">Дело {caseNumber(t.tender_id, t.date)}</div>
        <span className="num rounded-md bg-risk-high/15 px-2 py-0.5 text-[13px] font-medium text-risk-high">
          риск {t.risk}
        </span>
      </div>
      <div className="mt-1.5 text-[16px] font-medium text-fg">{t.category}</div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-amber to-risk-high"
          initial={reduce ? false : { width: 0 }}
          animate={{ width: `${t.risk}%` }}
          transition={{ delay: d(0.3), duration: 1, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
      <ul className="mt-4 space-y-2.5">
        {lines.map(({ s, text }, i) => (
          <motion.li
            key={s.code}
            initial={reduce ? false : { opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: d(0.6 + i * 0.45), duration: 0.45 }}
            className="flex items-center gap-2.5 text-[14px] text-fg"
          >
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-amber/15 text-amber">
              <Check className="h-3 w-3" strokeWidth={3} />
            </span>
            <span className="min-w-0 flex-1">{text}</span>
            <span className="num text-[12px] text-fg-faint">
              {LAYER_TAG[s.layer]} · +{s.points}
            </span>
          </motion.li>
        ))}
      </ul>
      <Link
        href={`/tenders/${t.tender_id}`}
        className={cn(
          "group mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[13.5px] text-fg-muted transition-colors hover:text-fg",
        )}
      >
        Открыть дело и досье
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </motion.div>
  );
}
