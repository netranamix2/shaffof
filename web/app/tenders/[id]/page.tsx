"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, CircleHelp, ExternalLink, FileSignature, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useSettings } from "@/components/providers";
import { ErrorBox, Loading } from "@/components/query-state";
import { LAYER_ICON, RiskBadge } from "@/components/risk";
import { BidsChart, BidsLegend } from "@/components/tender/bids-chart";
import { MiniGroup } from "@/components/tender/mini-group";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { fmtDate, fmtDateTime, fmtInt, fmtInterval, fmtMoney, fmtNum, fmtPct } from "@/lib/format";
import type { I18nKey } from "@/lib/i18n";
import { EVIDENCE_LABELS, LAYERS, signalLabel } from "@/lib/labels";
import type { Bid, Signal, Tender, Verdict } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Submissions closer than this to the previous one are highlighted. */
const FAST_SUBMISSION_MIN = 30;

export default function TenderPage() {
  const { id } = useParams<{ id: string }>();
  const { t, mask } = useSettings();
  const q = useQuery({ queryKey: ["tender", id, mask], queryFn: () => api.tender(id) });

  return (
    <div className="space-y-6">
      <Link href="/alerts" className="text-sm text-muted-foreground hover:text-foreground">
        {t("back.alerts")}
      </Link>
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : <TenderView tender={q.data!} />}
    </div>
  );
}

function TenderView({ tender: d }: { tender: Tender }) {
  const { t } = useSettings();
  const winner = d.bids.find((b) => b.is_winner);
  const totalPoints = d.signals.reduce((s, x) => s + x.points, 0);

  return (
    <>
      {/* Header */}
      <Card className="flex flex-wrap items-center gap-6 p-6">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="num">
              {t("tender.lot")} № {d.tender_id}
            </span>
            <span>·</span>
            <span className="num">{fmtDate(d.date)}</span>
            <span>·</span>
            <span>{d.region}</span>
            <span>·</span>
            <span>
              {d.method}, {d.financing}
            </span>
            <a
              href={d.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-foreground"
            >
              {d.portal} <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{d.category}</h1>
          <div className="text-sm">
            <span className="text-muted-foreground">{t("col.customer")}: </span>
            <span className="font-medium">{d.customer.name}</span>
            {winner && (
              <>
                <span className="text-muted-foreground"> · {t("col.winner")}: </span>
                <Link href={`/companies/${encodeURIComponent(winner.company.key)}`} className="font-medium hover:underline">
                  {winner.company.name}
                </Link>
              </>
            )}
          </div>
        </div>
        <div className="num grid grid-cols-3 gap-6 text-right">
          <Stat label={t("tender.startPrice")} value={fmtMoney(d.start_price)} sub={`${fmtInt(d.start_price)} сум`} />
          <Stat label={t("tender.contractPrice")} value={fmtMoney(d.contract_price)} sub={`${fmtInt(d.contract_price)} сум`} />
          <Stat label="От стартовой" value={fmtPct(d.contract_price / d.start_price)} sub={`участников: ${d.bids.length}`} />
        </div>
        <RiskBadge level={d.level} risk={d.risk} size="lg" />
      </Card>

      {/* Layers */}
      <section>
        <SectionTitle>{t("tender.layers")}</SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {LAYERS.map(({ id, letter }) => {
            const on = d.layers.includes(id);
            const Icon = LAYER_ICON[id];
            const sigs = d.signals.filter((s) => s.layer === id);
            const pts = sigs.reduce((s, x) => s + x.points, 0);
            return (
              <div
                key={id}
                className={cn(
                  "flex items-center gap-3 rounded-lg border p-4",
                  on ? "border-navy bg-navy text-white" : "border-dashed border-border bg-card text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-md text-lg font-bold",
                    on ? "bg-amber text-navy" : "bg-muted",
                  )}
                >
                  {letter}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-medium">
                    <Icon className="h-4 w-4" /> {t(`layer.${id}` as I18nKey)}
                  </div>
                  <div className={cn("num text-xs", on ? "text-white/70" : "")}>
                    {on ? (sigs.length ? `${sigs.length} сигн. · ${pts} балл.` : "сработал") : "не сработал"}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Signals */}
          <Card>
            <CardHeader className="flex-row items-baseline justify-between">
              <CardTitle>{t("tender.signals")}</CardTitle>
              <span className="num text-xs text-muted-foreground">всего {totalPoints} балл.</span>
            </CardHeader>
            <CardContent className="space-y-2">
              {d.signals.length === 0 && <div className="text-sm text-muted-foreground">Сигналов нет</div>}
              {[...d.signals]
                .sort((a, b) => b.points - a.points)
                .map((s, i) => (
                  <SignalRow key={`${s.code}-${i}`} signal={s} tenderId={d.tender_id} />
                ))}
            </CardContent>
          </Card>

          {/* Bids */}
          <Card id="bids" className="scroll-mt-20">
            <CardHeader className="flex-row items-baseline justify-between">
              <CardTitle>{t("tender.bids")}</CardTitle>
              <BidsLegend />
            </CardHeader>
            <CardContent className="space-y-4">
              {d.bids.length ? (
                <>
                  <BidsChart bids={d.bids} startPrice={d.start_price} />
                  <SubmissionsTable bids={d.bids} startPrice={d.start_price} />
                </>
              ) : (
                <div className="text-sm text-muted-foreground">Протокол со ставками не разобран</div>
              )}
            </CardContent>
          </Card>

          {/* Norms */}
          <Card>
            <CardHeader>
              <CardTitle>{t("tender.norms")}</CardTitle>
            </CardHeader>
            <CardContent>
              <NormsTable tender={d} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Overpay */}
          <Card>
            <CardHeader>
              <CardTitle>{t("tender.overpay")}</CardTitle>
            </CardHeader>
            <CardContent>
              {d.overpay ? <Overpay overpay={d.overpay} /> : <div className="text-sm text-muted-foreground">Нет оценки</div>}
            </CardContent>
          </Card>

          {/* Group */}
          <Card>
            <CardHeader>
              <CardTitle>{t("tender.group")}</CardTitle>
            </CardHeader>
            <CardContent>
              {d.group ? (
                <MiniGroup group={d.group} winnerKey={winner?.company.key} />
              ) : (
                <div className="text-sm text-muted-foreground">Победитель не входит в выявленную группу</div>
              )}
            </CardContent>
          </Card>

          {/* Pair history */}
          <Card>
            <CardHeader>
              <CardTitle>{t("tender.pair")}</CardTitle>
            </CardHeader>
            <CardContent>
              {d.pair_history ? (
                <dl className="num grid grid-cols-3 gap-2 text-center">
                  <MiniStat label="лотов вместе" value={fmtInt(d.pair_history.lots)} />
                  <MiniStat label="ср. от стартовой" value={fmtPct(d.pair_history.avg_winner_to_start)} />
                  <MiniStat label="сумма" value={fmtMoney(d.pair_history.total_uzs)} />
                </dl>
              ) : (
                <div className="text-sm text-muted-foreground">Нет истории</div>
              )}
            </CardContent>
          </Card>

          <Actions tender={d} />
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
    <div className="rounded-md border border-border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-start gap-3 p-3 text-left hover:bg-muted/50"
      >
        <span
          className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded bg-navy text-white"
          title={t(`layer.${s.layer}` as I18nKey)}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{signalLabel(s.code)}</div>
          <div className="text-sm">{s.reason}</div>
        </div>
        <span className="num shrink-0 rounded bg-amber/15 px-2 py-0.5 text-sm font-semibold text-navy">+{s.points}</span>
        <ChevronDown className={cn("mt-0.5 h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-border bg-muted/30 p-3 pl-12 text-sm">
          <dl className="num grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
            {Object.entries(s.evidence).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted-foreground">{EVIDENCE_LABELS[k] ?? k}</dt>
                <dd className="font-medium">{typeof v === "number" ? fmtNum(v) : String(v)}</dd>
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
      )}
    </div>
  );
}

function RefLink({ r, tenderId }: { r: Signal["refs"][number]; tenderId: string }) {
  const label = r.label ?? `${r.type === "protocol" ? "Протокол" : "Лот"} ${r.id}`;
  const cls =
    "inline-flex items-center gap-1 rounded border border-border bg-card px-2 py-0.5 text-xs font-medium hover:border-navy";
  if ((r.type === "protocol" || r.type === "lot") && r.id === tenderId) {
    return (
      <a href="#bids" className={cls}>
        {label}
      </a>
    );
  }
  if (r.type === "protocol" || r.type === "lot" || r.type === "tender") {
    return (
      <Link href={`/tenders/${r.id}`} className={cls}>
        {label}
      </Link>
    );
  }
  return <span className={cls}>{label}</span>;
}

function SubmissionsTable({ bids, startPrice }: { bids: Bid[]; startPrice: number }) {
  const sorted = [...bids].sort((a, b) => (a.submitted_at ?? "").localeCompare(b.submitted_at ?? ""));
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Участник</TableHead>
          <TableHead className="text-right">Цена с НДС</TableHead>
          <TableHead className="text-right">Без НДС</TableHead>
          <TableHead className="text-right">От старт.</TableHead>
          <TableHead className="text-right">Балл</TableHead>
          <TableHead>Подача</TableHead>
          <TableHead className="text-right">Интервал</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((b, i) => {
          const prev = sorted[i - 1];
          const gapMin =
            prev?.submitted_at && b.submitted_at
              ? (new Date(b.submitted_at).getTime() - new Date(prev.submitted_at).getTime()) / 60000
              : null;
          const fast = gapMin != null && gapMin <= FAST_SUBMISSION_MIN;
          return (
            <TableRow key={b.company.key}>
              <TableCell className="whitespace-nowrap font-medium">
                <Link href={`/companies/${encodeURIComponent(b.company.key)}`} className="hover:underline">
                  {b.company.name}
                </Link>
                {b.is_winner && <span className="mt-0.5 block w-fit rounded bg-amber px-1.5 py-0.5 text-[10px] font-semibold uppercase text-navy">победитель</span>}
                {b.is_reserve && <span className="mt-0.5 block w-fit rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">запасной</span>}
              </TableCell>
              <TableCell className="num text-right">{fmtInt(b.price)}</TableCell>
              <TableCell className="num text-right">{fmtInt(b.price_no_vat)}</TableCell>
              <TableCell className="num text-right">{fmtPct(b.price / startPrice, 2)}</TableCell>
              <TableCell className="num text-right">{b.score ?? "—"}</TableCell>
              <TableCell className="num whitespace-nowrap">{fmtDateTime(b.submitted_at)}</TableCell>
              <TableCell className="num text-right">
                {gapMin == null ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <span className={cn("rounded px-1.5 py-0.5", fast && "bg-amber/25 font-semibold")} title={fast ? "Подано вскоре после предыдущей заявки" : undefined}>
                    +{fmtInterval(gapMin)}
                  </span>
                )}
              </TableCell>
            </TableRow>
          );
        })}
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

function NormsTable({ tender: d }: { tender: Tender }) {
  // Prefer the backend's cv (evidence of low_bid_spread); fall back to ex-VAT bids.
  const cvSignal = d.signals.find((s) => typeof s.evidence.cv === "number");
  const cv = (cvSignal?.evidence.cv as number | undefined) ?? coefVar(d.bids.map((b) => b.price_no_vat));
  const rows = [
    {
      label: "Итоговая / стартовая",
      here: fmtPct(d.contract_price / d.start_price),
      norm: fmtPct(d.category_norms.median_winner_to_start),
      off: d.contract_price / d.start_price > d.category_norms.median_winner_to_start,
    },
    {
      label: "Участников",
      here: fmtInt(d.bids.length),
      norm: fmtInt(d.category_norms.median_bidders),
      off: d.bids.length < d.category_norms.median_bidders,
    },
    {
      label: "Разброс ставок (CV)",
      here: cv == null ? "—" : fmtPct(cv),
      norm: fmtPct(d.category_norms.median_cv),
      off: cv != null && cv < d.category_norms.median_cv,
    },
  ];
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Показатель</TableHead>
          <TableHead className="text-right">Здесь</TableHead>
          <TableHead className="text-right">Обычно в категории</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.label}>
            <TableCell>{r.label}</TableCell>
            <TableCell className="num text-right">
              <span className={cn("rounded px-1.5 py-0.5 font-semibold", r.off && "bg-amber/25")}>{r.here}</span>
            </TableCell>
            <TableCell className="num text-right text-muted-foreground">{r.norm}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Overpay({ overpay }: { overpay: NonNullable<Tender["overpay"]> }) {
  const [lo, hi] = overpay.range;
  const span = Math.max(hi - lo, 1);
  const at = ((overpay.uzs - lo) / span) * 100;
  return (
    <div className="space-y-3">
      <div className="num text-3xl font-semibold">{fmtMoney(overpay.uzs)}</div>
      <div>
        <div className="relative h-2 rounded-full bg-amber/30">
          <span
            className="absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded bg-navy"
            style={{ left: `${Math.min(100, Math.max(0, at))}%` }}
          />
        </div>
        <div className="num mt-1 flex justify-between text-xs text-muted-foreground">
          <span>{fmtMoney(lo)}</span>
          <span>{fmtMoney(hi)}</span>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">{overpay.explanation}</p>
    </div>
  );
}

const VERDICTS: { v: Verdict; key: I18nKey; Icon: typeof Check }[] = [
  { v: "confirmed", key: "action.confirmed", Icon: Check },
  { v: "false_alarm", key: "action.falseAlarm", Icon: X },
  { v: "needs_more", key: "action.needsMore", Icon: CircleHelp },
];

function Actions({ tender: d }: { tender: Tender }) {
  const { t, lang } = useSettings();
  const router = useRouter();
  const [verdict, setVerdict] = useState<Verdict | null>(d.feedback?.verdict ?? null);

  const dossier = useMutation({
    mutationFn: () => api.createDossier(d.tender_id, lang),
    onSuccess: (res) => router.push(`/dossiers/${res.id}`),
  });
  const feedback = useMutation({
    mutationFn: (v: Verdict) => api.feedback(d.tender_id, v),
    onSuccess: (_res, v) => setVerdict(v),
  });

  return (
    <Card className="space-y-3 p-5">
      <Button variant="accent" size="lg" className="w-full" onClick={() => dossier.mutate()} disabled={dossier.isPending}>
        <FileSignature /> {dossier.isPending ? "Формируем…" : t("action.dossier")}
      </Button>
      {dossier.error && <ErrorBox error={dossier.error} />}
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Решение следователя</div>
      <div className="grid gap-2">
        {VERDICTS.map(({ v, key, Icon }) => (
          <Button
            key={v}
            variant={verdict === v ? "default" : "outline"}
            onClick={() => feedback.mutate(v)}
            disabled={feedback.isPending}
            className="justify-start"
          >
            <Icon /> {t(key)}
          </Button>
        ))}
      </div>
      {feedback.data && (
        <div className="num text-xs text-muted-foreground">
          Сохранено. Всего отзывов для дообучения: {feedback.data.feedback_total}
        </div>
      )}
      {feedback.error && <ErrorBox error={feedback.error} />}
    </Card>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{children}</h2>;
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold">{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-base font-semibold">{value}</dd>
    </div>
  );
}
