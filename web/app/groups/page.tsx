"use client";

import { useQuery } from "@tanstack/react-query";
import { Network } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox } from "@/components/query-state";
import { LEVEL_TEXT } from "@/components/risk";
import { EmptyState, Panel, Skeleton, ViewHeader } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { fmtDate, fmtMoney, plural } from "@/lib/format";
import type { AlertItem } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Groups that appear in the case feed (the API has no group list; it is derived from alerts). */
export default function GroupsPage() {
  const { mask } = useSettings();
  const router = useRouter();
  const all = useQuery({ queryKey: ["alerts-all", mask], queryFn: () => api.alerts({ limit: 500 }) });

  const groups = useMemo(() => {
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

  return (
    <PageShell>
      <ViewHeader title="Группы компаний" meta="Группы совместных торгов, в которые входят победители дел из ленты." />
      <Panel
        icon={<Network />} title="Группы в ленте"
        info="Группа — сообщество в графе совместных участий: компании, которые регулярно встречаются в одних и тех же торгах."
        csv={() => ({
          filename: "tracer_groups",
          rows: groups.map((g) => ({ group_id: g.id, cases: g.items.length, max_risk: g.top.risk, overpay_uzs: g.overpay, last_case: g.last })),
        })}
        bodyClassName="px-4 pb-2 pt-1"
      >
        {all.isLoading ? (
          <div className="space-y-2 py-2">
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
          </div>
        ) : all.error ? (
          <ErrorBox error={all.error} />
        ) : groups.length === 0 ? (
          <EmptyState icon={<Network />} title="Групп нет">Победители дел в ленте не входят в выявленные группы.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-0">Группа</TableHead>
                <TableHead>Дел в ленте</TableHead>
                <TableHead>Категории</TableHead>
                <TableHead>Последнее дело</TableHead>
                <TableHead className="text-right">Переплата по делам</TableHead>
                <TableHead className="pr-0 text-right">Макс. риск</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map((g) => (
                <TableRow key={g.id} className="group cursor-pointer" onClick={() => router.push(`/groups/${g.id}`)}>
                  <TableCell className="pl-0">
                    <Link href={`/groups/${g.id}`} className="num underline decoration-white/20 underline-offset-4 group-hover:decoration-white/60">
                      {g.id}
                    </Link>
                  </TableCell>
                  <TableCell className="num">
                    {g.items.length} <span className="font-sans text-fg-faint">{plural(g.items.length, ["дело", "дела", "дел"])}</span>
                  </TableCell>
                  <TableCell className="max-w-[280px] truncate text-fg-muted">{[...new Set(g.items.map((a) => a.category))].join(", ")}</TableCell>
                  <TableCell className="num text-fg-muted">{fmtDate(g.last)}</TableCell>
                  <TableCell className="num text-right">{fmtMoney(g.overpay)}</TableCell>
                  <TableCell className={cn("num pr-0 text-right font-medium", LEVEL_TEXT[g.top.level])}>{g.top.risk}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
    </PageShell>
  );
}
