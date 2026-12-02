"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { fmtInt } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Seconds. Everything runs on wall-clock time (no lag smoothing) and ends before 5 s. */
const T = {
  gridIn: [0, 0.6],
  beam: [0.35, 2.15],
  gather: [2.2, 3.3],
  threads: [2.5, 3.5],
  text: 3.1,
  end: 3.9,
} as const;
const GROUP = 7;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const span = (t: number, [a, b]: readonly [number, number]) => clamp01((t - a) / (b - a));

/** Deterministic pseudo-random so the group looks the same on every load. */
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

/**
 * Hero: the market as a dense field of faint dots (one dot ≈ N real deals). A scanning beam
 * sweeps across; a handful of dots ignite amber as it passes, then threads pull them into
 * a group. Then the headline.
 */
export function Hero() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [dots, setDots] = useState(0);
  const health = useQuery({ queryKey: ["health"], queryFn: api.health });

  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let gx: number[] = [];
    let gy: number[] = [];
    let group: { i: number; x0: number; y0: number; x1: number; y1: number }[] = [];
    let cx = 0;
    let cy = 0;

    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mobile = w < 768;
      const step = mobile ? 11 : 13;
      gx = [];
      gy = [];
      for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) {
        gx.push(x);
        gy.push(y);
      }
      setDots(gx.length);
      const cols = Math.ceil((w - step / 2) / step);
      cx = w * (mobile ? 0.62 : 0.72);
      cy = h * (mobile ? 0.26 : 0.46);
      const spread = mobile ? Math.min(w, h) * 0.3 : Math.min(w, h) * 0.34;
      const ringR = mobile ? 30 : 46;
      const rand = rng(7);
      const used = new Set<number>();
      group = [];
      for (let k = 0; k < GROUP; k++) {
        const a = rand() * Math.PI * 2;
        const r = spread * (0.45 + rand() * 0.55);
        const px = Math.min(w - step, Math.max(step, cx + Math.cos(a) * r * 1.4));
        const py = Math.min(h - step, Math.max(step, cy + Math.sin(a) * r));
        let i = Math.round((py - step / 2) / step) * cols + Math.round((px - step / 2) / step);
        while (used.has(i)) i++;
        used.add(i);
        const ang = (k / GROUP) * Math.PI * 2 - Math.PI / 2;
        group.push({ i, x0: gx[i], y0: gy[i], x1: cx + Math.cos(ang) * ringR, y1: cy + Math.sin(ang) * ringR });
      }
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const gridA = ease(span(t, T.gridIn));
      const beamP = span(t, T.beam);
      const beamX = -80 + beamP * (w + 160);
      const gather = ease(span(t, T.gather));
      const threads = ease(span(t, T.threads));
      const groupIdx = new Set(group.map((g) => g.i));

      // field
      ctx.fillStyle = `rgba(141,155,179,${0.2 * gridA})`;
      for (let i = 0; i < gx.length; i++) {
        if (groupIdx.has(i)) continue;
        const near = beamP > 0 && beamP < 1 ? Math.max(0, 1 - Math.abs(gx[i] - beamX) / 70) : 0;
        if (near > 0) {
          ctx.fillStyle = `rgba(200,212,230,${0.2 * gridA + 0.45 * near})`;
          ctx.fillRect(gx[i] - 0.75, gy[i] - 0.75, 1.5, 1.5);
          ctx.fillStyle = `rgba(141,155,179,${0.2 * gridA})`;
        } else {
          ctx.fillRect(gx[i] - 0.75, gy[i] - 0.75, 1.5, 1.5);
        }
      }

      // beam
      if (beamP > 0 && beamP < 1) {
        const g = ctx.createLinearGradient(beamX - 120, 0, beamX + 4, 0);
        g.addColorStop(0, "rgba(232,238,247,0)");
        g.addColorStop(1, "rgba(232,238,247,0.07)");
        ctx.fillStyle = g;
        ctx.fillRect(beamX - 120, 0, 124, h);
        ctx.fillStyle = "rgba(232,238,247,0.35)";
        ctx.fillRect(beamX, 0, 1, h);
      }

      // group: ignite when the beam passes, then gather
      const pos = group.map((g) => ({
        x: g.x0 + (g.x1 - g.x0) * gather,
        y: g.y0 + (g.y1 - g.y0) * gather,
        lit: t >= T.beam[1] || beamX >= g.x0 ? 1 : 0,
      }));
      if (threads > 0) {
        ctx.strokeStyle = `rgba(245,158,11,${0.55 * threads})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k < pos.length; k++) {
          for (const d of [1, 3]) {
            const a = pos[k];
            const b = pos[(k + d) % pos.length];
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(a.x + (b.x - a.x) * threads, a.y + (b.y - a.y) * threads);
          }
        }
        ctx.stroke();
      }
      for (const p of pos) {
        if (p.lit) {
          ctx.fillStyle = "rgba(245,158,11,0.16)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(141,155,179,${0.2 * gridA})`;
          ctx.fillRect(p.x - 0.75, p.y - 0.75, 1.5, 1.5);
        }
      }
    };

    layout();
    let raf = 0;
    let t0 = 0;
    let done = reduce;
    let textShown = false;
    const showText = () => {
      if (!textShown) {
        textShown = true;
        setReady(true);
      }
    };
    if (reduce) {
      draw(T.end);
      showText();
    } else {
      const frame = (now: number) => {
        if (!t0) t0 = now;
        const t = (now - t0) / 1000;
        draw(Math.min(t, T.end));
        if (t >= T.text) showText();
        if (t < T.end) raf = requestAnimationFrame(frame);
        else done = true;
      };
      raf = requestAnimationFrame(frame);
    }
    // A hidden tab never runs rAF: make sure the final state still appears on time.
    const fallback = window.setTimeout(() => {
      if (!done) {
        cancelAnimationFrame(raf);
        done = true;
        draw(T.end);
      }
      showText();
    }, (T.end + 0.6) * 1000);

    const onResize = () => {
      layout();
      draw(done ? T.end : (performance.now() - t0) / 1000);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(fallback);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const deals = health.data?.deals;
  const perDot = deals && dots ? Math.max(1, Math.round(deals / dots)) : null;

  return (
    <section className="relative h-[100svh] min-h-[640px] w-full overflow-hidden">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {/* keep the headline readable over the field */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_70%_at_15%_75%,rgba(6,11,22,0.85),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#060B16]" />

      {deals != null && (
        <div className="num pointer-events-none absolute right-5 top-[124px] text-right text-[13px] text-fg-faint sm:right-8 sm:top-24">
          <span className="text-fg-muted">{fmtInt(deals)} сделок</span>
          {perDot && <span className="block">одна точка ≈ {fmtInt(perDot)}</span>}
        </div>
      )}

      <div className="relative mx-auto flex h-full max-w-[1320px] flex-col justify-end px-5 pb-[12vh] sm:px-8">
        <div
          className={cn(
            "max-w-[860px] transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)]",
            ready ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
          )}
        >
          <p className="text-[15px] text-fg-muted">Tracer — ИИ-ассистент антикартельного следователя</p>
          <h1 className="serif mt-4 text-[48px] sm:text-[80px] lg:text-[96px]">
            Другие показывают подозрение.
            <br />
            <span className="text-fg-muted">Мы показываем улики.</span>
          </h1>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg">
              <Link href="/alerts">
                Открыть ленту алертов <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="lg">
              <a href="#how">Как это работает</a>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
