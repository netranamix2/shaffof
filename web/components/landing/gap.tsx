"use client";

import { Clock3, Handshake, Landmark, Layers3, Repeat, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Reveal } from "@/components/fx/reveal";

const ACCENT = "#1D4ED8";
const INK_SOFT = "#CBD5E1";
const INK_FAINT = "#64748B";

/** Two panels side by side: the state AI module (start price only) vs Shaffof (the bidders). */
export function GapCompare() {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <Reveal className="glass-card muted flex flex-col p-6 sm:p-8">
        <div className="flex items-center gap-2.5 text-[13.5px] text-fg-faint">
          <Landmark className="h-4 w-4" strokeWidth={1.6} />
          ИИ-модуль на госзакупках · с 1 марта 2026
        </div>
        <h3 className="mt-3 text-[24px] font-medium tracking-[-0.01em] text-fg">Проверяет только стартовую цену заказчика</h3>
        <p className="mt-3 text-[15px] leading-relaxed text-fg-muted">
          Помечает лот, если стартовая цена выше рынка на 10% или ниже на 20%.
        </p>
        <ul className="mt-6 space-y-2.5 text-[15px] text-fg-muted">
          {["кто участвовал в торгах", "как близко друг к другу ставки", "кто выигрывает у этого заказчика", "когда поданы заявки"].map((x) => (
            <li key={x} className="flex items-center gap-2.5">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-surface-2 text-fg-faint ring-1 ring-inset ring-line-strong">
                <X className="h-3 w-3" strokeWidth={2.5} />
              </span>
              не видит, {x}
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal delay={0.1} className="glass-card p-6 sm:p-8">
        <div className="flex items-center gap-2.5 text-[13.5px] font-medium text-amber">
          <span className="h-1.5 w-1.5 rounded-full bg-amber" />
          Shaffof
        </div>
        <h3 className="mt-3 text-[24px] font-medium tracking-[-0.01em] text-fg">Проверяет участников торгов</h3>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Check icon={Layers3} title="Ставки «для вида»" text="прикрывающие чуть выше победителя">
            <CoverLadder />
          </Check>
          <Check icon={Repeat} title="Ротация побед" text="одни и те же выигрывают по очереди">
            <RotationDots />
          </Check>
          <Check icon={Handshake} title="Пара «заказчик — поставщик»" text="раз за разом почти по стартовой">
            <PairLink />
          </Check>
          <Check icon={Clock3} title="Минуты между заявками" text="«конкуренты» подают почти одновременно">
            <Minutes />
          </Check>
        </div>
      </Reveal>
    </div>
  );
}

function Check({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-4">
      <div className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber/10 text-amber">
          <Icon className="h-4 w-4" strokeWidth={1.8} />
        </span>
        <span className="text-[15px] font-medium text-fg">{title}</span>
      </div>
      <div className="mt-3 h-14">{children}</div>
      <div className="mt-2 text-[13.5px] text-fg-muted">{text}</div>
    </div>
  );
}

const inView = { once: true, amount: 0.6 } as const;

function CoverLadder() {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 200 56" className="h-full w-full" aria-hidden="true">
      {[0.62, 0.66, 0.69].map((w, i) => (
        <motion.rect
          key={i}
          x="0"
          y={4 + i * 17}
          height="12"
          rx="3"
          fill={i === 0 ? ACCENT : INK_SOFT}
          initial={reduce ? false : { width: 0 }}
          whileInView={{ width: w * 200 }}
          viewport={inView}
          transition={{ duration: 0.9, delay: 0.15 * i, ease: [0.16, 1, 0.3, 1] }}
        />
      ))}
      <line x1="196" x2="196" y1="0" y2="56" stroke={INK_FAINT} strokeDasharray="2 3" />
    </svg>
  );
}

function RotationDots() {
  const reduce = useReducedMotion();
  const wins = [0, 1, 2, 0, 1, 2, 0, 1];
  return (
    <svg viewBox="0 0 200 56" className="h-full w-full" aria-hidden="true">
      {[0, 1, 2].map((r) => (
        <line key={r} x1="0" x2="200" y1={9 + r * 19} y2={9 + r * 19} stroke="#E3E6EB" />
      ))}
      <motion.polyline
        points={wins.map((r, i) => `${12 + i * 25},${9 + r * 19}`).join(" ")}
        fill="none"
        stroke="rgba(29,78,216,0.5)"
        strokeWidth="1.3"
        initial={reduce ? false : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={inView}
        transition={{ duration: 1.4, ease: "easeInOut" }}
      />
      {wins.map((r, i) => (
        <motion.circle
          key={i}
          cx={12 + i * 25}
          cy={9 + r * 19}
          r="4"
          fill={ACCENT}
          initial={reduce ? false : { scale: 0 }}
          whileInView={{ scale: 1 }}
          viewport={inView}
          transition={{ delay: 0.15 * i, type: "spring", stiffness: 300, damping: 16 }}
        />
      ))}
    </svg>
  );
}

function PairLink() {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 200 56" className="h-full w-full" aria-hidden="true">
      {[-10, -4, 2, 8].map((dy, i) => (
        <motion.path
          key={i}
          d={`M30 28 Q100 ${28 + dy * 2.4} 170 28`}
          fill="none"
          stroke="rgba(29,78,216,0.45)"
          strokeWidth="1.3"
          initial={reduce ? false : { pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={inView}
          transition={{ duration: 0.8, delay: 0.2 * i }}
        />
      ))}
      <circle cx="30" cy="28" r="9" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.4" />
      <circle cx="170" cy="28" r="9" fill={ACCENT} />
      <text x="30" y="31.5" fontSize="9" fill="#0F172A" textAnchor="middle">З</text>
      <text x="170" y="31.5" fontSize="9" fill="#FFFFFF" textAnchor="middle">П</text>
    </svg>
  );
}

function Minutes() {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 200 56" className="h-full w-full" aria-hidden="true">
      <line x1="0" x2="200" y1="34" y2="34" stroke={INK_SOFT} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <line key={i} x1={i * 33} x2={i * 33} y1="30" y2="38" stroke={INK_SOFT} />
      ))}
      {[118, 124, 131].map((x, i) => (
        <motion.circle
          key={i}
          cx={x}
          cy="34"
          r="5"
          fill={ACCENT}
          stroke="#FFFFFF"
          strokeWidth="1.5"
          initial={reduce ? false : { y: -24, opacity: 0 }}
          whileInView={{ y: 0, opacity: 1 }}
          viewport={inView}
          transition={{ delay: 0.2 + i * 0.2, type: "spring", stiffness: 200, damping: 14 }}
        />
      ))}
      <text x="124" y="54" fontSize="9" fill={INK_FAINT} textAnchor="middle" className="num">минуты</text>
      <text x="30" y="54" fontSize="9" fill={INK_FAINT} textAnchor="middle" className="num">срок подачи</text>
    </svg>
  );
}
