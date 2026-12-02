"use client";

import gsap from "gsap";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  heat: number; // 0 = ordinary company, 1 = part of the cartel (amber)
  pinned: boolean;
}
interface Edge {
  a: number;
  b: number;
  lit: number;
}

const LINK_DIST = 130;

/**
 * Hero story in ~4 s: the market drifts (companies as dots) → a few of them pull together
 * into a group → the ties between them light up amber one by one (the evidence) →
 * a scan passes → the headline appears.
 */
export function Hero() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scan = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current!;
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let dots: Dot[] = [];
    let cluster: number[] = [];
    let edges: Edge[] = [];
    let raf = 0;
    let t = 0;

    const center = () =>
      w >= 1024 ? { x: w * 0.72, y: h * 0.5 } : { x: w * 0.5, y: Math.min(h * 0.3, 260) };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = el.clientWidth;
      h = el.clientHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const seed = () => {
      const n = Math.round(Math.min(90, Math.max(36, (w * h) / 16000)));
      dots = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        r: 1.2 + Math.random() * 1.8,
        heat: 0,
        pinned: false,
      }));
      const c = center();
      cluster = dots
        .map((d, i) => ({ i, dist: Math.hypot(d.x - c.x, d.y - c.y) }))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 5)
        .map((o) => o.i);
      // a ring plus two chords: the group bids together on everything
      const pairs: [number, number][] = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 0],
        [0, 2],
        [1, 3],
      ];
      edges = pairs.map(([a, b]) => ({ a: cluster[a], b: cluster[b], lit: 0 }));
    };

    const clusterTargets = () => {
      const c = center();
      const R = w >= 1024 ? 78 : 58;
      return cluster.map((_, k) => {
        const ang = -Math.PI / 2 + (k * 2 * Math.PI) / cluster.length;
        return { x: c.x + R * Math.cos(ang), y: c.y + R * Math.sin(ang) };
      });
    };

    const draw = () => {
      t += 1;
      ctx.clearRect(0, 0, w, h);
      // drift
      for (const d of dots) {
        if (!d.pinned) {
          d.x += d.vx;
          d.y += d.vy;
          if (d.x < -20) d.x = w + 20;
          if (d.x > w + 20) d.x = -20;
          if (d.y < -20) d.y = h + 20;
          if (d.y > h + 20) d.y = -20;
        }
      }
      // faint market ties
      ctx.lineWidth = 0.6;
      for (let i = 0; i < dots.length; i++) {
        for (let j = i + 1; j < dots.length; j++) {
          const a = dots[i];
          const b = dots[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < LINK_DIST) {
            ctx.strokeStyle = `rgba(148,180,220,${0.07 * (1 - dist / LINK_DIST)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      // evidence ties (amber), lit one by one
      for (const e of edges) {
        if (e.lit <= 0) continue;
        const a = dots[e.a];
        const b = dots[e.b];
        ctx.save();
        ctx.shadowColor = "rgba(245,158,11,0.9)";
        ctx.shadowBlur = 12;
        ctx.strokeStyle = `rgba(245,158,11,${0.85 * e.lit})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x + (b.x - a.x) * e.lit, a.y + (b.y - a.y) * e.lit);
        ctx.stroke();
        ctx.restore();
      }
      // dots
      for (const d of dots) {
        const breathe = d.pinned ? 1 + Math.sin(t / 40 + d.x) * 0.12 : 1;
        if (d.heat > 0) {
          ctx.save();
          ctx.shadowColor = `rgba(245,158,11,${0.9 * d.heat})`;
          ctx.shadowBlur = 18 * d.heat;
          ctx.fillStyle = `rgba(245,158,11,${0.35 + 0.65 * d.heat})`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, (d.r + 2.2 * d.heat) * breathe, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = "rgba(190,210,235,0.55)";
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };

    resize();
    seed();

    const textEls = el.querySelectorAll("[data-hero]");
    const targets = clusterTargets();

    if (reduce) {
      cluster.forEach((i, k) => Object.assign(dots[i], targets[k], { pinned: true, heat: 1 }));
      edges.forEach((e) => (e.lit = 1));
      gsap.set(textEls, { opacity: 1, y: 0, filter: "blur(0px)" });
      gsap.set(tag.current, { opacity: 1 });
      dots.forEach((d) => {
        d.vx = 0;
        d.vy = 0;
      });
      draw();
      cancelAnimationFrame(raf);
      return;
    }

    // Keep the story on wall-clock time even when frames are throttled (slow device, background tab).
    gsap.ticker.lagSmoothing(0);
    gsap.set(textEls, { y: 24 });
    gsap.set(tag.current, { y: 8 });
    draw();
    const tl = gsap.timeline({ delay: 1.6 });
    // 1. the group pulls together
    cluster.forEach((i, k) => {
      dots[i].pinned = true;
      tl.to(dots[i], { x: targets[k].x, y: targets[k].y, duration: 1.5, ease: "power3.inOut" }, k * 0.07);
      tl.to(dots[i], { heat: 1, duration: 0.9, ease: "power2.out" }, 0.9 + k * 0.07);
    });
    // 2. ties light up one after another
    tl.to(edges, { lit: 1, duration: 0.45, ease: "power2.out", stagger: 0.18 }, 1.5);
    tl.to(tag.current, { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }, 2.6);
    // 3. a soft scan line passes over the scene
    tl.fromTo(
      scan.current,
      { top: "-8%", opacity: 0 },
      { top: "108%", opacity: 1, duration: 1.3, ease: "power1.inOut" },
      2.4,
    );
    tl.to(scan.current, { opacity: 0, duration: 0.3 }, 3.5);
    // 4. headline
    tl.to(
      textEls,
      { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.9, ease: "power3.out", stagger: 0.12 },
      2.9,
    );

    const onResize = () => {
      resize();
      const tg = clusterTargets();
      cluster.forEach((i, k) => {
        if (tl.progress() > 0.3) Object.assign(dots[i], tg[k]);
      });
    };
    window.addEventListener("resize", onResize);
    return () => {
      tl.kill();
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <section ref={root} className="relative h-[100svh] min-h-[640px] w-full overflow-hidden">
      <canvas ref={canvas} className="absolute inset-0" aria-hidden="true" />
      <div
        ref={scan}
        className="pointer-events-none absolute inset-x-0 h-24 opacity-0"
        style={{
          background:
            "linear-gradient(180deg, transparent, rgba(45,212,191,0.06) 45%, rgba(245,158,11,0.22) 50%, rgba(45,212,191,0.06) 55%, transparent)",
        }}
        aria-hidden="true"
      />
      <div
        ref={tag}
        className="num pointer-events-none absolute left-[72%] top-[calc(50%+104px)] hidden -translate-x-1/2 rounded-md border border-amber/30 bg-[#140f05]/70 px-2 py-1 text-[11px] text-amber opacity-0 backdrop-blur lg:block"
      >
        группа · выигрывают по очереди
      </div>
      {/* vignette so text stays readable over the field */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_70%_at_20%_60%,rgba(6,11,22,0.75),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#060B16]" />

      <div className="relative mx-auto flex h-full max-w-[1320px] flex-col justify-end px-5 pb-[14vh] sm:px-8 lg:justify-center lg:pb-0">
        <div className="max-w-2xl">
          <div
            data-hero
            className="mb-6 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.22em] text-amber opacity-0 blur-sm"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber shadow-[0_0_10px_2px_rgba(245,158,11,0.7)]" />
            ИИ-ассистент антикартельного следователя
          </div>
          <h1
            data-hero
            className="text-[72px] font-semibold leading-[0.9] tracking-[-0.055em] opacity-0 blur-sm sm:text-[112px] lg:text-[136px]"
          >
            Tracer
          </h1>
          <p
            data-hero
            className="mt-6 max-w-xl text-xl leading-snug tracking-[-0.015em] text-fg-muted opacity-0 blur-sm sm:text-[26px]"
          >
            Другие показывают подозрение. <span className="text-fg">Мы показываем улики.</span>
          </p>
          <div data-hero className="mt-10 flex flex-wrap gap-3 opacity-0 blur-sm">
            <Button asChild variant="glass" size="lg" className="glow-amber !border-amber/50">
              <Link href="/alerts">
                Открыть ленту алертов <ArrowRight className="text-amber" />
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
