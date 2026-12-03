"use client";

import { Clock3, Handshake, Landmark, Layers3, Repeat, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Reveal } from "@/components/fx/reveal";
import { EASE, IL, IllusDefs, Stage, useIllusIds } from "@/components/landing/illus";

/** Two panels side by side: the state AI module (start price only) vs Shaffof (the bidders). */
export function GapCompare() {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <Reveal className="glass-card muted flex flex-col p-6 sm:p-8">
        <div className="flex items-center gap-2.5 text-[13.5px] text-fg-faint">
          <Landmark className="h-4 w-4" strokeWidth={1.75} />
          ИИ-модуль на госзакупках · с 1 марта 2026
        </div>
        <h3 className="mt-3 text-[24px] font-semibold tracking-[-0.025em] text-fg">Проверяет только стартовую цену заказчика</h3>
        <p className="prose-w mt-3 text-[15.5px] leading-relaxed text-fg-muted">
          Помечает лот, если стартовая цена выше рынка на 10% или ниже на 20%.
        </p>
        <ul className="mt-6 space-y-2.5 text-[15px] text-fg-muted">
          {["кто участвовал в торгах", "как близко друг к другу ставки", "кто выигрывает у этого заказчика", "когда поданы заявки"].map((x) => (
            <li key={x} className="flex items-center gap-2.5">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-paper text-fg-faint ring-1 ring-inset ring-line-strong">
                <X className="h-3 w-3" strokeWidth={2.5} />
              </span>
              не видит, {x}
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal delay={0.1} className="glass-card p-6 sm:p-8">
        <div className="flex items-center gap-2.5 text-[13.5px] font-medium text-amber">
          <span className="bg-accent-grad h-1.5 w-1.5 rounded-full" />
          Shaffof
        </div>
        <h3 className="mt-3 text-[24px] font-semibold tracking-[-0.025em] text-fg">Проверяет участников торгов</h3>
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
    <div className="lift rounded-2xl border border-line bg-paper p-4 shadow-[0_1px_2px_rgba(16,24,64,0.04)]">
      <div className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-amber/[0.08] text-amber">
          <Icon className="h-4 w-4" strokeWidth={1.9} />
        </span>
        <span className="text-[15px] font-medium text-fg">{title}</span>
      </div>
      <Stage className="mt-3 h-[76px] px-3 py-2.5">{children}</Stage>
      <div className="mt-2.5 text-[13.5px] text-fg-muted">{text}</div>
    </div>
  );
}

const inView = { once: true, amount: 0.6 } as const;

/** Winner bar (accent) just under two cover bids (grey), all under the start price. */
function CoverLadder() {
  const reduce = useReducedMotion();
  const ids = useIllusIds();
  return (
    <svg viewBox="0 0 200 56" className="h-full w-full" aria-hidden="true">
      <IllusDefs ids={ids} />
      {[0.8, 0.86, 0.9].map((w, i) => (
        <g key={i}>
          <rect x="0" y={3 + i * 18} width="180" height="12" rx="6" fill="#EEF1F7" />
          <motion.rect
            x="0"
            y={3 + i * 18}
            height="12"
            rx="6"
            fill={i === 0 ? ids.fill("grad") : IL.ctx}
            filter={i === 0 ? ids.filter : undefined}
            initial={reduce ? false : { width: 12 }}
            whileInView={{ width: w * 180 }}
            viewport={inView}
            transition={{ duration: 0.9, delay: 0.12 * i, ease: EASE }}
          />
        </g>
      ))}
      <line x1="190" x2="190" y1="2" y2="54" stroke={IL.muted} strokeWidth={IL.sw} strokeLinecap="round" strokeDasharray="0.1 5" />
    </svg>
  );
}

/** Three lanes; the win jumps between them in turn. Line draws, then dots pop in sequence. */
function RotationDots() {
  const reduce = useReducedMotion();
  const ids = useIllusIds();
  const wins = [0, 1, 2, 0, 1, 2, 0, 1];
  const x = (i: number) => 12 + i * 25;
  const y = (r: number) => 9 + r * 19;
  return (
    <svg viewBox="0 0 200 56" className="h-full w-full overflow-visible" aria-hidden="true">
      <IllusDefs ids={ids} />
      {[0, 1, 2].map((r) => (
        <line key={r} x1="4" x2="196" y1={y(r)} y2={y(r)} stroke="#E6E9F2" strokeWidth={IL.sw} strokeLinecap="round" />
      ))}
      <motion.polyline
        points={wins.map((r, i) => `${x(i)},${y(r)}`).join(" ")}
        fill="none"
        stroke={ids.fill("grad")}
        strokeOpacity="0.55"
        strokeWidth={IL.sw}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduce ? false : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={inView}
        transition={{ duration: 1.2, ease: "easeInOut" }}
      />
      {wins.map((r, i) => (
        <motion.circle
          key={i}
          cx={x(i)}
          cy={y(r)}
          r="4.5"
          fill={ids.fill("gradV")}
          stroke={IL.paper}
          strokeWidth={IL.sw}
          filter={ids.filter}
          initial={reduce ? false : { scale: 0 }}
          whileInView={{ scale: 1 }}
          viewport={inView}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
          transition={{ delay: 0.15 + 0.13 * i, duration: 0.35, ease: EASE }}
        />
      ))}
    </svg>
  );
}

/** Customer (outline) and supplier (accent) tied by repeated deals: arcs draw one after another. */
function PairLink() {
  const reduce = useReducedMotion();
  const ids = useIllusIds();
  return (
    <svg viewBox="0 0 200 56" className="h-full w-full overflow-visible" aria-hidden="true">
      <IllusDefs ids={ids} />
      {[-11, -5, 1, 7].map((dy, i) => (
        <motion.path
          key={i}
          d={`M36 28 Q100 ${28 + dy * 2.2} 164 28`}
          fill="none"
          stroke={ids.fill("grad")}
          strokeOpacity={0.35 + i * 0.15}
          strokeWidth={IL.sw}
          strokeLinecap="round"
          initial={reduce ? false : { pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={inView}
          transition={{ duration: 0.7, delay: 0.18 * i, ease: EASE }}
        />
      ))}
      <circle cx="28" cy="28" r="11" fill={IL.paper} stroke={IL.ctxLine} strokeWidth={IL.sw} />
      <text x="28" y="31.5" fontSize="10" fontWeight="600" fill={IL.ink} textAnchor="middle">
        З
      </text>
      <motion.g
        initial={reduce ? false : { scale: 0.6, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 1 }}
        viewport={inView}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
        transition={{ delay: 0.75, duration: 0.35, ease: EASE }}
      >
        <circle cx="172" cy="28" r="11" fill={ids.fill("gradV")} filter={ids.filter} />
        <text x="172" y="31.5" fontSize="10" fontWeight="600" fill={IL.paper} textAnchor="middle">
          П
        </text>
      </motion.g>
    </svg>
  );
}

/** A long submission window; three «competitors» land within minutes of each other. */
function Minutes() {
  const reduce = useReducedMotion();
  const ids = useIllusIds();
  return (
    <svg viewBox="0 0 200 56" className="h-full w-full overflow-visible" aria-hidden="true">
      <IllusDefs ids={ids} />
      <line x1="4" x2="196" y1="30" y2="30" stroke={IL.ctxLine} strokeWidth={IL.sw} strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <line key={i} x1={4 + i * 32} x2={4 + i * 32} y1="26" y2="34" stroke={IL.ctxLine} strokeWidth={IL.sw} strokeLinecap="round" />
      ))}
      <motion.rect
        x="108"
        y="20"
        width="36"
        height="20"
        rx="10"
        fill="rgba(59,91,253,0.08)"
        stroke={ids.fill("grad")}
        strokeOpacity="0.5"
        strokeWidth="1.5"
        initial={reduce ? false : { opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={inView}
        transition={{ delay: 0.9, duration: 0.4 }}
      />
      {[117, 126, 135].map((x, i) => (
        <motion.circle
          key={i}
          cx={x}
          cy="30"
          r="4.5"
          fill={ids.fill("gradV")}
          stroke={IL.paper}
          strokeWidth={IL.sw}
          filter={ids.filter}
          initial={reduce ? false : { y: -18, opacity: 0 }}
          whileInView={{ y: 0, opacity: 1 }}
          viewport={inView}
          transition={{ delay: 0.2 + i * 0.18, duration: 0.45, ease: EASE }}
        />
      ))}
      <text x="126" y="53" fontSize="9" fill={IL.a1} fontWeight="500" textAnchor="middle">
        минуты
      </text>
      <text x="36" y="53" fontSize="9" fill={IL.muted} textAnchor="middle">
        срок подачи
      </text>
    </svg>
  );
}
