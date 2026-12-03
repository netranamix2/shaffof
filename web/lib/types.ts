// Types mirror docs/00_API_contract.md. Replace with generated api-types.ts once the backend is up:
// npx openapi-typescript http://localhost:8000/openapi.json -o web/lib/api-types.ts

export type Level = "high" | "medium" | "low";
export type Layer = "bids" | "behavior" | "graph" | "documents";
export type Verdict = "confirmed" | "false_alarm" | "needs_more";

export interface Ref {
  type: string;
  id: string;
  label?: string;
}

export interface Signal {
  layer: Layer;
  code: string;
  points: number;
  reason: string;
  evidence: Record<string, number | string | boolean | null>;
  refs: Ref[];
}

export interface Party {
  key: string;
  name: string;
}

export interface Health {
  status: string;
  data_until: string;
  deals: number;
  protocols_parsed: number;
  /** Optional: lots with a category from GetTrade (not in the contract yet). */
  lots_with_category?: number;
}

export interface DashboardSummary {
  period: { from: string; to: string };
  deals: number;
  tenders_with_bids: number;
  alerts: Record<Level, number>;
  overpay_total_uzs: number;
  overpay_range_uzs: [number, number];
  share_near_start: number;
  share_1_2_bidders: number;
  top_categories: { category: string; alerts_high: number }[];
}

export interface Feedback {
  verdict: Verdict;
  comment?: string;
}

export interface AlertItem {
  tender_id: string;
  date: string;
  category: string;
  region: string;
  customer: Party;
  winner: Party;
  start_price: number;
  contract_price: number;
  n_bidders: number;
  risk: number;
  level: Level;
  layers: Layer[];
  top_signals: string[];
  overpay_uzs: number;
  group_id: string | null;
  feedback: Feedback | null;
}

export interface AlertsResponse {
  total: number;
  items: AlertItem[];
}

export interface AlertsQuery {
  level?: Level | "";
  category?: string;
  region?: string;
  from?: string;
  to?: string;
  sort?: string;
  limit?: number;
  offset?: number;
}

export interface Bid {
  company: Party;
  price: number;
  price_no_vat: number;
  score: number | null;
  submitted_at: string | null;
  is_winner: boolean;
  is_reserve: boolean;
}

export interface Tender {
  tender_id: string;
  portal: string;
  url: string;
  date: string;
  category: string;
  region: string;
  method: string;
  financing: string;
  customer: Party;
  start_price: number;
  contract_price: number;
  bids: Bid[];
  risk: number;
  level: Level;
  layers: Layer[];
  signals: Signal[];
  category_norms: { median_winner_to_start: number; median_bidders: number; median_cv: number };
  overpay: { uzs: number; range: [number, number]; explanation: string } | null;
  group: { id: string; size: number; rotation: number; wins_inside: number } | null;
  pair_history: { lots: number; avg_winner_to_start: number; total_uzs: number } | null;
  dossier_id: string | null;
  feedback: Feedback | null;
}

export interface Group {
  id: string;
  members: (Party & { participations: number; wins: number })[];
  edges: { source: string; target: string; shared_tenders: number }[];
  shared_tenders: number;
  wins_inside: number;
  rotation: number;
  perennial_losers: string[];
  top_customers: (Party & { lots: number })[];
  /** `date` is not in the contract example yet; used to order the rotation timeline when present. */
  tenders: { tender_id: string; winner_key: string; risk: number; date?: string }[];
  overpay_uzs: number;
}

export interface Graph {
  nodes: { id: string; name: string; group_id: string | null; wins: number; participations: number; is_flagged: boolean }[];
  edges: { source: string; target: string; shared_tenders: number }[];
}

export interface Company {
  key: string;
  name: string;
  inn: string | null;
  is_individual: boolean;
  participations: number;
  wins: number;
  win_rate: number;
  groups: string[];
  top_customers: (Party & { lots: number })[];
  co_bidders: (Party & { shared_tenders: number })[];
  tenders: { tender_id: string; date: string; is_winner: boolean; risk: number }[];
}

export interface Dossier {
  id: string;
  tender_id: string;
  lang: "ru" | "uz";
  created_at: string;
  llm_used: boolean;
  validation: { passed: boolean; replaced_paragraphs: number };
  sections: { title: string; text: string; facts: { text: string; ref: Ref }[] }[];
}

export interface FeedbackResponse {
  ok: boolean;
  feedback_total: number;
}

export interface DocumentsCheck {
  /** `last_modified_by` is optional (docx core property; not in the contract example). */
  files: { name: string; author: string; created: string; modified: string; app: string; last_modified_by?: string }[];
  matches: {
    a: string;
    b: string;
    same_author: boolean;
    minutes_apart: number;
    text_similarity: number;
    shared_typos: string[];
  }[];
  /** "strong" | "weak" | "none" */
  verdict: string;
}

export interface MarketOverview {
  categories: {
    category: string;
    deals: number;
    median_winner_to_start: number;
    share_near_start: number;
    median_bidders: number | null;
    /** null until the scoring model has run */
    alerts_high: number | null;
  }[];
  near_start_hist: { bucket: string; share: number }[];
  top_pairs: { customer: string; supplier: string; lots: number; avg_winner_to_start: number }[];
}

export interface ValidationMetrics {
  generated_at: string;
  labeled: { source: string[]; test_size: number; precision: number; recall: number; roc_auc: number; note?: string };
  synthetic_in_real: {
    generator: string;
    n_lots: number;
    n_injected: number;
    ours: { precision_at_top100: number; recall_at_fpr5: number; pr_auc: number };
    baselines: Record<string, { recall_at_fpr5: number; pr_auc: number }>;
    note?: string;
  };
  manual_review: { reviewed: number; legit_explanation_found: number; notes: string };
  real_data: {
    deals: number;
    protocols_parsed: number;
    parse_fail_rate: number | null;
    share_near_start: number;
    share_1_2_bidders: number;
  };
}
