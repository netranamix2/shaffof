"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CountUp } from "@/components/fx/count-up";
import { Reveal } from "@/components/fx/reveal";
import { Block, Figures, PageHead } from "@/components/page-head";
import { PageShell } from "@/components/page-shell";
import { useSettings } from "@/components/providers";
import { ErrorBox, Loading } from "@/components/query-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { fmtDate, fmtInt, fmtPct, plural } from "@/lib/format";
import type { Company } from "@/lib/types";

export default function CompanyPage() {
  const { key } = useParams<{ key: string }>();
  const decoded = decodeURIComponent(key);
  const { mask } = useSettings();
  const q = useQuery({ queryKey: ["company", decoded, mask], queryFn: () => api.company(decoded) });

  return (
    <PageShell>
      <button
        type="button"
        onClick={() => history.back()}
        className="group inline-flex items-center gap-2 text-[14px] text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4 stroke-[1.5] transition-transform group-hover:-translate-x-0.5" />
        Назад
      </button>
      <div className="mt-6">
        {q.isLoading ? <Loading rows={6} /> : q.error ? <ErrorBox error={q.error} /> : <CompanyView c={q.data!} />}
      </div>
    </PageShell>
  );
}

function CompanyView({ c }: { c: Company }) {
  const router = useRouter();

  // Privacy: individual entrepreneurs (YTT) are never displayed.
  if (c.is_individual) {
    return (
      <PageHead
        label="Профиль участника"
        title="Профиль скрыт"
        meta="Это индивидуальный предприниматель. Данные физических лиц в Tracer не показываются."
      />
    );
  }

  const tenders = [...c.tenders].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-16">
      <PageHead
        label={
          <>
            Профиль участника{c.inn ? <> · ИНН <span className="num">{c.inn}</span></> : " · ИНН не указан в протоколах"}
          </>
        }
        title={c.name}
        meta={
          c.groups.length > 0 ? (
            <>
              Входит в {c.groups.length === 1 ? "группу" : "группы"}{" "}
              {c.groups.map((g, i) => (
                <span key={g}>
                  {i > 0 && ", "}
                  <Link href={`/groups/${g}`} className="num text-fg underline decoration-white/25 underline-offset-4 hover:decoration-white">
                    {g}
                  </Link>
                </span>
              ))}
            </>
          ) : (
            "В выявленные группы не входит"
          )
        }
      />

      <Reveal>
        <Figures
          items={[
            { label: "участий в торгах", value: <CountUp value={c.participations} /> },
            { label: "побед", value: <CountUp value={c.wins} /> },
            { label: "доля побед", value: <CountUp value={c.win_rate} format={(n) => fmtPct(n, 0)} /> },
            { label: plural(c.groups.length, ["группа", "группы", "групп"]), value: <CountUp value={c.groups.length} /> },
          ]}
        />
      </Reveal>

      <div className="grid gap-16 lg:grid-cols-2 lg:gap-14">
        <Block title="С кем ходит на торги" note="общих торгов">
          <ul className="border-t border-hairline">
            {c.co_bidders.map((b) => (
              <li key={b.key} className="flex items-baseline justify-between gap-4 border-b border-hairline py-3 text-[15px]">
                <Link
                  href={`/companies/${encodeURIComponent(b.key)}`}
                  className="underline decoration-white/20 underline-offset-4 hover:decoration-white/60"
                >
                  {b.name}
                </Link>
                <span className="num text-[14px] text-fg-muted">{fmtInt(b.shared_tenders)}</span>
              </li>
            ))}
            {c.co_bidders.length === 0 && <li className="py-3 text-[14px] text-fg-muted">Нет данных</li>}
          </ul>
        </Block>
        <Block title="Заказчики" note="лотов у заказчика">
          <ul className="border-t border-hairline">
            {c.top_customers.map((x) => (
              <li key={x.key} className="flex items-baseline justify-between gap-4 border-b border-hairline py-3 text-[15px]">
                <span>{x.name}</span>
                <span className="num text-[14px] text-fg-muted">{fmtInt(x.lots)}</span>
              </li>
            ))}
            {c.top_customers.length === 0 && <li className="py-3 text-[14px] text-fg-muted">Нет данных</li>}
          </ul>
        </Block>
      </div>

      <Block title="Лоты" note={`последние ${tenders.length}`}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-0">Лот</TableHead>
              <TableHead>Дата</TableHead>
              <TableHead>Результат</TableHead>
              <TableHead className="pr-0 text-right">Риск</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tenders.map((t) => (
              <TableRow key={t.tender_id} className="group cursor-pointer" onClick={() => router.push(`/tenders/${t.tender_id}`)}>
                <TableCell className="pl-0">
                  <Link href={`/tenders/${t.tender_id}`} className="num underline decoration-white/20 underline-offset-4 group-hover:decoration-white/60">
                    № {t.tender_id}
                  </Link>
                </TableCell>
                <TableCell className="num text-fg-muted">{fmtDate(t.date)}</TableCell>
                <TableCell className={t.is_winner ? "text-fg" : "text-fg-muted"}>{t.is_winner ? "победа" : "участие"}</TableCell>
                <TableCell className="num pr-0 text-right">{t.risk}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Block>
    </div>
  );
}
