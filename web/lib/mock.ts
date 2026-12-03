// Mock backend: serves web/mocks/*.json (examples from docs/00_API_contract.md).
// Only used when NEXT_PUBLIC_USE_MOCKS !== "false".
import alerts from "@/mocks/alerts.json";
import companies from "@/mocks/companies.json";
import dashboard from "@/mocks/dashboard.json";
import documentsCheck from "@/mocks/documents_check.json";
import dossier from "@/mocks/dossier.json";
import dossierUz from "@/mocks/dossier_uz.json";
import docsBorderline from "@/mocks/documents_set_borderline.json";
import docsCollusion from "@/mocks/documents_set_collusion.json";
import docsHonest from "@/mocks/documents_set_honest.json";
import feedback from "@/mocks/feedback.json";
import graph from "@/mocks/graph.json";
import dossiers from "@/mocks/dossiers.json";
import group from "@/mocks/group.json";
import groups from "@/mocks/groups.json";
import health from "@/mocks/health.json";
import market from "@/mocks/market.json";
import pipelineStatus from "@/mocks/pipeline_status.json";
import tender from "@/mocks/tender.json";
import tendersExtra from "@/mocks/tenders_extra.json";
import validation from "@/mocks/validation.json";
import type { AlertItem, AlertsResponse } from "./types";

function notFound(path: string): never {
  const err = new Error(`Mock: нет данных для ${path}`) as Error & { status: number; code: string };
  err.status = 404;
  err.code = "not_found";
  throw err;
}

const tenders: Record<string, unknown> = { [tender.tender_id]: tender, ...tendersExtra };
const groupsById = groups as Record<string, unknown>;
// Snapshot dossiers are keyed "<tender_id>:<lang>"; also index them by dossier id.
const dossiersByKey = dossiers as Record<string, { id: string; tender_id: string }>;
const dossiersById: Record<string, unknown> = Object.fromEntries(Object.values(dossiersByKey).map((d) => [d.id, d]));

function dossierFor(tenderId: string, lang: string) {
  const hit = dossiersByKey[`${tenderId}:${lang}`];
  if (hit) return hit;
  // No snapshot for this tender: return the default dossier, relabelled, rather than failing on stage.
  return { ...(lang === "uz" ? dossierUz : dossier), tender_id: tenderId };
}

// A snapshot taken before the daily pipeline has no is_new / new_since_last_run: then mark the
// newest last_run.new_alerts cases of the pipeline status as new, so the two agree.
// A snapshot that carries is_new (scripts/refresh_mocks) is used as is.
type MaybeNew = AlertItem & { is_new?: boolean };
const SNAPSHOT_HAS_NEW = (alerts.items as MaybeNew[]).some((a) => typeof a.is_new === "boolean");
const NEW_IDS = new Set(
  SNAPSHOT_HAS_NEW
    ? (alerts.items as MaybeNew[]).filter((a) => a.is_new).map((a) => a.tender_id)
    : (alerts.items as AlertItem[])
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date) || b.risk - a.risk)
        .slice(0, pipelineStatus.last_run.new_alerts)
        .map((a) => a.tender_id),
);
const NEW_SINCE_LAST_RUN =
  (dashboard as { new_since_last_run?: number }).new_since_last_run ?? NEW_IDS.size;

function filterAlerts(sp: URLSearchParams): AlertsResponse {
  let items = (alerts.items as AlertItem[]).map((a) => ({ ...a, is_new: NEW_IDS.has(a.tender_id) }));
  const level = sp.get("level");
  const category = sp.get("category");
  const region = sp.get("region");
  const from = sp.get("from");
  const to = sp.get("to");
  if (level) items = items.filter((a) => a.level === level);
  if (category) items = items.filter((a) => a.category === category);
  if (region) items = items.filter((a) => a.region === region);
  if (from) items = items.filter((a) => a.date >= from);
  if (to) items = items.filter((a) => a.date <= to);

  const sort = sp.get("sort") ?? "-risk";
  const desc = sort.startsWith("-");
  const field = sort.replace(/^-/, "") as keyof AlertItem;
  items.sort((a, b) => {
    const x = a[field] as number | string;
    const y = b[field] as number | string;
    return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1);
  });

  const total = items.length;
  const offset = Number(sp.get("offset") ?? 0);
  const limit = Number(sp.get("limit") ?? 50);
  return { total, items: items.slice(offset, offset + limit) };
}

/** Mock results of POST /documents/check for the three demo sets (extracted from data/demo_docs). */
export const DEMO_DOC_RESULTS = {
  set_collusion: docsCollusion,
  set_honest: docsHonest,
  set_borderline: docsBorderline,
};

export async function mockRequest<T>(method: string, fullPath: string): Promise<T> {
  await new Promise((r) => setTimeout(r, 120));
  const [path, query = ""] = fullPath.split("?");
  const sp = new URLSearchParams(query);
  const seg = path.split("/").filter(Boolean).map(decodeURIComponent);

  const out = ((): unknown => {
    if (method === "GET") {
      if (path === "/health") return health;
      if (path === "/dashboard/summary") return { ...dashboard, new_since_last_run: NEW_SINCE_LAST_RUN };
      if (path === "/alerts") return filterAlerts(sp);
      if (path === "/graph") return graph;
      if (path === "/market/overview") return market;
      if (path === "/validation") return validation;
      if (seg[0] === "tenders" && seg.length === 2) return tenders[seg[1]] ?? notFound(path);
      if (seg[0] === "groups" && seg.length === 2) return groupsById[seg[1]] ?? { ...group, id: seg[1] };
      if (seg[0] === "companies" && seg.length === 2)
        return (companies as Record<string, unknown>)[seg[1]] ?? notFound(path);
      if (seg[0] === "dossiers" && seg.length === 2) return dossiersById[seg[1]] ?? dossier;
    }
    if (method === "POST") {
      if (seg[0] === "tenders" && seg[2] === "dossier") return dossierFor(seg[1], sp.get("lang") ?? "ru");
      if (seg[0] === "tenders" && seg[2] === "feedback") return feedback;
      if (path === "/documents/check") return documentsCheck;
    }
    return notFound(path);
  })();

  // Deep copy so callers can't mutate the imported module data.
  return JSON.parse(JSON.stringify(out)) as T;
}
