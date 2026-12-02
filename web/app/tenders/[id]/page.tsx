"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, Check, CircleHelp, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion, useScroll } from "motion/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Reveal } from "@/components/fx/reveal";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox, Loading } from "@/components/query-state";
import { LayerDots, RiskNumber, RiskScore } from "@/components/risk";
import { BidLadder } from "@/components/tender/bid-ladder";
import { DossierButton } from "@/components/tender/dossier-button";
import { MiniGroup } from "@/components/tender/mini-group";
import { Overpay } from "@/components/tender/overpay";
import { SubmissionTimeline } from "@/components/tender/submission-timeline";
import { Button } from "@/components/ui/button";
import { Label, Panel } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { normFor, normRows, relatedKeys, type NormRow } from "@/lib/evidence";
import { fmtDate, fmtDateTime, fmtInt, fmtMoney, fmtNum, fmtPct } from "@/lib/format";
import type { I18nKey } from "@/lib/i18n";
import { EVIDENCE_LABELS, LAYERS, signalLabel } from "@/lib/labels";
import type { Signal, Tender, Verdict } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Submissions closer than this to the previous one are highlighted. */
const FAST_SUBMISSION_MIN = 30;

export default function TenderPage() {
  const { id } = useParams<{ id: string }>();
  const { t, mask } = useSettings();
  const q = useQuery({ queryKey: ["tender", id, mask], queryFn: () => api.tender(id) });

  return (
    <PageShell>
      <Link
        href="/alerts"
        className="group inline-flex items-center gap-2 text-[14px] text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4 stroke-[1.5] transition-transform group-hover:-translate-x-0.5" />
        {t("back.alerts").replace("← ", "")}
      </Link>
      <div className="mt-6">
        {q.isLoading ? <Loading rows={6} /> : q.error ? <ErrorBox error={q.error} /> : <CaseFile tender={q.data!} />}
      </div>
    </PageShell>
  );
}

function CaseFile({ tender: d }: { tender: Tender }) {
  const [active, setActive] = useState<Signal | null>(null);
  const highlight = useMemo(() => (active ? relatedKeys(active, d.bids) : null), [active, d.bids]);
  const names = useMemo(() => new Map(d.bids.map((b) => [b.company.key, b.company.name])), [d.bids]);
  const winner = d.bids.find((b) => b.is_winner);

  return (
    <>
      <Header tender={d} />
      <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-14">
        <EvidenceChain tender={d} highlight={highlight} onActive={setActive} />
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Panel data-lenis-prevent className="space-y-5 p-5 sm:p-6 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
            <Verdict tender={d} names={names} winnerKey={winner?.company.key} />
          </Panel>
        </aside>
      </div>
    </>
  );
}

/* ───────────────────────── header ───────────────────────── */

function Header({ tender: d }: { tender: Tender }) {
  const { t } = useSettings();
  const winner = d.bids.find((b) => b.is_winner);
  const ofStart = d.contract_price / d.start_price;

  return (
    <header className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-end">
      <div className="min-w-0">
        <div className="num flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-fg-faint">
          <span className="text-fg-muted">
            {t("tender.lot")} № {d.tender_id}
          </span>
          <Dot />
          <span>{fmtDate(d.date)}</span>
          <Dot />
          <span className="font-sans">{d.region}</span>
          <Dot />
          <span className="font-sans">
            {d.method}, {d.financing}
          </span>
          <Dot />
          <a
            href={d.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 font-sans underline decoration-white/20 underline-offset-4 transition-colors hover:text-fg"
          >
            {d.portal} <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.5]" />
          </a>
        </div>
        <h1 className="serif mt-4 text-[40px] sm:text-[60px]">{d.category}</h1>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-[15px]">
          <span>
            <span className="text-fg-faint">{t("col.customer")}: </span>
            <span className="text-fg">{d.customer.name}</span>
          </span>
          {winner && (
            <span>
              <span className="text-fg-faint">{t("col.winner")}: </span>
              <Link
                href={`/companies/${encodeURIComponent(winner.company.key)}`}
                className="text-fg underline decoration-white/25 underline-offset-4 hover:decoration-white"
              >
                {winner.company.name}
              </Link>
            </span>
          )}
        </div>
        <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-hairline pt-4 sm:grid-cols-4">
          <Figure label={t("tender.startPrice")} value={fmtMoney(d.start_price)} />
          <Figure label={t("tender.contractPrice")} value={fmtMoney(d.contract_price)} />
          <Figure
            label="От стартовой"
            value={fmtPct(ofStart)}
            note={`обычно ${fmtPct(d.category_norms.median_winner_to_start)}`}
            hot={ofStart > d.category_norms.median_winner_to_start}
          />
          <Figure
            label="Участников"
            value={fmtInt(d.bids.length)}
            note={`обычно ${fmtInt(d.category_norms.median_bidders)}`}
          />
        </dl>
      </div>
      <RiskScore level={d.level} risk={d.risk} layers={d.layers} signals={d.signals} />
    </header>
  );
}

function Dot() {
  return <span className="text-decor">·</span>;
}

function Figure({ label, value, note, hot }: { label: string; value: string; note?: string; hot?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-fg-faint">{label}</dt>
      <dd className={cn("num mt-1 whitespace-nowrap text-[19px] tracking-[-0.01em] sm:text-[22px]", hot ? "text-amber" : "text-fg")}>
        {value}
      </dd>
      {note && <div className="num text-[13px] text-fg-faint">{note}</div>}
    </div>
  );
}

/* ───────────────────────── evidence chain ───────────────────────── */

function EvidenceChain({
  tender: d,
  highlight,
  onActive,
}: {
  tender: Tender;
  highlight: Set<string> | null;
  onActive: (s: Signal | null) => void;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 60%"] });
  const norms = useMemo(() => normRows(d), [d]);

  const signals = [...d.signals].sort((a, b) => b.points - a.points);
  const hasBids = d.bids.length > 0;
  const ladderAt = hasBids ? signals.findIndex((s) => s.layer === "bids") : -1;
  const timelineAt = hasBids ? signals.findIndex((s) => s.code === "fast_submissions") : -1;
  const n = (i: number) => String(i + 1).padStart(2, "0");

  return (
    <div className="min-w-0">
      <div className="mb-8 flex items-baseline justify-between gap-4">
        <h2 className="serif text-[32px]">Улики</h2>
        <span className="hidden text-[13px] text-fg-faint md:inline">
          наведите на улику — связанные участники подсветятся
        </span>
      </div>
      <ol ref={ref} className="relative" onMouseLeave={() => onActive(null)}>
        {/* the thread */}
        <div className="absolute bottom-4 left-[5px] top-2 w-px bg-hairline" aria-hidden />
        <motion.div
          className="absolute bottom-4 left-[5px] top-2 w-px origin-top bg-white/60"
          style={{ scaleY: reduce ? 1 : scrollYProgress }}
          aria-hidden
        />

        {signals.map((s, i) => (
          <Exhibit
            key={`${s.code}-${i}`}
            no={n(i)}
            meta={s.layer}
            title={s.reason}
            points={s.points}
            onEnter={() => onActive(s)}
          >
            <SignalFacts signal={s} norm={norms.find((r) => r.key === normFor(s.code))} tenderId={d.tender_id} />
            {i === ladderAt && (
              <Visual caption="Ставки на шкале от минимальной до стартовой цены; скобка — разрыв до соседней ставки, янтарная — меньше 2%">
                <BidLadder bids={d.bids} startPrice={d.start_price} highlight={highlight} />
              </Visual>
            )}
            {i === timelineAt && (
              <Visual caption={`Порядок подачи заявок, шаги не в масштабе; ≤ ${FAST_SUBMISSION_MIN} мин подсвечено`}>
                <SubmissionTimeline bids={d.bids} fastMinutes={FAST_SUBMISSION_MIN} highlight={highlight} />
              </Visual>
            )}
          </Exhibit>
        ))}

        <Exhibit
          id="protocol"
          no={n(signals.length)}
          meta="Протокол торгов"
          title={hasBids ? `${d.bids.length} ${d.bids.length === 1 ? "заявка" : d.bids.length < 5 ? "заявки" : "заявок"} и норма категории` : "Протокол со ставками не разобран"}
          onEnter={() => onActive(null)}
          last
        >
          {hasBids && (
            <>
              {ladderAt < 0 && (
                <Visual caption="Ставки на шкале от минимальной до стартовой цены">
                  <BidLadder bids={d.bids} startPrice={d.start_price} highlight={highlight} />
                </Visual>
              )}
              {timelineAt < 0 && (
                <Visual caption="Порядок подачи заявок, шаги не в масштабе">
                  <SubmissionTimeline bids={d.bids} fastMinutes={FAST_SUBMISSION_MIN} highlight={highlight} />
                </Visual>
              )}
              <BidsTable tender={d} highlight={highlight} />
            </>
          )}
          <Norms rows={norms} />
          {d.pair_history && <PairHistory tender={d} />}
          {d.overpay && (
            <p className="text-[14px] leading-relaxed text-fg-muted">
              <span className="text-fg-faint">Как оценена переплата: </span>
              {d.overpay.explanation}
            </p>
          )}
        </Exhibit>
      </ol>
    </div>
  );
}

function Exhibit({
  id,
  no,
  meta,
  title,
  points,
  onEnter,
  last,
  children,
}: {
  id?: string;
  no: string;
  meta: string;
  title: string;
  points?: number;
  onEnter: () => void;
  last?: boolean;
  children: React.ReactNode;
}) {
  const { t } = useSettings();
  const layer = LAYERS.find((l) => l.id === meta);
  const label = layer ? `Слой ${layer.letter} · ${t(`layer.${layer.id}` as I18nKey)}` : meta;
  return (
    <li id={id} className={cn("relative scroll-mt-28 pl-9 sm:pl-12", !last && "pb-14")} onMouseEnter={onEnter} onFocus={onEnter}>
      <span className="absolute left-0 top-[7px] h-[11px] w-[11px] rounded-full border border-white/60 bg-[#08111f]" aria-hidden />
      <Reveal>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px]">
          <span className="num text-fg">Улика {no}</span>
          <span className="text-fg-faint">{label}</span>
          {points != null && <span className="num ml-auto text-fg-muted">+{points} к риску</span>}
        </div>
        <h3 className="serif mt-2 text-[26px] sm:text-[30px]">{title}</h3>
        <div className="mt-5 space-y-6">{children}</div>
      </Reveal>
    </li>
  );
}

function Visual({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <figure className="border-t border-hairline pt-4">
      <figcaption className="mb-4 text-[13px] text-fg-faint">{caption}</figcaption>
      {children}
    </figure>
  );
}

function SignalFacts({ signal: s, norm, tenderId }: { signal: Signal; norm?: NormRow; tenderId: string }) {
  const entries = Object.entries(s.evidence);
  return (
    <div className="space-y-4">
      <div className="text-[13px] text-fg-faint">{signalLabel(s.code)}</div>
      {(entries.length > 0 || norm) && (
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-8 gap-y-2 text-[14px] sm:max-w-[520px]">
          {entries.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-fg-muted">{EVIDENCE_LABELS[k] ?? k}</dt>
              <dd className="num text-right text-fg">{typeof v === "number" ? fmtNum(v) : String(v)}</dd>
            </div>
          ))}
          {norm && (
            <div className="contents">
              <dt className="text-fg-muted">Норма категории · {norm.label.toLowerCase()}</dt>
              <dd className="num text-right text-fg-muted">
                <span className="text-fg">{norm.here}</span> / {norm.norm}
              </dd>
            </div>
          )}
        </dl>
      )}
      {s.refs.length > 0 && (
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {s.refs.map((r) => (
            <RefLink key={`${r.type}-${r.id}`} r={r} tenderId={tenderId} />
          ))}
        </div>
      )}
    </div>
  );
}

function RefLink({ r, tenderId }: { r: Signal["refs"][number]; tenderId: string }) {
  const label = r.label ?? `${r.type === "protocol" ? "Протокол" : "Лот"} ${r.id}`;
  const cls =
    "num inline-flex items-center gap-1 text-[13px] text-fg-muted underline decoration-white/20 underline-offset-4 transition-colors hover:text-fg hover:decoration-white/60";
  if ((r.type === "protocol" || r.type === "lot") && r.id === tenderId) {
    return (
      <a href="#protocol" className={cls}>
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

function BidsTable({ tender: d, highlight }: { tender: Tender; highlight: Set<string> | null }) {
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
          <TableRow
            key={b.company.key}
            className={cn("transition-opacity duration-300", highlight && !highlight.has(b.company.key) && "opacity-35")}
          >
            <TableCell className="whitespace-nowrap pl-0">
              <Link
                href={`/companies/${encodeURIComponent(b.company.key)}`}
                className="underline decoration-transparent underline-offset-4 hover:decoration-white/40"
              >
                {b.company.name}
              </Link>
              {b.is_winner && <span className="ml-2 text-[13px] text-fg-faint">победитель</span>}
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

/** "Here vs usual in the category" as hairline rows. */
function Norms({ rows }: { rows: NormRow[] }) {
  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_88px_88px] gap-4 border-b border-hairline pb-2 text-[13px] text-fg-faint">
        <span>Норма категории</span>
        <span className="text-right">здесь</span>
        <span className="text-right">обычно</span>
      </div>
      {rows.map((r) => (
        <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_88px_88px] gap-4 border-b border-hairline py-2.5 text-[14px]">
          <span className="text-fg-muted">{r.label}</span>
          <span className={cn("num text-right", r.off ? "text-fg" : "text-fg-muted")}>
            {r.here}
            {r.off && <span className="ml-1 text-fg-faint">●</span>}
          </span>
          <span className="num text-right text-fg-faint">{r.norm}</span>
        </div>
      ))}
    </div>
  );
}

/* ───────────────────────── verdict panel ───────────────────────── */

const VERDICTS: { v: Verdict; key: I18nKey; Icon: typeof Check }[] = [
  { v: "confirmed", key: "action.confirmed", Icon: Check },
  { v: "false_alarm", key: "action.falseAlarm", Icon: X },
  { v: "needs_more", key: "action.needsMore", Icon: CircleHelp },
];

function Verdict({ tender: d, names, winnerKey }: { tender: Tender; names: Map<string, string>; winnerKey?: string }) {
  const { t } = useSettings();
  const [verdict, setVerdict] = useState<Verdict | null>(d.feedback?.verdict ?? null);
  const feedback = useMutation({
    mutationFn: (v: Verdict) => api.feedback(d.tender_id, v),
    onSuccess: (_res, v) => setVerdict(v),
  });

  return (
    <>
      <div>
        <Label>Вердикт системы</Label>
        <div className="mt-2 flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-2">
            <RiskNumber level={d.level} risk={d.risk} className="text-[36px] leading-none" />
            <span className="text-[14px] text-fg-muted">/ 100 · {t(`level.${d.level}` as I18nKey).toLowerCase()}</span>
          </div>
          <LayerDots layers={d.layers} />
        </div>
      </div>

      <div className="border-t border-hairline pt-4">
        <Label className="mb-2">{t("tender.overpay")}</Label>
        {d.overpay ? <Overpay overpay={d.overpay} compact /> : <div className="text-[14px] text-fg-muted">Нет оценки</div>}
      </div>

      <div className="border-t border-hairline pt-4">
        <Label className="mb-2">{t("tender.group")}</Label>
        {d.group ? (
          <MiniGroup group={d.group} winnerKey={winnerKey} names={names} />
        ) : (
          <div className="text-[14px] text-fg-muted">Победитель не входит в выявленную группу</div>
        )}
      </div>

      <div className="space-y-3 border-t border-hairline pt-4">
        <DossierButton tender={d} />
        <Label className="pt-1">Решение следователя</Label>
        <div className="grid gap-1.5">
          {VERDICTS.map(({ v, key, Icon }) => (
            <Button
              key={v}
              variant={verdict === v ? "default" : "outline"}
              onClick={() => feedback.mutate(v)}
              disabled={feedback.isPending}
              size="sm"
              className="h-9 justify-start"
            >
              <Icon /> {t(key)}
            </Button>
          ))}
        </div>
        <AnimatePresence>
          {feedback.data && (
            <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="text-[13px] text-fg-muted">
              Сохранено. Отзывов для дообучения: <span className="num text-fg">{feedback.data.feedback_total}</span>
            </motion.div>
          )}
        </AnimatePresence>
        {feedback.error && <ErrorBox error={feedback.error} />}
      </div>
    </>
  );
}

function PairHistory({ tender: d }: { tender: Tender }) {
  const { t } = useSettings();
  const p = d.pair_history!;
  return (
    <div>
      <div className="border-b border-hairline pb-2 text-[13px] text-fg-faint">{t("tender.pair")}</div>
      <dl className="grid grid-cols-3 gap-4 pt-3">
        <PairStat label="лотов вместе" value={fmtInt(p.lots)} />
        <PairStat label="в среднем от стартовой" value={fmtPct(p.avg_winner_to_start)} />
        <PairStat label="на сумму" value={fmtMoney(p.total_uzs)} />
      </dl>
    </div>
  );
}

function PairStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dd className="num truncate text-[17px] text-fg">{value}</dd>
      <dt className="text-[13px] text-fg-faint">{label}</dt>
    </div>
  );
}
