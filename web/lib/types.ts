// Types mirror docs/00_API_contract.md plus the additive fields listed in
// docs/STATUS_REPORT_backend.md. The backend declares no response models, so the generated
// lib/api-types.ts (npx openapi-typescript http://localhost:8000/openapi.json -o web/lib/api-types.ts)
// only covers paths and parameters; response shapes are kept here, checked against the live API.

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
  /** Additive: lots with a category from GetTrade. */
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
  /** Additive (not in the contract): winner, lot description, currency and bidder count. */
  winner?: Party | null;
  description?: string | null;
  currency?: string;
  n_bidders?: number;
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
  /** `level` comes from the backend (additive); never derive it from `risk` here. */
  tenders: { tender_id: string; winner_key: string; risk: number; level?: Level; date?: string }[];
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
  tenders: { tender_id: string; date: string; is_winner: boolean; risk: number; level?: Level }[];
}

export interface Dossier {
  id: string;
  tender_id: string;
  lang: "ru" | "uz";
  created_at: string;
  llm_used: boolean;
  /** Additive: what the optional local LLM did (null model = template only). */
  llm?: {
    requested: boolean;
    available: boolean;
    model: string | null;
    paragraphs_rewritten: number;
    paragraphs_kept: number;
    paragraphs_rejected_by_validator: number;
  };
  validation: { passed: boolean; replaced_paragraphs: number };
  /** `source` is additive: "template" or "llm". */
  sections: { title: string; text: string; source?: string; facts: { text: string; ref: Ref }[] }[];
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
    /** Additive fields from the backend. */
    same_app?: boolean;
    same_editor?: boolean;
    signals?: string[];
    strength?: string;
  }[];
  /** "strong" | "weak" | "none" */
  verdict: string;
  demo_only?: boolean;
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
    alerts_medium?: number | null;
  }[];
  near_start_hist: { bucket: string; share: number }[];
  top_pairs: {
    customer: string;
    supplier: string;
    customer_key?: string;
    supplier_key?: string;
    category?: string;
    lots: number;
    avg_winner_to_start: number;
  }[];
}

/** Quality numbers of one model on held-out labeled data. */
export interface ModelScore {
  test_size?: number;
  precision: number;
  recall: number;
  roc_auc: number;
}

/** One simple-rule baseline; `rule_*` and `share_*` are additive. */
export interface BaselineScore {
  recall_at_fpr5: number;
  pr_auc: number;
  precision_at_top100?: number;
  rule_precision?: number;
  rule_recall?: number;
  rule_fpr?: number;
  share_lots_flagged?: number;
  share_real_lots_flagged?: number;
}

export interface SyntheticRun {
  generator: string;
  n_lots: number;
  n_injected: number;
  ours: { precision_at_top100: number; recall_at_fpr5: number; pr_auc: number };
  ours_levels?: { precision_high: number; recall_high: number; recall_medium_plus: number };
  baselines: Record<string, BaselineScore>;
  by_pattern?: Record<string, { lots: number; share_high: number; share_medium_plus: number }>;
  note?: string;
}

export interface ValidationMetrics {
  generated_at: string;
  labeled: ModelScore & {
    source: string[];
    test_size: number;
    note?: string;
    per_source?: Record<string, ModelScore>;
    out_of_domain_italy?: ModelScore;
    model_3plus_bids?: ModelScore;
    coalition_model?: ModelScore & {
      per_source?: Record<string, ModelScore>;
      out_of_domain_italy?: ModelScore;
      applied_real?: { coalitions: number; flagged: number };
    };
  };
  /** Final check on the independent generator (gen_b). */
  synthetic_in_real: SyntheticRun;
  /** Our own generator, used for tuning thresholds (additive). */
  tuning_gen_a?: SyntheticRun;
  /** Additive: top features per model (bid_model, coalition_model, risk_scoring). */
  explainability?: { model: string; feature: string; label_ru: string; importance: number }[];
  /** Additive: how importance was measured, per model. */
  explainability_method?: Record<string, string>;
  manual_review: { reviewed: number; legit_explanation_found: number; notes: string };
  real_data: {
    deals: number;
    deals_last_12m?: number;
    protocols_parsed: number;
    parse_fail_rate: number | null;
    share_near_start: number;
    share_1_2_bidders: number;
    alerts?: Record<Level, number>;
  };
}

/** POST /admin/retrain (outside the contract; demo "Переобучить" button). */
export interface RetrainResponse {
  feedback_total: number;
  used_in_training: number;
  bid_model_test_roc_auc: number;
  rescored: boolean;
}
