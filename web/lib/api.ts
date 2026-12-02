import type {
  AlertsQuery,
  AlertsResponse,
  Company,
  DashboardSummary,
  DocumentsCheck,
  Dossier,
  FeedbackResponse,
  Graph,
  Group,
  Health,
  MarketOverview,
  Tender,
  ValidationMetrics,
  Verdict,
} from "./types";
import { mockRequest } from "./mock";

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

// Mocks are on unless explicitly disabled, so a fresh clone works without the backend.
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS !== "false";

// Demo mask (X-Demo-Mask: 1) is on by default. The settings provider updates it;
// query keys include the mask so toggling refetches.
let demoMask = true;
export function setDemoMask(on: boolean) {
  demoMask = on;
}
export function getDemoMask() {
  return demoMask;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

type Method = "GET" | "POST";

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  if (USE_MOCKS) return mockRequest<T>(method, path);

  const headers: Record<string, string> = { "X-Demo-Mask": demoMask ? "1" : "0" };
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${API_BASE}${path}`, { method, headers, body: payload });
  if (!res.ok) {
    let code = "http_error";
    let message = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      code = err?.error?.code ?? code;
      message = err?.error?.message ?? message;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, code, message);
  }
  return res.json() as Promise<T>;
}

function qs(params: Record<string, string | number | undefined | null>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export const api = {
  health: () => request<Health>("GET", "/health"),
  dashboard: () => request<DashboardSummary>("GET", "/dashboard/summary"),
  alerts: (q: AlertsQuery = {}) =>
    request<AlertsResponse>("GET", `/alerts${qs({ sort: "-risk", limit: 50, offset: 0, ...q })}`),
  tender: (id: string) => request<Tender>("GET", `/tenders/${encodeURIComponent(id)}`),
  group: (id: string) => request<Group>("GET", `/groups/${encodeURIComponent(id)}`),
  graph: (center: string, depth = 2, minShared = 2) =>
    request<Graph>("GET", `/graph${qs({ center, depth, min_shared: minShared })}`),
  company: (key: string) => request<Company>("GET", `/companies/${encodeURIComponent(key)}`),
  createDossier: (tenderId: string, lang: "ru" | "uz" = "ru", useLlm = false) =>
    request<Dossier>(
      "POST",
      `/tenders/${encodeURIComponent(tenderId)}/dossier${qs({ lang, use_llm: String(useLlm) })}`,
    ),
  dossier: (id: string) => request<Dossier>("GET", `/dossiers/${encodeURIComponent(id)}`),
  feedback: (tenderId: string, verdict: Verdict, comment = "") =>
    request<FeedbackResponse>("POST", `/tenders/${encodeURIComponent(tenderId)}/feedback`, { verdict, comment }),
  checkDocuments: (files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f));
    return request<DocumentsCheck>("POST", "/documents/check", fd);
  },
  market: (category = "") => request<MarketOverview>("GET", `/market/overview${qs({ category })}`),
  validation: () => request<ValidationMetrics>("GET", "/validation"),
};
