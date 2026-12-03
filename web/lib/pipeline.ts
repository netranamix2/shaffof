"use client";

// Daily data pipeline + model lifecycle: GET /pipeline/status and GET /model/info.
// Mocks mode reads web/mocks/{pipeline_status,model_info}.json (placeholder values, see below).
// Live mode calls the API; while the backend does not serve an endpoint yet (404/405/501)
// the mock file is used so the pages keep working.

import { useQuery } from "@tanstack/react-query";
import { API_BASE, ApiError, getDemoMask, USE_MOCKS } from "./api";
import type { AlertItem } from "./types";

export type RunStatus = "ok" | "partial" | "failed" | "running";
export type SourceStatus = "connected" | "needs_access";

export interface PipelineRun {
  started_at: string;
  finished_at: string | null;
  status: RunStatus;
  new_deals: number;
  new_protocols: number;
  parse_failures: number;
  new_alerts: number;
  new_high_risk: number;
}

export interface DataSource {
  id: string;
  name: string;
  status: SourceStatus;
  last_sync_at: string | null;
  deals_total: number | null;
  note: string | null;
}

export interface PipelineStatus {
  last_run: PipelineRun;
  next_run_at: string | null;
  schedule: string;
  sources: DataSource[];
  /** Last 7 runs, newest first. */
  history: { started_at: string; status: RunStatus; new_deals: number; new_alerts: number }[];
}

export interface ModelInfo {
  version: string;
  trained_at: string;
  training_data: string;
  thresholds: { high: number; medium: number; min_layers_for_high: number };
  validation: { recall_at_fpr_5: number; roc_auc_coalition: number; source: string };
  feedback: { total: number; confirmed: number; false_alarm: number; since_last_training: number };
  next_retrain: { policy: string; eta: string | null };
  history: { version: string; trained_at: string; note: string }[];
}

/** `is_new` arrives with the pipeline backend; older payloads lack it → false. */
export const isNewAlert = (a: AlertItem) => (a as AlertItem & { is_new?: boolean }).is_new === true;

/* ───────────────────────── mock data ───────────────────────── */

const TASHKENT_OFFSET_MS = 5 * 3600 * 1000; // UTC+5, no DST

/** The latest 06:00 Tashkent at or before `now`. */
function latestScheduledRun(now = Date.now()) {
  const local = new Date(now + TASHKENT_OFFSET_MS);
  let t = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 6) - TASHKENT_OFFSET_MS;
  if (t > now) t -= 24 * 3600 * 1000;
  return t;
}

function shiftIso(iso: string | null, by: number) {
  return iso ? new Date(Date.parse(iso) + by).toISOString() : iso;
}

/** last_run.started_at of the committed placeholder; a real snapshot (scripts/refresh_mocks) differs. */
const PLACEHOLDER_RUN = "2026-12-04T06:00:00+05:00";

/**
 * Mock pipeline status. While web/mocks/pipeline_status.json is the illustrative placeholder, its
 * timestamps are shifted so the last run is always the latest 06:00 Tashkent (a demo on any day
 * reads "сегодня в 06:00", as the real daily job would). A real snapshot is shown as recorded.
 */
export async function mockPipelineStatus(): Promise<PipelineStatus> {
  const raw = (await import("@/mocks/pipeline_status.json")).default as PipelineStatus;
  const s = JSON.parse(JSON.stringify(raw)) as PipelineStatus;
  if (s.last_run.started_at !== PLACEHOLDER_RUN) return s;
  const by = latestScheduledRun() - Date.parse(s.last_run.started_at);
  s.last_run.started_at = shiftIso(s.last_run.started_at, by)!;
  s.last_run.finished_at = shiftIso(s.last_run.finished_at, by);
  s.next_run_at = shiftIso(s.next_run_at, by);
  s.sources.forEach((x) => (x.last_sync_at = shiftIso(x.last_sync_at, by)));
  s.history.forEach((h) => (h.started_at = shiftIso(h.started_at, by)!));
  return s;
}

export async function mockModelInfo(): Promise<ModelInfo> {
  const raw = (await import("@/mocks/model_info.json")).default as ModelInfo;
  return JSON.parse(JSON.stringify(raw)) as ModelInfo;
}

/* ───────────────────────── fetch ───────────────────────── */

const NOT_YET = new Set([404, 405, 501]);

/** `_mock: true` marks a live-mode response that fell back to the mock file. */
async function getOrMock<T extends object>(path: string, mock: () => Promise<T>): Promise<T & { _mock?: boolean }> {
  if (USE_MOCKS) {
    await new Promise((r) => setTimeout(r, 120));
    return mock();
  }
  const res = await fetch(`${API_BASE}${path}`, { headers: { "X-Demo-Mask": getDemoMask() ? "1" : "0" } });
  if (NOT_YET.has(res.status)) return { ...(await mock()), _mock: true };
  if (!res.ok) throw new ApiError(res.status, "http_error", `HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

export function usePipelineStatus() {
  return useQuery({
    queryKey: ["pipeline-status"],
    queryFn: () => getOrMock<PipelineStatus>("/pipeline/status", mockPipelineStatus),
    // a running job is followed closely; otherwise once a minute is plenty
    refetchInterval: (q) => (USE_MOCKS ? false : q.state.data?.last_run.status === "running" ? 10_000 : 60_000),
  });
}

export function useModelInfo() {
  return useQuery({
    queryKey: ["model-info"],
    queryFn: () => getOrMock<ModelInfo>("/model/info", mockModelInfo),
  });
}

/* ───────────────────────── labels ───────────────────────── */

export const RUN_STATUS: Record<RunStatus, { label: string; dot: string; text: string }> = {
  ok: { label: "успешно", dot: "bg-ok", text: "text-ok" },
  partial: { label: "частично", dot: "bg-risk-medium", text: "text-risk-medium" },
  failed: { label: "ошибка", dot: "bg-risk-high", text: "text-risk-high" },
  running: { label: "идёт обновление", dot: "bg-amber", text: "text-amber" },
};

const dayKey = (t: number) => new Date(t + TASHKENT_OFFSET_MS).toISOString().slice(0, 10);

/** "сегодня в 06:00" / "вчера в 06:00" / "02.12 в 06:00" (Tashkent time). */
export function relDayTime(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return "—";
  const t = Date.parse(iso);
  const time = new Date(t).toLocaleTimeString("ru-RU", { timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit" });
  const d = dayKey(t);
  if (d === dayKey(now)) return `сегодня в ${time}`;
  if (d === dayKey(now - 86_400_000)) return `вчера в ${time}`;
  if (d === dayKey(now + 86_400_000)) return `завтра в ${time}`;
  const [, m, day] = d.split("-");
  return `${day}.${m} в ${time}`;
}

/** Target number of new labels in the retrain policy ("… после 50 новых отметок …"), default 50. */
export function retrainTarget(policy: string) {
  const m = policy.match(/(\d+)\s*нов/);
  return m ? Number(m[1]) : 50;
}
