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
  RetrainResponse,
  Tender,
  ValidationMetrics,
  Verdict,
} from "./types";

// The offline snapshot (web/mocks, written by scripts/snapshot_api.py) is loaded lazily,
// so live mode does not ship it in the main bundle.
const loadMock = () => import("./mock");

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
  if (USE_MOCKS) return (await loadMock()).mockRequest<T>(method, path);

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

export const DEMO_SETS = {
  set_collusion: ["Kompaniya_1_taklif.docx", "Kompaniya_2_taklif.pdf", "Kompaniya_3_taklif.docx", "Kompaniya_4_taklif.pdf"],
  set_honest: ["Kompaniya_5_taklif.docx", "Kompaniya_6_kommercheskoe_predlozhenie.pdf", "Kompaniya_7_scan.pdf"],
  set_borderline: ["Kompaniya_8_forma2.docx", "Kompaniya_9_forma2.docx", "Kompaniya_1_forma2.pdf"],
} as const;
export type DemoSet = keyof typeof DEMO_SETS;

export const api = {
  health: () => request<Health>("GET", "/health"),
  dashboard: () => request<DashboardSummary>("GET", "/dashboard/summary"),
  alerts: (q: AlertsQuery = {}) =>
    request<AlertsResponse>("GET", `/alerts${qs({ sort: "-risk", limit: 50, offset: 0, ...q })}`),
  /** Every alert matching the filters: the API caps `limit` at 500, so page through `total`. */
  alertsAll: async (q: AlertsQuery = {}): Promise<AlertsResponse> => {
    const page = 500;
    const first = await api.alerts({ ...q, limit: page, offset: 0 });
    const items = [...first.items];
    while (items.length < first.total) {
      const next = await api.alerts({ ...q, limit: page, offset: items.length });
      if (!next.items.length) break;
      items.push(...next.items);
    }
    return { total: first.total, items };
  },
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
  /**
   * /documents only: the document check talks to the live backend even in mocks mode (the jury demo).
   * True if {API_BASE}/health answers within 2 s.
   */
  pingLive: async (): Promise<boolean> => {
    // A deployed page (e.g. Vercel) must not probe the visitor's own localhost: the browser
    // blocks it or asks for local-network permission. Only local pages talk to a local backend.
    const isLocal = (h: string) => h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h.endsWith(".localhost");
    try {
      if (isLocal(new URL(API_BASE).hostname) && !isLocal(window.location.hostname)) return false;
    } catch {
      return false;
    }
    try {
      const res = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(2000) });
      return res.ok;
    } catch {
      return false;
    }
  },
  /** POST /documents/check straight to the backend, regardless of USE_MOCKS. */
  checkDocumentsLive: async (files: File[]): Promise<DocumentsCheck> => {
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f));
    const res = await fetch(`${API_BASE}/documents/check`, { method: "POST", body: fd });
    if (!res.ok) {
      let msg = `Ошибка ${res.status}`;
      try {
        const j = await res.json();
        msg = j?.error?.message ?? j?.detail ?? msg;
      } catch {}
      throw new ApiError(res.status, "documents_check", msg);
    }
    return (await res.json()) as DocumentsCheck;
  },
  /**
   * Demo set check. live=true: the set's real files (web/public/demo_docs) are sent to the backend;
   * otherwise (backend down) the precomputed result from the snapshot is shown.
   */
  checkDemoSet: async (set: DemoSet, live = false): Promise<DocumentsCheck> => {
    if (live) {
      const files = await Promise.all(
        DEMO_SETS[set].map(async (name) => {
          const blob = await (await fetch(`/demo_docs/${set}/${name}`)).blob();
          return new File([blob], name, { type: blob.type });
        }),
      );
      return api.checkDocumentsLive(files);
    }
    if (USE_MOCKS) {
      await new Promise((r) => setTimeout(r, 400));
      const { DEMO_DOC_RESULTS } = await loadMock();
      return JSON.parse(JSON.stringify(DEMO_DOC_RESULTS[set])) as DocumentsCheck;
    }
    const files = await Promise.all(
      DEMO_SETS[set].map(async (name) => {
        const blob = await (await fetch(`/demo_docs/${set}/${name}`)).blob();
        return new File([blob], name, { type: blob.type });
      }),
    );
    return api.checkDocuments(files);
  },
  market: (category = "") => request<MarketOverview>("GET", `/market/overview${qs({ category })}`),
  validation: () => request<ValidationMetrics>("GET", "/validation"),
  /** Outside the contract: feedback → retrain bid models → rescore (demo button on /validation). */
  retrain: () => request<RetrainResponse>("POST", "/admin/retrain"),
};
