"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { ArrowRight, Download, Network } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useMemo } from "react";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox } from "@/components/query-state";
import { RiskChip } from "@/components/risk";
import { EmptyState, Skeleton, ViewHeader } from "@/components/ui/panel";
import { api } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { fmtDate, fmtMoney, fmtPct, plural } from "@/lib/format";
import { groupNumber, groupProfile, memberLetter, shortRegion } from "@/lib/groups";
import type { AlertItem, Group } from "@/lib/types";
import { cn } from "@/lib/utils";

type Row = {
  id: string;
  items: AlertItem[];
  top: AlertItem;
  overpay: number;
  last: string;
  winners: number;
};

/** Groups that appear in the case feed (the API has no group list; it is derived from alerts). */
export default function GroupsPage() {
  const { mask } = useSettings();
  const all = useQuery({ queryKey: ["alerts-all", mask], queryFn: () => api.alertsAll() });

  const groups = useMemo<Row[]>(() => {
    const m = new Map<string, AlertItem[]>();
    for (const a of all.data?.items ?? []) if (a.group_id) m.set(a.group_id, [...(m.get(a.group_id) ?? []), a]);
    return [...m.entries()]
      .map(([id, items]) => {
        const top = [...items].sort((a, b) => b.risk - a.risk)[0];
        return {
          id,
          items,
          top,
          overpay: items.reduce((s, a) => s + a.overpay_uzs, 0),
          last: items.map((a) => a.date).sort().at(-1)!,
          winners: new Set(items.map((a) => a.winner.name)).size,
        };
      })
      .sort((a, b) => b.top.risk - a.top.risk);
  }, [all.data]);

  // Members, rotation and customers come from GET /groups/{id}; cards render before they arrive.
  const details = useQueries({
    queries: groups.map((g) => ({ queryKey: ["group", g.id, mask], queryFn: () => api.group(g.id), staleTime: 5 * 60_000 })),
  });

  const exportCsv = () =>
    downloadCsv(
      "shaffof_groups",
      groups.map((g) => ({ group_id: g.id, cases: g.items.length, max_risk: g.top.risk, overpay_uzs: g.overpay, last_case: g.last })),
    );

  return (
    <PageShell>
      <ViewHeader
        title="Группы компаний"
        meta="Фирмы, которые раз за разом участвуют в одних и тех же торгах и делят победы. Самые рискованные — сверху."
        actions={
          groups.length > 0 && (
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-paper px-3.5 text-[14px] text-fg-muted shadow-[0_1px_2px_rgba(16,24,64,0.04)] transition-colors hover:border-amber/30 hover:text-fg active:scale-[0.98]"
            >
              <Download className="h-4 w-4" /> CSV
            </button>
          )
        }
      />
      {all.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[248px] rounded-2xl" />
          ))}
        </div>
      ) : all.error ? (
        <ErrorBox error={all.error} />
      ) : groups.length === 0 ? (
        <div className="panel">
          <EmptyState icon={<Network />} title="Групп нет">
            Победители дел в ленте не входят в выявленные группы.
          </EmptyState>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 lg:gap-5 2xl:grid-cols-3">
          {groups.map((g, i) => (
            <GroupCard key={g.id} g={g} d={details[i]?.data} i={i} />
          ))}
        </div>
      )}
    </PageShell>
  );
}

function GroupCard({ g, d, i }: { g: Row; d?: Group; i: number }) {
  const reduce = useReducedMotion();
  const p = groupProfile(g.items);
  const losers = new Set(d?.perennial_losers ?? []);
  const members = d ? [...d.members].sort((a, b) => b.wins - a.wins || b.participations - a.participations) : [];
  const topCustomer = d?.top_customers[0];
  const facts: string[] = [];
  if (d) facts.push(`${d.members.length} ${plural(d.members.length, ["фирма", "фирмы", "фирм"])}`);
  if (topCustomer?.lots) facts.push(`${topCustomer.lots} ${plural(topCustomer.lots, ["победа", "победы", "побед"])} у одного заказчика`);
  if (d && d.wins_inside > 0) facts.push(`${fmtPct(d.wins_inside, 0)} побед внутри группы`);
  if (!d) facts.push(`${g.items.length} ${plural(g.items.length, ["дело", "дела", "дел"])} в ленте`);

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }}
      transition={{ duration: 0.45, delay: Math.min(i, 8) * 0.05, ease: [0.16, 1, 0.3, 1] }}
    >
      <Link href={`/groups/${g.id}`} className="panel lift group flex h-full flex-col p-5 outline-none focus-visible:ring-2 focus-visible:ring-amber/40">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <h2 className="text-[19px] font-semibold tracking-[-0.025em] text-fg">Группа {groupNumber(g.id)}</h2>
              <span className="num text-[12px] text-fg-faint" title="Внутренний номер группы в API">
                {g.id}
              </span>
            </div>
            <div className="mt-0.5 text-[14.5px] leading-snug text-fg-muted">
              {[p.category, p.region && shortRegion(p.region)].filter(Boolean).join(" · ")}
            </div>
          </div>
          <RiskChip level={g.top.level} risk={g.top.risk} />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div className="flex shrink-0 -space-x-2">
            {!d && [0, 1, 2].map((k) => <span key={k} className="h-8 w-8 animate-pulse rounded-full bg-[#EDF0F7] ring-2 ring-paper" />)}
            {members.slice(0, 6).map((m, k) => {
              const loser = losers.has(m.key);
              return (
                <span
                  key={m.key}
                  title={`${m.name}${loser ? " · вечный проигравший" : ""}`}
                  className={cn(
                    "grid h-8 w-8 place-items-center rounded-full text-[12.5px] font-semibold ring-2 ring-paper",
                    loser ? "bg-surface-2 text-fg-faint" : "bg-accent-grad text-on-accent shadow-[0_3px_8px_-3px_rgba(59,91,253,0.6)]",
                  )}
                >
                  {memberLetter(k)}
                </span>
              );
            })}
            {members.length > 6 && (
              <span className="num grid h-8 w-8 place-items-center rounded-full bg-surface-2 text-[12px] text-fg-muted ring-2 ring-paper">+{members.length - 6}</span>
            )}
          </div>
          <p className="min-w-0 text-[14px] leading-snug text-fg">{facts.join(" · ")}</p>
        </div>

        <RotationStrip d={d} />

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
          <div className="min-w-0">
            <div className="text-[12.5px] text-fg-faint">Возможная переплата по делам</div>
            <div className="num text-[18px] font-semibold tracking-[-0.02em] text-fg">{fmtMoney(g.overpay)}</div>
          </div>
          <div className="text-right text-[13px] text-fg-faint">
            <div>
              {g.items.length} {plural(g.items.length, ["дело", "дела", "дел"])} · последнее <span className="num">{fmtDate(g.last)}</span>
            </div>
            <div className="mt-0.5 inline-flex items-center gap-1 font-medium text-amber">
              Открыть группу <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

/** Tiny rotation strip: one cell per group lot by date, coloured by which member won it. */
function RotationStrip({ d }: { d?: Group }) {
  if (!d) return <div className="mt-4 h-[38px] animate-pulse rounded-lg bg-[#EDF0F7]" />;
  const lots = [...d.tenders].sort((a, b) => (a.date ?? a.tender_id).localeCompare(b.date ?? b.tender_id)).slice(-28);
  if (lots.length < 2) return <div className="mt-4 h-[38px]" />;
  const order = [...d.members].sort((a, b) => b.wins - a.wins || b.participations - a.participations).map((m) => m.key);
  const shades = ["#3B5BFD", "#6D5BFF", "#8FA2FF", "#B7C3FF", "#D3DAFF"];
  return (
    <div className="mt-4">
      <div className="flex h-5 gap-[3px]">
        {lots.map((t) => {
          const k = order.indexOf(t.winner_key);
          return (
            <span
              key={t.tender_id}
              className="min-w-0 flex-1 rounded-[4px]"
              style={{ background: k >= 0 ? shades[Math.min(k, shades.length - 1)] : "#E6E9F2" }}
              title={`Лот ${t.tender_id}${t.date ? `, ${fmtDate(t.date)}` : ""}: ${k >= 0 ? `победила фирма ${memberLetter(k)}` : "победитель вне группы"}`}
            />
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-between text-[12px] text-fg-faint">
        <span>кто выигрывал лоты группы, по времени →</span>
        <span className="num">{lots.length} {plural(lots.length, ["лот", "лота", "лотов"])}</span>
      </div>
    </div>
  );
}
