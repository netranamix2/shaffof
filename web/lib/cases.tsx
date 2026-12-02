"use client";

// Case management layer (client-side demo workflow). Each alert is a case with a status,
// an assignee and an audit log. Seeds come from mocks/cases.json; investigator actions are
// kept in localStorage so they survive navigation. The verdict itself is still sent to the
// API (POST /tenders/{id}/feedback) — this store only records the workflow around it.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import seeds from "@/mocks/cases.json";
import { LAYERS } from "./labels";
import type { Layer, Verdict } from "./types";

export type CaseStatus = "new" | "in_progress" | "confirmed" | "false_alarm" | "needs_more";

export const STATUS_LABEL: Record<CaseStatus, string> = {
  new: "Новый",
  in_progress: "В работе",
  confirmed: "Подтверждён",
  false_alarm: "Ложная тревога",
  needs_more: "Нужно больше данных",
};

export const VERDICT_STATUS: Record<Verdict, CaseStatus> = {
  confirmed: "confirmed",
  false_alarm: "false_alarm",
  needs_more: "needs_more",
};

export interface LogEntry {
  at: string;
  actor: string;
  action: string;
  detail?: string;
}

export interface CaseRecord {
  status: CaseStatus;
  assignee: string | null;
  created_at: string;
  dossier_id: string | null;
  log: LogEntry[];
}

/** What a case is derived from when there is no seed or saved state. */
export interface CaseSource {
  tender_id: string;
  date: string;
  risk: number;
  layers: Layer[];
  feedback?: { verdict: Verdict } | null;
}

export const CURRENT_USER = "Следователь 1";
const LS_KEY = "tracer.cases.v1";

/** Stable, readable case number: TR-<year>-<last 4 digits of the lot>. */
export function caseNumber(tenderId: string, date?: string) {
  const year = date?.slice(0, 4) || "2026";
  return `TR-${year}-${tenderId.replace(/\D/g, "").slice(-4).padStart(4, "0")}`;
}

function derive(src: CaseSource): CaseRecord {
  const letters = LAYERS.filter((l) => src.layers.includes(l.id)).map((l) => l.letter);
  const created = `${src.date}T08:00:00+05:00`;
  return {
    status: src.feedback ? VERDICT_STATUS[src.feedback.verdict] : "new",
    assignee: null,
    created_at: created,
    dossier_id: null,
    log: [
      {
        at: created,
        actor: "Система",
        action: "Дело заведено",
        detail: `Риск ${src.risk} из 100${letters.length ? `, слои ${letters.join(", ")}` : ""}`,
      },
    ],
  };
}

interface Ctx {
  get: (id: string, src?: CaseSource) => CaseRecord | null;
  update: (id: string, base: CaseRecord, patch: Partial<Omit<CaseRecord, "log">>, entry?: Omit<LogEntry, "at" | "actor">) => void;
}

const CasesContext = createContext<Ctx | null>(null);

export function CasesProvider({ children }: { children: React.ReactNode }) {
  const [saved, setSaved] = useState<Record<string, CaseRecord>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) setSaved(JSON.parse(raw));
    } catch {
      /* corrupted storage: start clean */
    }
  }, []);

  const get = useCallback(
    (id: string, src?: CaseSource): CaseRecord | null =>
      saved[id] ?? ((seeds as Record<string, CaseRecord>)[id] as CaseRecord | undefined) ?? (src ? derive(src) : null),
    [saved],
  );

  const update = useCallback<Ctx["update"]>((id, base, patch, entry) => {
    setSaved((prev) => {
      const cur = prev[id] ?? base;
      const log = entry ? [...cur.log, { at: new Date().toISOString(), actor: CURRENT_USER, ...entry }] : cur.log;
      const next = { ...prev, [id]: { ...cur, ...patch, log } };
      localStorage.setItem(LS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const value = useMemo(() => ({ get, update }), [get, update]);
  return <CasesContext.Provider value={value}>{children}</CasesContext.Provider>;
}

export function useCases() {
  const ctx = useContext(CasesContext);
  if (!ctx) throw new Error("useCases must be used inside <CasesProvider>");
  return ctx;
}

/** One case with its workflow actions. */
export function useCase(src: CaseSource | null | undefined) {
  const { get, update } = useCases();
  const rec = src ? get(src.tender_id, src) : null;

  const actions = useMemo(() => {
    if (!src || !rec) return null;
    const id = src.tender_id;
    return {
      take: () =>
        update(
          id,
          rec,
          { status: "in_progress", assignee: CURRENT_USER },
          { action: "Взято в работу", detail: `Статус: ${STATUS_LABEL[rec.status]} → ${STATUS_LABEL.in_progress}` },
        ),
      mark: (v: Verdict, feedbackTotal?: number) =>
        update(
          id,
          rec,
          { status: VERDICT_STATUS[v], assignee: rec.assignee ?? CURRENT_USER },
          {
            action: "Отметка",
            detail: `Статус: ${STATUS_LABEL[rec.status]} → ${STATUS_LABEL[VERDICT_STATUS[v]]}${
              feedbackTotal != null ? ` · отзыв сохранён для дообучения (всего ${feedbackTotal})` : ""
            }`,
          },
        ),
      dossier: (dossierId: string) =>
        update(id, rec, { dossier_id: dossierId }, { action: "Сформировано досье", detail: `Служебная записка ${dossierId}, проверка фактов пройдена` }),
      note: (action: string, detail?: string) => update(id, rec, {}, { action, detail }),
    };
  }, [src, rec, update]);

  const updated_at = rec?.log.length ? rec.log[rec.log.length - 1].at : rec?.created_at;
  return { rec, updated_at, actions };
}
