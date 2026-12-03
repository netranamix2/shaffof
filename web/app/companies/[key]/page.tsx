"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, EyeOff, Gavel, Network, Percent, Rows3, ShieldAlert, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CountUp } from "@/components/fx/count-up";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox } from "@/components/query-state";
import { LEVEL_TEXT } from "@/components/risk";
import { EmptyState, Kpis, Panel, Sparkline, ViewHeader, ViewSkeleton } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { caseNumber } from "@/lib/cases";
import { fmtDate, fmtInt, fmtPct, plural } from "@/lib/format";
import type { Company } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function CompanyPage() {
  const { key } = useParams<{ key: string }>();
  const decoded = decodeURIComponent(key);
  const { mask } = useSettings();
  const q = useQuery({ queryKey: ["company", decoded, mask], queryFn: () => api.company(decoded) });
  return <PageShell>{q.isLoading ? <ViewSkeleton /> : q.error ? <ErrorBox error={q.error} /> : <CompanyView c={q.data!} />}</PageShell>;
}

function CompanyView({ c }: { c: Company }) {
  const router = useRouter();

  // Privacy: individual entrepreneurs (YTT) are never displayed.
  if (c.is_individual) {
    return (
      <Panel icon={<EyeOff />} title="Профиль участника">
        <EmptyState icon={<EyeOff />} title="Профиль скрыт">
          Это индивидуальный предприниматель. Данные физических лиц в Shaffof не показываются.
        </EmptyState>
      </Panel>
    );
  }

  const tenders = [...c.tenders].sort((a, b) => b.date.localeCompare(a.date));
  const trend = [...c.tenders].sort((a, b) => a.date.localeCompare(b.date)).map((t) => t.risk);
  const maxShared = Math.max(1, ...c.co_bidders.map((b) => b.shared_tenders));
  const maxLots = Math.max(1, ...c.top_customers.map((x) => x.lots));

  return (
    <>
      <ViewHeader
        title={c.name}
        meta={
          <>
            Профиль участника ·{" "}
            {c.inn ? (
              <span className="num">ИНН {c.inn}</span>
            ) : c.key.startsWith("inn:") ? (
              "ИНН скрыт в демо-режиме"
            ) : (
              "ИНН не указан в протоколах (проигравшие участники — только по названию)"
            )}
          </>
        }
      >
        <div className="mt-2 flex flex-wrap gap-1.5">
          {c.groups.length ? (
            c.groups.map((g) => (
              <Link
                key={g}
                href={`/groups/${g}`}
                className="num inline-flex h-6 items-center rounded-md bg-white/[0.06] px-2 text-[13.5px] text-fg ring-1 ring-inset ring-line-strong transition-colors hover:bg-white/[0.1]"
              >
                группа {g}
              </Link>
            ))
          ) : (
            <span className="text-[14px] text-fg-faint">в выявленные группы не входит</span>
          )}
        </div>
      </ViewHeader>

      <div className="space-y-4 lg:space-y-6">
        <Kpis
          items={[
            { icon: <Gavel />, label: "Участий в торгах", value: <CountUp value={c.participations} /> },
            { icon: <Trophy />, label: "Побед", value: <CountUp value={c.wins} /> },
            { icon: <Percent />, label: "Доля побед", value: <CountUp value={c.win_rate} format={(n) => fmtPct(n, 0)} /> },
            {
              icon: <ShieldAlert />,
              label: "Риск лотов",
              value: trend.length ? <CountUp value={Math.max(...trend)} /> : "—",
              note: "максимум по лотам ниже",
              spark: <span className="block h-full" title="риск лотов по дате"><Sparkline values={trend} width={200} height={48} stretch /></span>,
            },
            { icon: <Network />, label: plural(c.groups.length, ["Группа", "Группы", "Групп"]), value: <CountUp value={c.groups.length} /> },
          ]}
        />

        <div className="grid grid-cols-12 gap-4 lg:gap-6">
          <Panel
            className="col-span-12 lg:col-span-6"
            icon={<Users />} title="С кем ходит на торги"
            info="Компании, с которыми эта компания чаще всего участвует в одних и тех же торгах."
            csv={() => ({ filename: `shaffof_${c.key}_co_bidders`, rows: c.co_bidders.map((b) => ({ key: b.key, name: b.name, shared_tenders: b.shared_tenders })) })}
          >
            {c.co_bidders.length ? (
              <ul className="-my-1">
                {c.co_bidders.map((b) => (
                  <li key={b.key} className="border-b border-line py-2 text-[15px] last:border-0">
                    <div className="flex items-baseline justify-between gap-4">
                      <Link href={`/companies/${encodeURIComponent(b.key)}`} className="truncate underline decoration-white/20 underline-offset-4 hover:decoration-white/60">
                        {b.name}
                      </Link>
                      <span className="num text-[14px] text-fg-muted">{fmtInt(b.shared_tenders)} общих торгов</span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                      <div className="h-full rounded-full bg-white/50" style={{ width: `${(b.shared_tenders / maxShared) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Нет данных" className="py-4" />
            )}
          </Panel>
          <Panel className="col-span-12 lg:col-span-6" icon={<Building2 />} title="Заказчики" info="Заказчики, в чьих торгах компания участвовала чаще всего.">
            {c.top_customers.length ? (
              <ul className="-my-1">
                {c.top_customers.map((x) => (
                  <li key={x.key} className="border-b border-line py-2 text-[15px] last:border-0">
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="truncate">{x.name}</span>
                      <span className="num text-[14px] text-fg-muted">{fmtInt(x.lots)} лотов</span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                      <div className="h-full rounded-full bg-white/50" style={{ width: `${(x.lots / maxLots) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Нет данных" className="py-4" />
            )}
          </Panel>

          <Panel
            className="col-span-12"
            icon={<Rows3 />} title={`Лоты · последние ${tenders.length}`}
            csv={() => ({ filename: `shaffof_${c.key}_lots`, rows: tenders.map((t) => ({ tender_id: t.tender_id, date: t.date, result: t.is_winner ? "win" : "participation", risk: t.risk })) })}
            bodyClassName="px-4 pb-2 pt-1"
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-0">Дело</TableHead>
                  <TableHead>Лот</TableHead>
                  <TableHead>Дата</TableHead>
                  <TableHead>Результат</TableHead>
                  <TableHead className="pr-0 text-right">Риск</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tenders.map((t) => (
                  <TableRow key={t.tender_id} className="group cursor-pointer" onClick={() => router.push(`/tenders/${t.tender_id}`)}>
                    <TableCell className="num pl-0 text-fg-muted">{caseNumber(t.tender_id, t.date)}</TableCell>
                    <TableCell>
                      <Link href={`/tenders/${t.tender_id}`} className="num underline decoration-white/20 underline-offset-4 group-hover:decoration-white/60">
                        № {t.tender_id}
                      </Link>
                    </TableCell>
                    <TableCell className="num text-fg-muted">{fmtDate(t.date)}</TableCell>
                    <TableCell>
                      {t.is_winner ? (
                        <span className="rounded bg-white/[0.08] px-1.5 py-px text-[13.5px] text-fg">победа</span>
                      ) : (
                        <span className="text-[14px] text-fg-faint">участие</span>
                      )}
                    </TableCell>
                    <TableCell className={cn("num pr-0 text-right font-medium", t.level && LEVEL_TEXT[t.level])}>{t.risk}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>
        </div>
      </div>
    </>
  );
}
