"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, ChevronDown, CircleHelp, ExternalLink, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { CountUp } from "@/components/fx/count-up";
import { Reveal } from "@/components/fx/reveal";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox, Loading } from "@/components/query-state";
import { LAYER_ICON, RiskRing } from "@/components/risk";
import { BidLadder } from "@/components/tender/bid-ladder";
import { DossierButton } from "@/components/tender/dossier-button";
import { MiniGroup } from "@/components/tender/mini-group";
import { Overpay } from "@/components/tender/overpay";
import { SubmissionTimeline } from "@/components/tender/submission-timeline";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { fmtDate, fmtDateTime, fmtInt, fmtMoney, fmtNum, fmtPct } from "@/lib/format";
import type { I18nKey } from "@/lib/i18n";
import { EVIDENCE_LABELS, LAYERS, signalLabel } from "@/lib/labels";
import type { Signal, Tender, Verdict } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Submissions closer than this to the previous one are highlighted. */
const FAST_SUBMISSION_MIN = 30;
const EASE = [0.16, 1, 0.3, 1] as const;
/** Timing of the "case unfolds" sequence: ring → layers ignite → evidence laid out. */
const LAYER_DELAY = 0.55;
const LAYER_STEP = 0.22;
const SIGNAL_DELAY = LAYER_DELAY + 4 * LAYER_STEP + 0.1;

export default function TenderPage() {
  const { id } = useParams<{ id: string }>();
  const { t, mask } = useSettings();
  const q = useQuery({ queryKey: ["tender", id, mask], queryFn: () => api.tender(id) });

  return (
    <PageShell className="space-y-6">
      <Link
        href="/alerts"
        className="group inline-flex items-center gap-2 text-sm text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4 stroke-[1.5] transition-transform group-hover:-translate-x-0.5" />
        {t("back.alerts").replace("← ", "")}
      </Link>
      {q.isLoading ? <Loading rows={6} /> : q.error ? <ErrorBox error={q.error} /> : <TenderView tender={q.data!} />}
    </PageShell>
  );
}

function TenderView({ tender: d }: { tender: Tender }) {
  const { t } = useSettings();
  const reduce = useReducedMotion();
  const winner = d.bids.find((b) => b.is_winner);
  const totalPoints = d.signals.reduce((s, x) => s + x.points, 0);
  const ofStart = d.contract_price / d.start_price;

  return (
    <>
      {/* Header */}
      <Card className="overflow-hidden p-5 sm:p-7">
        {d.level === "high" && (
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(239,68,68,0.16),transparent_65%)]" />
        )}
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="num flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-fg-muted">
              <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-fg">
                {t("tender.lot")} № {d.tender_id}
              </span>
              <span>{fmtDate(d.date)}</span>
              <span className="text-fg-faint">/</span>
              <span className="font-sans">{d.region}</span>
              <span className="text-fg-faint">/</span>
              <span className="font-sans">
                {d.method}, {d.financing}
              </span>
              <a
                href={d.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-sans transition-colors hover:text-amber"
              >
                {d.portal} <ExternalLink className="h-3 w-3 stroke-[1.5]" />
              </a>
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.035em] sm:text-[44px] sm:leading-[1.05]">{d.category}</h1>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <span>
                <span className="text-fg-faint">{t("col.customer")} </span>
                <span className="text-fg">{d.customer.name}</span>
              </span>
              {winner && (
                <span>
                  <span className="text-fg-faint">{t("col.winner")} </span>
                  <Link
                    href={`/companies/${encodeURIComponent(winner.company.key)}`}
                    className="text-amber underline-offset-4 hover:underline"
                  >
                    {winner.company.name}
                  </Link>
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 sm:gap-8 lg:border-l lg:border-white/[0.07] lg:pl-8">
            <Stat label={t("tender.startPrice")} value={fmtMoney(d.start_price)} sub={fmtInt(d.start_price)} />
            <Stat label={t("tender.contractPrice")} value={fmtMoney(d.contract_price)} sub={fmtInt(d.contract_price)} />
            <Stat
              label="От стартовой"
              value={<CountUp value={ofStart} format={(n) => fmtPct(n)} />}
              sub={`участников: ${d.bids.length}`}
              hot={ofStart > d.category_norms.median_winner_to_start}
            />
          </div>
          <div className="flex justify-center lg:pl-2">
            <RiskRing level={d.level} risk={d.risk} />
          </div>
        </div>
      </Card>

      {/* Layers ignite one after another */}
      <section>
        <SectionTitle>{t("tender.layers")}</SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {LAYERS.map(({ id, letter }, i) => {
            const on = d.layers.includes(id);
            const Icon = LAYER_ICON[id];
            const sigs = d.signals.filter((s) => s.layer === id);
            const pts = sigs.reduce((s, x) => s + x.points, 0);
            const delay = reduce ? 0 : LAYER_DELAY + i * LAYER_STEP;
            return (
              <motion.div
                key={id}
                className="glass relative overflow-hidden p-4"
                initial={reduce ? false : { opacity: 0.35 }}
                animate={{ opacity: on ? 1 : 0.55 }}
                transition={{ duration: 0.5, delay }}
              >
                {on && (
                  <motion.div
                    className="pointer-events-none absolute inset-0 rounded-[inherit]"
                    initial={reduce ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6, delay }}
                    style={{
                      boxShadow:
                        "inset 0 0 0 1px rgba(245,158,11,0.45), inset 0 0 32px -10px rgba(245,158,11,0.5), 0 0 30px -12px rgba(245,158,11,0.6)",
                      background: "radial-gradient(120% 80% at 0% 0%, rgba(245,158,11,0.12), transparent 60%)",
                    }}
                  />
                )}
                <div className="relative flex items-center gap-3">
                  <motion.span
                    className={cn(
                      "num flex h-10 w-10 items-center justify-center rounded-xl text-lg font-semibold",
                      on ? "bg-amber text-[#1a1205]" : "border border-white/10 text-fg-faint",
                    )}
                    initial={reduce || !on ? false : { scale: 0.6, filter: "brightness(0.4)" }}
                    animate={{ scale: 1, filter: "brightness(1)" }}
                    transition={{ type: "spring", stiffness: 320, damping: 14, delay }}
                    style={on ? { boxShadow: "0 0 22px -2px rgba(245,158,11,0.75)" } : undefined}
                  >
                    {letter}
                  </motion.span>
                  <div className="min-w-0">
                    <div className={cn("flex items-center gap-1.5 text-sm font-medium", !on && "text-fg-muted")}>
                      <Icon className="h-3.5 w-3.5 stroke-[1.5]" /> {t(`layer.${id}` as I18nKey)}
                    </div>
                    <div className={cn("num mt-0.5 text-[11px]", on ? "text-amber/90" : "text-fg-faint")}>
                      {on ? (sigs.length ? `${sigs.length} сигн. · +${pts}` : "сработал") : "не сработал"}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          {/* Signals: evidence laid on the desk one by one */}
          <Card>
            <CardHeader className="flex-row items-baseline justify-between">
              <CardTitle>{t("tender.signals")}</CardTitle>
              <span className="num text-[12px] text-fg-muted">
                Σ <span className="text-amber">+{totalPoints}</span>
              </span>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {d.signals.length === 0 && <div className="text-sm text-fg-muted">Сигналов нет</div>}
              {[...d.signals]
                .sort((a, b) => b.points - a.points)
                .map((s, i) => (
                  <motion.div
                    key={`${s.code}-${i}`}
                    initial={reduce ? false : { opacity: 0, y: -16, rotate: i % 2 ? 1.2 : -1.2, scale: 1.03 }}
                    animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 210, damping: 20, delay: reduce ? 0 : SIGNAL_DELAY + i * 0.22 }}
                  >
                    <SignalRow signal={s} tenderId={d.tender_id} />
                  </motion.div>
                ))}
            </CardContent>
          </Card>

          {/* Bids */}
          <Reveal>
            <Card id="bids" className="scroll-mt-28">
              <CardHeader className="flex-row flex-wrap items-baseline justify-between gap-2">
                <CardTitle>{t("tender.bids")}</CardTitle>
                <span className="text-[11px] text-fg-faint">
                  скобки — разрыв до соседней ставки, <span className="text-amber">янтарные</span> — меньше 2%
                </span>
              </CardHeader>
              <CardContent className="space-y-8">
                {d.bids.length ? (
                  <>
                    <BidLadder bids={d.bids} startPrice={d.start_price} />
                    <div>
                      <div className="mb-3 flex items-baseline justify-between gap-2">
                        <span className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-fg-faint">
                          Подача заявок
                        </span>
                        <span className="text-[11px] text-fg-faint">шаги не в масштабе · ≤ {FAST_SUBMISSION_MIN} мин подсвечено</span>
                      </div>
                      <SubmissionTimeline bids={d.bids} fastMinutes={FAST_SUBMISSION_MIN} />
                    </div>
                    <BidsTable tender={d} />
                  </>
                ) : (
                  <div className="text-sm text-fg-muted">Протокол со ставками не разобран</div>
                )}
              </CardContent>
            </Card>
          </Reveal>

          {/* Norms */}
          <Reveal>
            <Card>
              <CardHeader>
                <CardTitle>{t("tender.norms")}</CardTitle>
              </CardHeader>
              <CardContent>
                <Norms tender={d} />
              </CardContent>
            </Card>
          </Reveal>
        </div>

        <div className="space-y-6">
          <Reveal delay={0.1}>
            <Card className="p-5 sm:p-6">
              <CardTitle className="relative mb-4">{t("tender.overpay")}</CardTitle>
              {d.overpay ? <Overpay overpay={d.overpay} /> : <div className="text-sm text-fg-muted">Нет оценки</div>}
            </Card>
          </Reveal>

          <Reveal delay={0.15}>
            <Card className="p-5 sm:p-6">
              <CardTitle className="relative mb-4">{t("tender.group")}</CardTitle>
              <div className="relative">
                {d.group ? (
                  <MiniGroup group={d.group} winnerKey={winner?.company.key} />
                ) : (
                  <div className="text-sm text-fg-muted">Победитель не входит в выявленную группу</div>
                )}
              </div>
            </Card>
          </Reveal>

          <Reveal delay={0.2}>
            <Card className="p-5 sm:p-6">
              <CardTitle className="relative mb-4">{t("tender.pair")}</CardTitle>
              {d.pair_history ? (
                <dl className="num relative grid grid-cols-3 gap-3">
                  <MiniStat label="лотов вместе" value={<CountUp value={d.pair_history.lots} />} />
                  <MiniStat
                    label="ср. от стартовой"
                    value={<CountUp value={d.pair_history.avg_winner_to_start} format={(n) => fmtPct(n)} />}
                    hot={d.pair_history.avg_winner_to_start > d.category_norms.median_winner_to_start}
                  />
                  <MiniStat label="сумма" value={fmtMoney(d.pair_history.total_uzs)} />
                </dl>
              ) : (
                <div className="relative text-sm text-fg-muted">Нет истории</div>
              )}
            </Card>
          </Reveal>

          <Reveal delay={0.25}>
            <Actions tender={d} />
          </Reveal>
        </div>
      </div>
    </>
  );
}

function SignalRow({ signal: s, tenderId }: { signal: Signal; tenderId: string }) {
  const { t } = useSettings();
  const [open, setOpen] = useState(false);
  const Icon = LAYER_ICON[s.layer];
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border transition-colors duration-300",
        open ? "border-amber/30 bg-white/[0.04]" : "border-white/[0.07] bg-white/[0.02] hover:border-white/15",
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-start gap-3.5 p-4 text-left"
        aria-expanded={open}
      >
        <span
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-fg-muted"
          title={t(`layer.${s.layer}` as I18nKey)}
        >
          <Icon className="h-4 w-4 stroke-[1.5]" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-fg-faint">{signalLabel(s.code)}</div>
          <div className="mt-1 text-[15px] leading-snug">{s.reason}</div>
        </div>
        <span className="num shrink-0 rounded-lg bg-amber/15 px-2.5 py-1 text-sm font-semibold text-amber ring-1 ring-amber/30">
          +{s.points}
        </span>
        <ChevronDown
          className={cn("mt-1.5 h-4 w-4 shrink-0 stroke-[1.5] text-fg-faint transition-transform duration-300", open && "rotate-180")}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
          >
            <div className="space-y-4 border-t border-white/[0.06] px-4 pb-4 pl-[62px] pt-4">
              <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-1.5 text-sm">
                {Object.entries(s.evidence).map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-fg-muted">{EVIDENCE_LABELS[k] ?? k}</dt>
                    <dd className="num text-fg">{typeof v === "number" ? fmtNum(v) : String(v)}</dd>
                  </div>
                ))}
              </dl>
              {s.refs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {s.refs.map((r) => (
                    <RefLink key={`${r.type}-${r.id}`} r={r} tenderId={tenderId} />
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function RefLink({ r, tenderId }: { r: Signal["refs"][number]; tenderId: string }) {
  const label = r.label ?? `${r.type === "protocol" ? "Протокол" : "Лот"} ${r.id}`;
  const cls =
    "num inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[12px] text-fg-muted transition-colors hover:border-amber/50 hover:text-amber";
  if ((r.type === "protocol" || r.type === "lot") && r.id === tenderId) {
    return (
      <a href="#bids" className={cls}>
        ↳ {label}
      </a>
    );
  }
  if (r.type === "protocol" || r.type === "lot" || r.type === "tender") {
    return (
      <Link href={`/tenders/${r.id}`} className={cls}>
        ↳ {label}
      </Link>
    );
  }
  return <span className={cls}>{label}</span>;
}

function BidsTable({ tender: d }: { tender: Tender }) {
  const sorted = [...d.bids].sort((a, b) => a.price - b.price);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-0">Участник</TableHead>
          <TableHead className="text-right">Цена с НДС</TableHead>
          <TableHead className="text-right">Без НДС</TableHead>
          <TableHead className="text-right">От старт.</TableHead>
          <TableHead className="text-right">Балл</TableHead>
          <TableHead className="pr-0 text-right">Подача</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((b) => (
          <TableRow key={b.company.key}>
            <TableCell className="whitespace-nowrap pl-0">
              <Link
                href={`/companies/${encodeURIComponent(b.company.key)}`}
                className={cn("hover:text-amber", b.is_winner && "font-medium")}
              >
                {b.company.name}
              </Link>
              {b.is_winner && <span className="ml-2 inline-block h-1.5 w-1.5 rounded-full bg-amber align-middle" />}
            </TableCell>
            <TableCell className="num text-right">{fmtInt(b.price)}</TableCell>
            <TableCell className="num text-right text-fg-muted">{fmtInt(b.price_no_vat)}</TableCell>
            <TableCell className="num text-right">{fmtPct(b.price / d.start_price, 2)}</TableCell>
            <TableCell className="num text-right text-fg-muted">{b.score ?? "—"}</TableCell>
            <TableCell className="num whitespace-nowrap pr-0 text-right text-fg-muted">{fmtDateTime(b.submitted_at)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function coefVar(xs: number[]) {
  if (xs.length < 2) return null;
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / (xs.length - 1));
  return sd / mean;
}

/** "Here vs usual" for three indicators; the deviating one glows. */
function Norms({ tender: d }: { tender: Tender }) {
  // Prefer the backend's cv (evidence of low_bid_spread); fall back to ex-VAT bids.
  const cvSignal = d.signals.find((s) => typeof s.evidence.cv === "number");
  const cv = (cvSignal?.evidence.cv as number | undefined) ?? coefVar(d.bids.map((b) => b.price_no_vat));
  const rows = [
    {
      label: "Итоговая / стартовая",
      here: d.contract_price / d.start_price,
      norm: d.category_norms.median_winner_to_start,
      fmt: (v: number) => fmtPct(v),
      off: d.contract_price / d.start_price > d.category_norms.median_winner_to_start,
    },
    {
      label: "Участников",
      here: d.bids.length,
      norm: d.category_norms.median_bidders,
      fmt: (v: number) => fmtInt(v),
      off: d.bids.length < d.category_norms.median_bidders,
    },
    {
      label: "Разброс ставок (CV)",
      here: cv,
      norm: d.category_norms.median_cv,
      fmt: (v: number) => fmtPct(v),
      off: cv != null && cv < d.category_norms.median_cv,
    },
  ];
  return (
    <div className="space-y-5">
      <div className="flex justify-end gap-6 text-[10px] uppercase tracking-[0.14em] text-fg-faint">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-full bg-amber" /> здесь
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-full bg-white/30" /> обычно в категории
        </span>
      </div>
      {rows.map((r) => {
        const max = Math.max(r.here ?? 0, r.norm) * 1.1 || 1;
        return (
          <div key={r.label} className="grid grid-cols-[minmax(120px,180px)_1fr_auto] items-center gap-4">
            <div className="text-sm text-fg-muted">{r.label}</div>
            <div className="space-y-1.5">
              <Bar value={r.here == null ? 0 : r.here / max} hot={r.off} />
              <Bar value={r.norm / max} />
            </div>
            <div className="num w-24 text-right">
              <div className={cn("text-[15px] font-semibold", r.off ? "text-amber text-glow" : "text-fg")}>
                {r.here == null ? "—" : r.fmt(r.here)}
              </div>
              <div className="text-[12px] text-fg-faint">{r.fmt(r.norm)}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Bar({ value, hot }: { value: number; hot?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
      <motion.div
        className={cn("h-full origin-left rounded-full", hot ? "bg-amber shadow-[0_0_10px_rgba(245,158,11,0.8)]" : "bg-white/30")}
        style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }}
        initial={reduce ? false : { scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, ease: EASE }}
      />
    </div>
  );
}

const VERDICTS: { v: Verdict; key: I18nKey; Icon: typeof Check }[] = [
  { v: "confirmed", key: "action.confirmed", Icon: Check },
  { v: "false_alarm", key: "action.falseAlarm", Icon: X },
  { v: "needs_more", key: "action.needsMore", Icon: CircleHelp },
];

function Actions({ tender: d }: { tender: Tender }) {
  const { t } = useSettings();
  const [verdict, setVerdict] = useState<Verdict | null>(d.feedback?.verdict ?? null);
  const feedback = useMutation({
    mutationFn: (v: Verdict) => api.feedback(d.tender_id, v),
    onSuccess: (_res, v) => setVerdict(v),
  });

  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="relative">
        <DossierButton tender={d} />
      </div>
      <div className="relative text-[10.5px] font-medium uppercase tracking-[0.16em] text-fg-faint">
        Решение следователя
      </div>
      <div className="relative grid gap-2">
        {VERDICTS.map(({ v, key, Icon }) => (
          <Button
            key={v}
            variant={verdict === v ? "default" : "outline"}
            onClick={() => feedback.mutate(v)}
            disabled={feedback.isPending}
            className={cn("justify-start", verdict === v && "ring-amber/50")}
          >
            <Icon className={verdict === v ? "text-amber" : undefined} /> {t(key)}
          </Button>
        ))}
      </div>
      <AnimatePresence>
        {feedback.data && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="num relative text-[11px] text-fg-muted"
          >
            Сохранено. Отзывов для дообучения: <span className="text-fg">{feedback.data.feedback_total}</span>
          </motion.div>
        )}
      </AnimatePresence>
      {feedback.error && <ErrorBox error={feedback.error} />}
    </Card>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-fg-muted">{children}</h2>
  );
}

function Stat({ label, value, sub, hot }: { label: string; value: React.ReactNode; sub?: string; hot?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[10.5px] uppercase tracking-[0.12em] text-fg-faint">{label}</div>
      <div
        className={cn(
          "num mt-1.5 whitespace-nowrap text-xl font-semibold tracking-[-0.02em] sm:text-2xl",
          hot && "text-amber text-glow",
        )}
      >
        {value}
      </div>
      {sub && <div className="num mt-0.5 truncate text-[11px] text-fg-faint">{sub}</div>}
    </div>
  );
}

function MiniStat({ label, value, hot }: { label: string; value: React.ReactNode; hot?: boolean }) {
  return (
    <div>
      <dd className={cn("whitespace-nowrap text-lg font-semibold tracking-[-0.02em]", hot && "text-amber text-glow")}>
        {value}
      </dd>
      <dt className="mt-0.5 font-sans text-[10px] uppercase tracking-[0.12em] text-fg-faint">{label}</dt>
    </div>
  );
}
