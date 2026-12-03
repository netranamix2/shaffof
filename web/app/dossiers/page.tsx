"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, FileSignature } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { StatusChip } from "@/components/case-ui";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox } from "@/components/query-state";
import { LEVEL_TEXT } from "@/components/risk";
import { EmptyState, Panel, Skeleton, ViewHeader } from "@/components/ui/panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { caseNumber, useCases } from "@/lib/cases";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Dossiers ("служебные записки") per case: ready ones open, others link to the case to build one. */
export default function DossiersPage() {
  const { mask } = useSettings();
  const { get } = useCases();
  const all = useQuery({ queryKey: ["alerts-all", mask], queryFn: () => api.alerts({ limit: 500 }) });

  const rows = useMemo(
    () =>
      (all.data?.items ?? [])
        .map((a) => {
          const c = get(a.tender_id, a);
          const made = c?.log.filter((e) => e.action === "Сформировано досье").at(-1);
          return { a, c, made };
        })
        .sort((x, y) => Number(!!y.c?.dossier_id) - Number(!!x.c?.dossier_id) || y.a.risk - x.a.risk),
    [all.data, get],
  );
  const ready = rows.filter((r) => r.c?.dossier_id).length;

  return (
    <PageShell>
      <ViewHeader
        title="Досье"
        meta="Служебные записки по делам: факты с источниками, проверка фактов, правовая квалификация (ЗРУ-850, ст. 19)."
      />
      <Panel icon={<FileSignature />} title={`Дела · досье сформировано: ${ready}`} info="Досье формируется на странице дела кнопкой «Сформировать досье». Текст собирается по шаблону; каждый факт сверяется с данными." bodyClassName="px-4 pb-2 pt-1">
        {all.isLoading ? (
          <div className="space-y-2 py-2">
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
          </div>
        ) : all.error ? (
          <ErrorBox error={all.error} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<FileSignature />} title="Дел нет" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-0">Дело</TableHead>
                <TableHead>Категория</TableHead>
                <TableHead>Статус</TableHead>
                <TableHead className="text-right">Риск</TableHead>
                <TableHead>Досье</TableHead>
                <TableHead className="pr-0 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ a, c, made }) => (
                <TableRow key={a.tender_id}>
                  <TableCell className="num pl-0">{caseNumber(a.tender_id, a.date)}</TableCell>
                  <TableCell className="max-w-[260px] truncate">{a.category}</TableCell>
                  <TableCell>{c && <StatusChip status={c.status} />}</TableCell>
                  <TableCell className={cn("num text-right font-medium", LEVEL_TEXT[a.level])}>{a.risk}</TableCell>
                  <TableCell className="text-fg-muted">
                    {c?.dossier_id ? (
                      <span>
                        <span className="num text-fg">{c.dossier_id}</span>
                        {made && <span className="num text-fg-faint"> · {fmtDateTime(made.at)}</span>}
                      </span>
                    ) : (
                      <span className="text-fg-faint">не сформировано</span>
                    )}
                  </TableCell>
                  <TableCell className="pr-0 text-right">
                    <Link
                      href={c?.dossier_id ? `/dossiers/${c.dossier_id}` : `/tenders/${a.tender_id}`}
                      className="inline-flex items-center gap-1 text-[14.5px] text-fg-muted transition-colors hover:text-fg"
                    >
                      {c?.dossier_id ? "Открыть" : "К делу"} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
    </PageShell>
  );
}
