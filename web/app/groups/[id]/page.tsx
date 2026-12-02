"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { motion, useInView, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useRef } from "react";
import { CountUp } from "@/components/fx/count-up";
import { Reveal } from "@/components/fx/reveal";
import { Block, Figures, PageHead } from "@/components/page-head";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox, Loading } from "@/components/query-state";
import type { GLink, GNode } from "@/components/tender/force-group-canvas";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { fmtDate, fmtInt, fmtMoney, fmtPct, plural } from "@/lib/format";
import type { Group } from "@/lib/types";
import { cn } from "@/lib/utils";

const ForceGroupCanvas = dynamic(() => import("@/components/tender/force-group-canvas"), {
  ssr: false,
  loading: () => <div className="h-[420px]" />,
});

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const { mask } = useSettings();
  const q = useQuery({ queryKey: ["group", id, mask], queryFn: () => api.group(id) });

  return (
    <PageShell>
      <BackLink />
      <div className="mt-6">
        {q.isLoading ? <Loading rows={6} /> : q.error ? <ErrorBox error={q.error} /> : <GroupView g={q.data!} />}
      </div>
    </PageShell>
  );
}

function BackLink() {
  return (
    <Link href="/alerts" className="group inline-flex items-center gap-2 text-[14px] text-fg-muted transition-colors hover:text-fg">
      <ArrowLeft className="h-4 w-4 stroke-[1.5] transition-transform group-hover:-translate-x-0.5" />К ленте
    </Link>
  );
}

function GroupView({ g }: { g: Group }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const names = useMemo(() => new Map(g.members.map((m) => [m.key, m.name])), [g.members]);
  const losers = useMemo(() => new Set(g.perennial_losers), [g.perennial_losers]);
  const size = g.members.length;

  const { nodes, links } = useMemo(() => {
    const nodes: GNode[] = g.members.map((m) => ({
      id: m.key,
      name: m.name,
      wins: m.wins,
      loser: losers.has(m.key),
      isWinner: !losers.has(m.key),
    }));
    const links: GLink[] = g.edges.map((e) => ({ source: e.source, target: e.target, shared: e.shared_tenders }));
    return { nodes, links };
  }, [g, losers]);

  return (
    <div className="space-y-16">
      <PageHead
        label={
          <>
            Группа компаний · <span className="num">{g.id}</span>
          </>
        }
        title={
          <>
            {size} {plural(size, ["компания ходит", "компании ходят", "компаний ходят"])} на торги вместе
          </>
        }
        meta="Компании, которые раз за разом участвуют в одних и тех же торгах. Победы внутри группы распределяются по очереди, часть участников не выигрывает никогда."
      />

      <Reveal>
        <Figures
          items={[
            { label: "общих торгов", value: <CountUp value={g.shared_tenders} /> },
            { label: "побед остаются внутри группы", value: <CountUp value={g.wins_inside} format={(n) => fmtPct(n, 0)} /> },
            { label: "ротация побед", value: <CountUp value={g.rotation} format={(n) => fmtPct(n, 0)} /> },
            {
              label: "возможная переплата по лотам группы",
              value: g.overpay_uzs ? <CountUp value={g.overpay_uzs} format={(n) => fmtMoney(n)} /> : "—",
            },
          ]}
        />
      </Reveal>

      <Block title="Граф совместных торгов" note="размер — число побед · полые — вечные проигравшие · наведите на компанию">
        <div className="-mx-4 sm:mx-0">
          <ForceGroupCanvas
            nodes={nodes}
            links={links}
            height={420}
            reduce={!!reduce}
            sizeByWins
            onNodeClick={(key) => router.push(`/companies/${encodeURIComponent(key)}`)}
          />
        </div>
      </Block>

      <Block title="Победы по очереди" note="лоты группы по дате; точка — кто выиграл">
        <RotationTimeline g={g} names={names} />
      </Block>

      <div className="grid gap-16 lg:grid-cols-2 lg:gap-14">
        <Block title="Вечные проигравшие" note="участвуют, но не выигрывают">
          <ul className="border-t border-hairline">
            {g.members
              .filter((m) => losers.has(m.key))
              .map((m) => (
                <li key={m.key} className="flex items-baseline justify-between gap-4 border-b border-hairline py-3 text-[15px]">
                  <CompanyLink k={m.key} name={m.name} />
                  <span className="num text-[14px] text-fg-muted">
                    {fmtInt(m.participations)} участий · {fmtInt(m.wins)} побед
                  </span>
                </li>
              ))}
            {g.perennial_losers.length === 0 && <li className="py-3 text-[14px] text-fg-muted">Нет</li>}
          </ul>
        </Block>
        <Block title="Главные заказчики" note="лотов группы у заказчика">
          <ul className="border-t border-hairline">
            {g.top_customers.map((c) => (
              <li key={c.key} className="flex items-baseline justify-between gap-4 border-b border-hairline py-3 text-[15px]">
                <span>{c.name}</span>
                <span className="num text-[14px] text-fg-muted">{fmtInt(c.lots)}</span>
              </li>
            ))}
          </ul>
        </Block>
      </div>

      <Block title="Лоты группы" note={`${g.tenders.length} ${plural(g.tenders.length, ["лот", "лота", "лотов"])}`}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-0">Лот</TableHead>
              <TableHead>Дата</TableHead>
              <TableHead>Победитель</TableHead>
              <TableHead className="pr-0 text-right">Риск</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortByDate(g.tenders)
              .reverse()
              .map((t) => (
                <TableRow key={t.tender_id} className="group cursor-pointer" onClick={() => router.push(`/tenders/${t.tender_id}`)}>
                  <TableCell className="pl-0">
                    <Link href={`/tenders/${t.tender_id}`} className="num underline decoration-white/20 underline-offset-4 group-hover:decoration-white/60">
                      № {t.tender_id}
                    </Link>
                  </TableCell>
                  <TableCell className="num text-fg-muted">{t.date ? fmtDate(t.date) : "—"}</TableCell>
                  <TableCell>{names.get(t.winner_key) ?? "—"}</TableCell>
                  <TableCell className="num pr-0 text-right">{t.risk}</TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Block>
    </div>
  );
}

function CompanyLink({ k, name }: { k: string; name: string }) {
  return (
    <Link
      href={`/companies/${encodeURIComponent(k)}`}
      className="underline decoration-white/20 underline-offset-4 transition-colors hover:decoration-white/60"
    >
      {name}
    </Link>
  );
}

function sortByDate(ts: Group["tenders"]) {
  return [...ts].sort((a, b) => (a.date ?? a.tender_id).localeCompare(b.date ?? b.tender_id));
}

/**
 * Win rotation: one lane per member that has won, one column per lot in date order.
 * The winner of each lot is a dot in its lane; a thread connects consecutive winners,
 * so a "1 → 2 → 3 → 1 …" staircase reads at a glance.
 */
function RotationTimeline({ g, names }: { g: Group; names: Map<string, string> }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const reduce = useReducedMotion();
  const play = inView || !!reduce;

  const lots = sortByDate(g.tenders);
  const lanes = g.members.filter((m) => lots.some((t) => t.winner_key === m.key)).map((m) => m.key);
  const unknown = lots.some((t) => !lanes.includes(t.winner_key));
  if (unknown) lanes.push("__other");
  const laneOf = (k: string) => (lanes.includes(k) ? lanes.indexOf(k) : lanes.length - 1);
  const LANE = 44;
  const H = lanes.length * LANE;
  const x = (i: number) => ((i + 0.5) / lots.length) * 100;
  const y = (k: string) => laneOf(k) * LANE + LANE / 2;
  const datesMissing = lots.some((t) => !t.date);

  if (lots.length < 2) return <div className="text-[14px] text-fg-muted">Недостаточно лотов для ротации</div>;

  return (
    <div ref={ref} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="grid min-w-[640px] grid-cols-[120px_1fr] gap-x-4">
        <div>
          {lanes.map((k) => (
            <div key={k} className="flex items-center truncate text-[14px] text-fg-muted" style={{ height: LANE }}>
              {k === "__other" ? "вне группы" : names.get(k)}
            </div>
          ))}
        </div>
        <div className="relative" style={{ height: H }}>
          {lanes.map((k, i) => (
            <div key={k} className="absolute inset-x-0 h-px bg-hairline" style={{ top: i * LANE + LANE / 2 }} />
          ))}
          {/* the thread is revealed left to right with a clip, so the stretched SVG stays exact */}
          <motion.div
            className="absolute inset-0"
            initial={reduce ? false : { clipPath: "inset(0 100% 0 0)" }}
            animate={play ? { clipPath: "inset(0 0% 0 0)", transitionEnd: { clipPath: "none" } } : {}}
            transition={{ duration: 1.6, ease: "easeInOut", delay: 0.2 }}
          >
            <svg className="h-full w-full overflow-visible" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" aria-hidden>
              <polyline
                points={lots.map((t, i) => `${x(i)},${y(t.winner_key)}`).join(" ")}
                fill="none"
                stroke="rgba(232,238,247,0.45)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </motion.div>
          {lots.map((t, i) => (
            <Link
              key={t.tender_id}
              href={`/tenders/${t.tender_id}`}
              title={`Лот ${t.tender_id}${t.date ? `, ${fmtDate(t.date)}` : ""}: ${names.get(t.winner_key) ?? "вне группы"}`}
              className="group absolute -translate-x-1/2 -translate-y-1/2 p-2"
              style={{ left: `${x(i)}%`, top: y(t.winner_key) }}
            >
              <motion.span
                className="block h-3 w-3 rounded-full bg-fg ring-4 ring-[#08111f] transition-transform group-hover:scale-125"
                initial={reduce ? false : { opacity: 0, scale: 0.4 }}
                animate={play ? { opacity: 1, scale: 1 } : {}}
                transition={{ delay: 0.2 + (i / lots.length) * 1.6, duration: 0.3 }}
              />
            </Link>
          ))}
        </div>
        <div />
        <div className="relative mt-2 h-10 border-t border-hairline">
          {lots.map((t, i) => (
            <div key={t.tender_id} className="absolute top-2 -translate-x-1/2 text-center" style={{ left: `${x(i)}%` }}>
              <div className="num text-[13px] text-fg-faint">{t.date ? fmtDate(t.date).slice(0, 5) : `№${t.tender_id.slice(-3)}`}</div>
            </div>
          ))}
        </div>
      </div>
      <div className={cn("mt-2 text-[13px] text-fg-faint", !datesMissing && "hidden")}>
        Дат лотов нет в ответе API — порядок по номеру лота.
      </div>
    </div>
  );
}
