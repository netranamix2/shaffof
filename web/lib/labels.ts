import type { Layer } from "./types";

// Short Russian labels for signal codes (docs/00_API_contract.md, section 2).
export const SIGNAL_LABELS: Record<string, string> = {
  bid_model_high: "Модель ставок: картельный профиль",
  low_bid_spread: "Малый разброс ставок",
  small_winner_gap: "Малый отрыв победителя",
  cover_bids: "Прикрывающие ставки",
  bid_skew: "Асимметрия ставок",
  near_start_price: "Цена у стартовой",
  few_bidders: "Мало участников",
  pair_concentration: "Устойчивая пара заказчик–поставщик",
  fast_submissions: "Быстрая подача заявок",
  equal_prices: "Одинаковые цены",
  equal_scores: "Одинаковые баллы",
  category_anomaly: "Аномалия в категории",
  rotation_in_group: "Ротация побед в группе",
  group_wins_inside: "Группа выигрывает внутри себя",
  perennial_loser: "Вечный проигравший",
  customer_lock: "Закрепление за заказчиком",
  same_author: "Один автор документов",
  close_creation_time: "Документы созданы почти одновременно",
  same_typos: "Одинаковые опечатки",
  same_app: "Одна программа у всех файлов",
  same_editor: "Один редактор документов",
  text_similarity: "Похожий текст заявок",
};

// Uzbek (Latin) labels for the same codes.
export const SIGNAL_LABELS_UZ: Record<string, string> = {
  bid_model_high: "Takliflar modeli: kartel profili",
  low_bid_spread: "Takliflar tarqoqligi past",
  small_winner_gap: "G'olibning farqi kichik",
  cover_bids: "Qoplovchi (soxta) takliflar",
  bid_skew: "Takliflar asimmetriyasi",
  near_start_price: "Narx boshlang'ich narxga yaqin",
  few_bidders: "Ishtirokchilar kam",
  pair_concentration: "Barqaror buyurtmachi–yetkazib beruvchi juftligi",
  fast_submissions: "Arizalar tez topshirilgan",
  equal_prices: "Bir xil narxlar",
  equal_scores: "Bir xil ballar",
  category_anomaly: "Toifadagi anomaliya",
  rotation_in_group: "Guruhda g'alabalar navbatma-navbat",
  group_wins_inside: "Guruh o'z ichida yutadi",
  perennial_loser: "Doimiy yutqazuvchi",
  customer_lock: "Buyurtmachiga biriktirilgan",
  same_author: "Hujjatlar muallifi bir xil",
  close_creation_time: "Hujjatlar deyarli bir vaqtda yaratilgan",
  same_typos: "Bir xil imlo xatolari",
  same_app: "Barcha fayllar bitta dasturda",
  same_editor: "Hujjatlarni bitta odam tahrirlagan",
  text_similarity: "Arizalar matni o'xshash",
};

/** Never shows a raw code: unknown codes become "Сигнал: …" with spaces instead of underscores. */
export const signalLabel = (code: string, lang: "ru" | "uz" = "ru") =>
  (lang === "uz" ? SIGNAL_LABELS_UZ[code] : undefined) ??
  SIGNAL_LABELS[code] ??
  `${lang === "uz" ? "Signal" : "Сигнал"}: ${code.replace(/_/g, " ")}`;

export const LAYERS: { id: Layer; letter: string }[] = [
  { id: "bids", letter: "A" },
  { id: "behavior", letter: "B" },
  { id: "graph", letter: "C" },
  { id: "documents", letter: "D" },
];

// Evidence keys → readable label and format. Keys in EVIDENCE_HIDDEN are scoring internals
// (base-rate correction) and are not shown to the investigator.
type EvidenceFmt = "pct" | "int" | "num" | "uzs" | "min" | "bool";
export const EVIDENCE: Record<string, { label: string; fmt: EvidenceFmt }> = {
  cv: { label: "Разброс ставок (CV)", fmt: "pct" },
  category_median_cv: { label: "Разброс · норма категории", fmt: "pct" },
  median_cv_pct: { label: "Разброс · норма категории", fmt: "num" },
  z: { label: "z-оценка к категории", fmt: "num" },
  n_bids: { label: "Ставок в протоколе", fmt: "int" },
  winner_to_start: { label: "Итоговая / стартовая", fmt: "pct" },
  category_median: { label: "Норма категории", fmt: "num" },
  category_share_near_start: { label: "Таких лотов в категории", fmt: "pct" },
  n_bidders: { label: "Участников", fmt: "int" },
  wins_with_customer: { label: "Побед у заказчика", fmt: "int" },
  customer_lots: { label: "Лотов заказчика", fmt: "int" },
  group_lots: { label: "Из них выиграла группа", fmt: "int" },
  share: { label: "Доля", fmt: "pct" },
  pair_share: { label: "Доля пары у заказчика", fmt: "pct" },
  category_median_share: { label: "Доля · норма категории", fmt: "pct" },
  pair_avg_winner_to_start: { label: "Цена пары к стартовой", fmt: "pct" },
  pair_total_uzs: { label: "Сумма лотов пары", fmt: "uzs" },
  pair_lots: { label: "Лотов пары", fmt: "int" },
  winner_gap: { label: "Отрыв победителя", fmt: "pct" },
  category_median_gap: { label: "Отрыв · норма категории", fmt: "pct" },
  median_winner_gap_pct: { label: "Отрыв · норма категории", fmt: "num" },
  spread_above_winner: { label: "Разброс над победителем", fmt: "pct" },
  rd: { label: "Относительное расстояние", fmt: "num" },
  skew: { label: "Асимметрия", fmt: "num" },
  category_median_skew: { label: "Асимметрия · норма", fmt: "num" },
  rotation: { label: "Ротация побед в группе", fmt: "pct" },
  wins_inside: { label: "Побед внутри группы", fmt: "pct" },
  group_size: { label: "Компаний в группе", fmt: "int" },
  members: { label: "Компаний в группе", fmt: "int" },
  shared_tenders: { label: "Совместных лотов", fmt: "int" },
  shared_lots: { label: "Совместных лотов", fmt: "int" },
  perennial_losers: { label: "Вечных проигравших", fmt: "int" },
  min_gap_minutes: { label: "Между заявками", fmt: "min" },
  minutes_apart: { label: "Между заявками", fmt: "min" },
  category_median_minutes: { label: "Между заявками · норма", fmt: "min" },
  min_price_diff: { label: "Разница цен", fmt: "pct" },
  same_price: { label: "Цена тоже совпадает", fmt: "bool" },
  bidders_same_score: { label: "Участников с равным баллом", fmt: "int" },
  score: { label: "Балл", fmt: "num" },
  price: { label: "Цена", fmt: "uzs" },
  p_collusion: { label: "Вероятность по модели", fmt: "pct" },
  p_coalition: { label: "Вероятность по модели троек", fmt: "pct" },
  anomaly_percentile: { label: "Перцентиль в категории", fmt: "pct" },
  model: { label: "Модель", fmt: "num" },
};
export const EVIDENCE_HIDDEN = new Set(["base_rate_factor", "category_signal_rate", "overall_signal_rate"]);

/** Evidence as display rows: labelled, formatted, internals dropped. */
export function evidenceRows(evidence: Record<string, unknown>): { key: string; label: string; value: string }[] {
  const pct = (x: number) => `${(x * 100).toLocaleString("ru-RU", { maximumFractionDigits: Math.abs(x) < 0.01 ? 2 : 1 })}%`;
  const num = (x: number) => x.toLocaleString("ru-RU", { maximumFractionDigits: 3 });
  const uzs = (x: number) =>
    x >= 1e9 ? `${(x / 1e9).toLocaleString("ru-RU", { maximumFractionDigits: 2 })} млрд сум`
    : x >= 1e6 ? `${(x / 1e6).toLocaleString("ru-RU", { maximumFractionDigits: 1 })} млн сум`
    : `${Math.round(x).toLocaleString("ru-RU")} сум`;
  const rows: { key: string; label: string; value: string }[] = [];
  for (const [key, v] of Object.entries(evidence)) {
    if (EVIDENCE_HIDDEN.has(key) || v == null) continue;
    const spec = EVIDENCE[key];
    let value: string;
    if (Array.isArray(v)) value = String(v.length);
    else if (typeof v === "boolean") value = v ? "да" : "нет";
    else if (typeof v === "number") {
      // category_median is a share for price signals (0,95) and a count for few_bidders (3).
      const share = key === "category_median" && v > 0 && v < 1;
      value =
        spec?.fmt === "pct" || share ? pct(v)
        : spec?.fmt === "int" ? Math.round(v).toLocaleString("ru-RU")
        : spec?.fmt === "uzs" ? uzs(v)
        : spec?.fmt === "min" ? `${num(v)} мин`
        : num(v);
    } else value = String(v);
    rows.push({ key, label: spec?.label ?? key.replace(/_/g, " "), value });
  }
  return rows;
}

// category_group codes from ingest/categories.py → Russian labels for the UI.
export const CATEGORY_LABELS: Record<string, string> = {
  other: "Прочее",
  services_consulting: "Услуги и консалтинг",
  roads: "Дороги",
  food: "Продукты питания",
  design_survey: "Проектирование и изыскания",
  repair: "Ремонт",
  construction: "Строительство",
  utilities_energy: "Коммунальные услуги и энергия",
  it_electronics: "ИТ и электроника",
  building_materials: "Строительные материалы",
  medical: "Медицина",
  equipment: "Оборудование",
  vehicles_parts: "Транспорт и запчасти",
  transport_services: "Транспортные услуги",
  security_cleaning: "Охрана и уборка",
  office_print: "Канцтовары и печать",
  fuel: "Топливо",
  agriculture_greening: "Сельское хозяйство и озеленение",
  household_chemicals: "Бытовая химия",
  furniture: "Мебель",
  clothing_textile: "Одежда и текстиль",
  rental: "Аренда",
};
export const categoryLabel = (c: string) => CATEGORY_LABELS[c] ?? c;
