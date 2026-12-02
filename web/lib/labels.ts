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
  category_anomaly: "Аномалия в категории",
  rotation_in_group: "Ротация побед в группе",
  group_wins_inside: "Группа выигрывает внутри себя",
  perennial_loser: "Вечный проигравший",
  customer_lock: "Закрепление за заказчиком",
  same_author: "Один автор документов",
  close_creation_time: "Документы созданы почти одновременно",
  same_typos: "Одинаковые опечатки",
};

export const signalLabel = (code: string) => SIGNAL_LABELS[code] ?? code;

export const LAYERS: { id: Layer; letter: string }[] = [
  { id: "bids", letter: "A" },
  { id: "behavior", letter: "B" },
  { id: "graph", letter: "C" },
  { id: "documents", letter: "D" },
];

// Readable names for evidence keys; unknown keys are shown as-is.
export const EVIDENCE_LABELS: Record<string, string> = {
  cv: "Коэфф. вариации ставок",
  category_median_cv: "Медиана по категории",
  z: "z-оценка",
  winner_to_start: "Итоговая / стартовая",
  category_median: "Медиана по категории",
  n_bidders: "Участников",
  wins_with_customer: "Побед у заказчика",
  customer_lots: "Лотов заказчика",
  category_median_share: "Медианная доля в категории",
  pair_lots: "Лотов пары",
  winner_gap: "Отрыв победителя",
  category_median_gap: "Медианный отрыв в категории",
  skew: "Асимметрия",
  rotation: "Ротация побед в группе",
  wins_inside: "Доля побед внутри группы",
  group_size: "Компаний в группе",
  minutes_apart: "Минут между заявками",
  category_median_skew: "Медианная асимметрия",
};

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
