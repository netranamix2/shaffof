"use client";

import { Building2, Coins, Gavel, Network, Repeat, Rows3, ShieldAlert, Trophy, UserX, Users } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { CountUp } from "@/components/fx/count-up";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox } from "@/components/query-state";
import { RiskChip } from "@/components/risk";
import type { GLink, GNode } from "@/components/tender/force-group-canvas";
import { EmptyState, Kpis, Money, Panel, Sparkline, ViewHeader, ViewSkeleton } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { caseNumber } from "@/lib/cases";
import { fmtDate, fmtInt, fmtMoney, fmtPct, plural } from "@/lib/format";
import { groupNumber, groupProfile, memberLetter, shortRegion } from "@/lib/groups";
import type { Group } from "@/lib/types";
import { cn } from "@/lib/utils";

const ForceGroupCanvas = dynamic(() => import("@/components/tender/force-group-canvas"), {
  ssr: false,
  loading: () => <div className="h-[480px]" />,
});

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const { mask } = useSettings();
  const q = useQuery({ queryKey: ["group", id, mask], queryFn: () => api.group(id) });
  return <PageShell>{q.isLoading ? <ViewSkeleton /> : q.error ? <ErrorBox error={q.error} /> : <GroupView g={q.data!} />}</PageShell>;
}

function sortByDate(ts: Group["tenders"]) {
  return [...ts].sort((a, b) => (a.date ?? a.tender_id).localeCompare(b.date ?? b.tender_id));
}

function GroupView({ g }: { g: Group }) {
  const router = useRouter();
  const { mask } = useSettings();
  const all = useQuery({ queryKey: ["alerts-all", mask], queryFn: () => api.alertsAll() });
  const profile = useMemo(() => groupProfile((all.data?.items ?? []).filter((a) => a.group_id === g.id)), [all.data, g.id]);
  const names = useMemo(() => new Map(g.members.map((m) => [m.key, m.name])), [g.members]);
  const losers = useMemo(() => new Set(g.perennial_losers), [g.perennial_losers]);
  const lots = useMemo(() => sortByDate(g.tenders), [g.tenders]);
  const size = g.members.length;

  const { nodes, links } = useMemo(() => {
    const nodes: GNode[] = g.members.map((m) => ({ id: m.key, name: m.name, wins: m.wins, loser: losers.has(m.key), isWinner: !losers.has(m.key) }));
    const links: GLink[] = g.edges.map((e) => ({ source: e.source, target: e.target, shared: e.shared_tenders }));
    return { nodes, links };
  }, [g, losers]);

  const members = [...g.members].sort((a, b) => b.wins - a.wins || b.participations - a.participations);

  return (
    <>
      <ViewHeader
        title={
          <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span>
              Группа {groupNumber(g.id)}
              {[profile.category, profile.region && shortRegion(profile.region)].filter(Boolean).map((s) => (
                <span key={s} className="text-fg-muted"> · {s}</span>
              ))}
            </span>
            <span className="num text-[14px] font-normal tracking-normal text-fg-faint" title="Внутренний номер группы в API">
              {g.id}
            </span>
          </span>
        }
        meta={`${size} ${plural(size, ["компания", "компании", "компаний"])}, которые раз за разом участвуют в одних и тех же торгах. Победы распределяются по очереди, часть участников не выигрывает никогда.`}
      />

      <div className="space-y-4 lg:space-y-6">
        <Kpis
          items={[
            { icon: <Gavel />, label: "Общих торгов", value: <CountUp value={g.shared_tenders} />, explain: "Сколько раз фирмы группы встречались в одних торгах." },
            {
              icon: <Trophy />,
              label: "Побед внутри группы",
              value: <CountUp value={g.wins_inside} format={(n) => fmtPct(n, 0)} />,
              explain: "Когда фирмы группы соревнуются, победа почти всегда остаётся у своих.",
            },
            {
              icon: <Repeat />,
              label: "Ротация побед",
              value: <CountUp value={g.rotation} format={(n) => fmtPct(n, 0)} />,
              hot: g.rotation >= 0.8,
              explain: "Насколько победы переходят по очереди от одной фирмы к другой.",
            },
            {
              icon: <ShieldAlert />,
              label: "Риск лотов группы",
              value: lots.length ? <CountUp value={Math.max(...lots.map((t) => t.risk))} /> : "—",
              note: `максимум · ${lots.length} ${plural(lots.length, ["лот", "лота", "лотов"])}`,
              spark: lots.length > 2 ? <span className="block h-full" title="риск лотов группы по дате, от старых к новым"><Sparkline values={lots.map((t) => t.risk)} width={96} height={40} stretch /></span> : undefined,
              explain: "Линия ниже — риск каждого лота группы по дате.",
            },
            {
              icon: <Coins />,
              label: "Возможная переплата",
              value: g.overpay_uzs ? <Money text={fmtMoney(g.overpay_uzs)} /> : "—",
              explain: "Сравнение с конкурентными лотами тех же категорий.",
            },
          ]}
        />

        <div className="grid grid-cols-12 gap-4 lg:gap-6">
          <Panel
            className="col-span-12 xl:col-span-8"
            icon={<Network />} title="Граф совместных торгов"
            info="Размер узла — число побед; полые узлы — вечные проигравшие; толщина связи — число общих торгов. Наведите на компанию, чтобы выделить её связи; клик открывает профиль."
            expandable
            bodyClassName="p-0"
          >
            <ForceGroupCanvas
              nodes={nodes}
              links={links}
              height={480}
              sizeByWins
              onNodeClick={(key) => router.push(`/companies/${encodeURIComponent(key)}`)}
            />
          </Panel>

          <Panel
            className="col-span-12 xl:col-span-4"
            icon={<Users />} title="Участники"
            csv={() => ({
              filename: `shaffof_group_${g.id}_members`,
              rows: members.map((m) => ({ key: m.key, name: m.name, participations: m.participations, wins: m.wins, perennial_loser: losers.has(m.key) })),
            })}
            bodyClassName="px-3 py-2"
          >
            <ul>
              {members.map((m, k) => {
                const loser = losers.has(m.key);
                const share = m.participations ? m.wins / m.participations : 0;
                return (
                  <li key={m.key}>
                    <Link
                      href={`/companies/${encodeURIComponent(m.key)}`}
                      className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors duration-200 hover:bg-[#F5F7FD]"
                    >
                      <span
                        className={cn(
                          "grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12.5px] font-semibold",
                          loser ? "bg-surface-2 text-fg-faint ring-1 ring-inset ring-line-strong" : "bg-accent-grad text-on-accent shadow-[0_3px_8px_-3px_rgba(59,91,253,0.6)]",
                        )}
                      >
                        {memberLetter(k)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className="truncate text-[15px] text-fg">{m.name}</span>
                          {loser && <span className="shrink-0 rounded-full bg-surface-2 px-1.5 text-[11.5px] text-fg-faint ring-1 ring-inset ring-line">вечный проигравший</span>}
                        </span>
                        <span className="num mt-0.5 block text-[13px] text-fg-faint">
                          {fmtInt(m.participations)} участий · {fmtInt(m.wins)} побед
                        </span>
                      </span>
                      <span className="num shrink-0 text-right text-[15px] font-semibold text-fg" title="доля побед">
                        {fmtPct(share, 0)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel
            className="col-span-12"
            icon={<Repeat />} title="Победы по очереди"
            info="Каждая колонка — лот группы по дате, каждая строка — компания. Заполненная точка — кто выиграл лот; линия соединяет победителей подряд, поэтому очередь «1 → 2 → 3 → 1…» видна сразу. Пустые строки — компании, которые не выигрывают."
          >
            <RotationMatrix lots={lots} members={members} losers={losers} names={names} />
          </Panel>

          <Panel
            className="col-span-12 xl:col-span-8"
            icon={<Rows3 />} title="Лоты группы"
            csv={() => ({
              filename: `shaffof_group_${g.id}_lots`,
              rows: lots.map((t) => ({ tender_id: t.tender_id, date: t.date ?? "", winner: names.get(t.winner_key) ?? t.winner_key, risk: t.risk })),
            })}
            bodyClassName="px-4 pb-2 pt-1"
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-0">Дело</TableHead>
                  <TableHead>Лот</TableHead>
                  <TableHead>Дата</TableHead>
                  <TableHead>Победитель</TableHead>
                  <TableHead className="pr-0 text-right">Риск</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...lots].reverse().map((t) => (
                  <TableRow key={t.tender_id} className="group cursor-pointer" onClick={() => router.push(`/tenders/${t.tender_id}`)}>
                    <TableCell className="num pl-0 text-fg-muted">{caseNumber(t.tender_id, t.date)}</TableCell>
                    <TableCell>
                      <Link href={`/tenders/${t.tender_id}`} className="num underline decoration-white/20 underline-offset-4 group-hover:decoration-white/60">
                        № {t.tender_id}
                      </Link>
                    </TableCell>
                    <TableCell className="num text-fg-muted">{t.date ? fmtDate(t.date) : "—"}</TableCell>
                    <TableCell>{names.get(t.winner_key) ?? "вне группы"}</TableCell>
                    <TableCell className="pr-0 text-right">
                      {t.level ? <RiskChip level={t.level} risk={t.risk} size="sm" /> : <span className="num font-medium">{t.risk}</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>

          <div className="col-span-12 space-y-4 lg:space-y-6 xl:col-span-4">
            <Panel icon={<UserX />} title="Вечные проигравшие" info="Участвуют в торгах группы, но не выигрывают — типичное прикрытие.">
              {g.perennial_losers.length ? (
                <ul className="-my-1">
                  {g.members
                    .filter((m) => losers.has(m.key))
                    .map((m) => (
                      <li key={m.key} className="flex items-baseline justify-between gap-4 border-b border-line py-2 text-[15px] last:border-0">
                        <CompanyLink k={m.key} name={m.name} />
                        <span className="num text-[14px] text-fg-muted">
                          {fmtInt(m.participations)} участий · {fmtInt(m.wins)} побед
                        </span>
                      </li>
                    ))}
                </ul>
              ) : (
                <EmptyState title="Нет" className="py-3" />
              )}
            </Panel>
            <Panel icon={<Building2 />} title="Главные заказчики" info="Заказчики, у которых группа чаще всего выигрывает.">
              <ul className="-my-1">
                {g.top_customers.map((c) => {
                  const max = Math.max(...g.top_customers.map((x) => x.lots), 1);
                  return (
                    <li key={c.key} className="border-b border-line py-2 text-[15px] last:border-0">
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="truncate">{c.name}</span>
                        <span className="num text-[14px] text-fg-muted">{fmtInt(c.lots)} лотов</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#EEF1F7]">
                        <div className="bg-accent-grad h-full rounded-full" style={{ width: `${(c.lots / max) * 100}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          </div>
        </div>
      </div>
    </>
  );
}

function CompanyLink({ k, name }: { k: string; name: string }) {
  return (
    <Link href={`/companies/${encodeURIComponent(k)}`} className="truncate underline decoration-white/20 underline-offset-4 transition-colors hover:decoration-white/60">
      {name}
    </Link>
  );
}

/**
 * Win rotation as a member × lot matrix. Every cell has a faint guide tick; the lot winner's
 * cell holds a filled dot (a link to the case). A thread joins consecutive winners so the
 * staircase reads at a glance. Dots render immediately; only their fade-in is animated.
 */
function RotationMatrix({
  lots,
  members,
  losers,
  names,
}: {
  lots: Group["tenders"];
  members: Group["members"];
  losers: Set<string>;
  names: Map<string, string>;
}) {
  const reduce = useReducedMotion();
  if (lots.length < 2) return <EmptyState title="Недостаточно лотов для ротации" className="py-6" />;

  const rows = members.map((m) => m.key);
  if (lots.some((t) => !names.has(t.winner_key))) rows.push("__other");
  const rowOf = (k: string) => (rows.includes(k) ? rows.indexOf(k) : rows.length - 1);
  const ROW = 36;
  const H = rows.length * ROW;
  const N = lots.length;
  const x = (i: number) => ((i + 0.5) / N) * 100;
  const y = (k: string) => rowOf(k) * ROW + ROW / 2;
  const datesMissing = lots.some((t) => !t.date);

  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <div className="grid min-w-[680px] grid-cols-[150px_minmax(0,1fr)] gap-x-3">
        {/* row labels */}
        <div>
          {rows.map((k) => (
            <div key={k} className="flex items-center gap-2 truncate text-[14px]" style={{ height: ROW }}>
              <span className={cn("h-2 w-2 shrink-0 rounded-full", k === "__other" ? "bg-decor" : losers.has(k) ? "border border-fg-faint" : "bg-accent-grad")} />
              <span className={cn("truncate", losers.has(k) ? "text-fg-faint" : "text-fg-muted")}>{k === "__other" ? "вне группы" : names.get(k)}</span>
            </div>
          ))}
        </div>

        {/* matrix */}
        <div className="relative" style={{ height: H }}>
          {rows.map((k, r) => (
            <div key={k} className={cn("absolute inset-x-0 border-t border-line", r % 2 === 1 && "bg-white/[0.015]")} style={{ top: r * ROW, height: ROW }} />
          ))}
          <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))` }}>
            {lots.map((t) => (
              <div key={t.tender_id} className="relative border-l border-line/60 first:border-l-0">
                {rows.map((k) => (
                  <span key={k} className="absolute left-1/2 h-[3px] w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-decor" style={{ top: y(k) }} />
                ))}
              </div>
            ))}
          </div>
          <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" aria-hidden>
            <motion.polyline
              points={lots.map((t, i) => `${x(i)},${y(t.winner_key)}`).join(" ")}
              fill="none"
              stroke="rgba(59,91,253,0.5)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.3 }}
            />
          </svg>
          {lots.map((t, i) => (
            <Link
              key={t.tender_id}
              href={`/tenders/${t.tender_id}`}
              title={`Лот ${t.tender_id}${t.date ? `, ${fmtDate(t.date)}` : ""}: победил ${names.get(t.winner_key) ?? "участник вне группы"} · риск ${t.risk}`}
              className="group absolute z-10 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
              style={{ left: `${x(i)}%`, top: y(t.winner_key) }}
            >
              <motion.span
                className="bg-accent-grad block h-3.5 w-3.5 rounded-full shadow-[0_2px_6px_-1px_rgba(59,91,253,0.55)] ring-[3px] ring-paper transition-transform group-hover:scale-125"
                initial={reduce ? false : { opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 + i * 0.05, duration: 0.25 }}
              />
            </Link>
          ))}
        </div>

        {/* lot axis */}
        <div />
        <div className="grid border-t border-line-strong pt-1.5" style={{ gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))` }}>
          {lots.map((t) => (
            <div key={t.tender_id} className="num truncate text-center text-[13px] text-fg-faint">
              {t.date ? fmtDate(t.date).slice(0, 5) : `№${t.tender_id.slice(-3)}`}
            </div>
          ))}
        </div>
      </div>
      {datesMissing && <div className="mt-2 text-[13.5px] text-fg-faint">Дат лотов нет в ответе API — порядок по номеру лота.</div>}
    </div>
  );
}
