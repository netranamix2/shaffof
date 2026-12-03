"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, FileSearch, Network, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSettings } from "@/components/providers";
import companiesMock from "@/mocks/companies.json";
import { api, USE_MOCKS } from "@/lib/api";
import { caseNumber } from "@/lib/cases";
import { cn } from "@/lib/utils";

type Hit = { kind: "case" | "company" | "group"; href: string; title: string; sub: string; hay: string };

const KIND = {
  case: { label: "Дела", Icon: FileSearch },
  company: { label: "Компании", Icon: Building2 },
  group: { label: "Группы", Icon: Network },
} as const;

/**
 * Global search "Лот, ИНН или компания". Client-side over what the API already returned
 * (alerts list; with mocks also the company profiles). "/" focuses it, ↑/↓ + Enter navigate.
 */
export function GlobalSearch({ className }: { className?: string }) {
  const router = useRouter();
  const { mask } = useSettings();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const all = useQuery({ queryKey: ["alerts-all", mask], queryFn: () => api.alertsAll() });

  const index = useMemo(() => {
    const hits: Hit[] = [];
    const companies = new Map<string, Hit>();
    const groups = new Map<string, Hit>();
    const addCompany = (key: string, name: string, sub: string) => {
      if (companies.has(key)) return;
      const inn = key.startsWith("inn:") ? key.slice(4) : "";
      companies.set(key, {
        kind: "company",
        href: `/companies/${encodeURIComponent(key)}`,
        title: name,
        sub: inn ? `ИНН ${inn}` : sub,
        hay: `${name} ${inn} ${key}`.toLowerCase(),
      });
    };
    for (const a of all.data?.items ?? []) {
      const no = caseNumber(a.tender_id, a.date);
      hits.push({
        kind: "case",
        href: `/tenders/${a.tender_id}`,
        title: `${no} · лот ${a.tender_id}`,
        sub: `${a.category} · ${a.winner.name}`,
        hay: `${no} ${a.tender_id} ${a.category} ${a.winner.name} ${a.customer.name}`.toLowerCase(),
      });
      addCompany(a.winner.key, a.winner.name, "победитель");
      if (a.group_id && !groups.has(a.group_id))
        groups.set(a.group_id, {
          kind: "group",
          href: `/groups/${a.group_id}`,
          title: `Группа ${a.group_id.replace(/^g_?/i, "")}`,
          sub: `группа совместных торгов · ${a.group_id}`,
          hay: `группа ${a.group_id} ${a.group_id.replace(/^g_?/i, "")}`.toLowerCase(),
        });
    }
    if (USE_MOCKS) {
      for (const c of Object.values(companiesMock as Record<string, { key: string; name: string; is_individual: boolean }>)) {
        if (!c.is_individual) addCompany(c.key, c.name, "участник торгов");
      }
    }
    return [...hits, ...companies.values(), ...groups.values()];
  }, [all.data]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return index.filter((h) => h.hay.includes(s)).slice(0, 9);
  }, [index, q]);

  useEffect(() => setCursor(0), [q]);

  // "/" focuses the search unless the user is typing somewhere else.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable;
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        input.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (h: Hit) => {
    router.push(h.href);
    setOpen(false);
    setQ("");
    input.current?.blur();
  };

  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[1.75] text-fg-faint" />
      <input
        ref={input}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setCursor((c) => Math.min(c + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setCursor((c) => Math.max(c - 1, 0));
          } else if (e.key === "Enter" && results[cursor]) {
            go(results[cursor]);
          } else if (e.key === "Escape") {
            setOpen(false);
            input.current?.blur();
          }
        }}
        placeholder="Лот, ИНН или компания"
        aria-label="Поиск: лот, ИНН или компания"
        className="h-9 w-full rounded-lg border border-line-strong bg-white/[0.04] pl-8 pr-9 text-[15px] text-fg placeholder:text-fg-faint transition-colors focus:border-white/30 focus:bg-white/[0.06] focus:outline-none"
      />
      <kbd className="num pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-line-strong px-1.5 text-[12.5px] text-fg-faint sm:block">
        /
      </kbd>
      {open && q.trim() && (
        <div className="glass !absolute left-0 right-0 top-full z-50 mt-2 max-h-[60vh] overflow-auto !rounded-lg p-1.5 sm:min-w-[420px]">
          {results.length === 0 ? (
            <div className="px-3 py-4 text-[14.5px] text-fg-faint">Ничего не найдено по «{q.trim()}»</div>
          ) : (
            (["case", "company", "group"] as const).map((kind) => {
              const part = results.filter((r) => r.kind === kind);
              if (!part.length) return null;
              const { label, Icon } = KIND[kind];
              return (
                <div key={kind} className="py-1">
                  <div className="px-2.5 pb-1 text-[13px] text-fg-faint">{label}</div>
                  {part.map((h) => {
                    const i = results.indexOf(h);
                    return (
                      <button
                        key={h.href}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => go(h)}
                        onMouseEnter={() => setCursor(i)}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left",
                          i === cursor ? "bg-white/[0.08]" : "hover:bg-white/[0.05]",
                        )}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 stroke-[1.75] text-fg-faint" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14.5px] text-fg">{h.title}</span>
                          <span className="block truncate text-[13.5px] text-fg-faint">{h.sub}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
