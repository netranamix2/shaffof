"""Shaffof: paths, signal weights and thresholds (one place to tune; weights are fitted on gen_a)."""
from pathlib import Path

REPO = Path(__file__).resolve().parent
DATA = REPO / "data"
PROC = DATA / "processed"
EXT = DATA / "external"
OUT = PROC / "scored"          # pipeline output read by the API
MODELS = REPO / "models"
DB_PATH = DATA / "app.db"      # SQLite: feedback, dossiers
METRICS = REPO / "validation" / "metrics.json"

# Alert window: the feed covers the last 12 months up to the newest deal.
WINDOW_DAYS = 365
# Category norms need enough lots; smaller groups fall back to a 24-month window, then to the global norm.
MIN_NORM_LOTS = 30

# ---- signal points (max per signal; actual points scale with how far the lot is from its category norm) ----
POINTS = {
    # A. bids (protocols)
    "bid_model_high": 22,
    "low_bid_spread": 22,
    "small_winner_gap": 14,
    "cover_bids": 16,
    "bid_skew": 8,
    # B. behavior
    "near_start_price": 18,
    "few_bidders": 10,
    "pair_concentration": 22,
    "fast_submissions": 14,
    "equal_prices": 20,
    "category_anomaly": 8,
    # C. graph
    "rotation_in_group": 20,
    "group_wins_inside": 14,
    "perennial_loser": 10,
    "customer_lock": 16,
}

LEVEL_HIGH = 70
LEVEL_MEDIUM = 40
MIN_LAYERS_HIGH = 2

# ---- thresholds ----
NEAR_START_RATIO = 0.98        # contract / start
EQUAL_PRICE_TOL = 0.001        # bids within 0.1% of each other are "equal"
FAST_SUBMIT_MIN = 15           # minutes between bids of different participants
LOW_CV_ABS = 0.03              # low_bid_spread needs cv below this AND below the category 10th percentile
SMALL_GAP_ABS = 0.01           # winner gap below 1%
COVER_MAX_ABOVE = 0.10         # cover bids are 0-10% above the winner
BID_MODEL_P = 0.70
PAIR_MIN_LOTS = 3              # customer-supplier pair repeated at least this many times (24 months)
PAIR_MIN_SHARE = 0.5           # ... and took at least half of the customer's lots in the category
ANOMALY_TOP = 0.02             # IsolationForest: top 2% per category group
GROUP_MIN_SHARED = 2           # co-bidding edge needs 2+ shared lots
GROUP_MIN_SIZE = 3
GROUP_MAX_SIZE = 10            # bigger Louvain communities are a market, split further
GROUP_MIN_DENSITY = 0.5        # at least half of member pairs co-bid 2+ times
PERENNIAL_MIN_PART = 3         # participates 3+ times with the group, never wins
CUSTOMER_LOCK_SHARE = 0.5      # group members won >= 50% of a customer's lots in a category (min 4 lots)
COMP_MIN_BIDDERS = 4           # "competitive" lots for overpay r_comp

# Russian display names for category groups (ingest/categories.py codes).
CATEGORY_RU = {
    "design_survey": "Проектирование и изыскания",
    "building_materials": "Строительные материалы",
    "roads": "Дороги и благоустройство улиц",
    "construction": "Строительство",
    "repair": "Ремонт",
    "fuel": "Топливо",
    "food": "Продукты питания",
    "medical": "Медицина",
    "it_electronics": "ИТ и связь",
    "furniture": "Мебель",
    "vehicles_parts": "Транспорт и запчасти",
    "transport_services": "Транспортные услуги",
    "rental": "Аренда",
    "security_cleaning": "Охрана и уборка",
    "utilities_energy": "Энергетика и коммунальные",
    "equipment": "Оборудование",
    "office_print": "Канцтовары и печать",
    "clothing_textile": "Одежда и текстиль",
    "household_chemicals": "Хозтовары и химия",
    "agriculture_greening": "Сельское хозяйство и озеленение",
    "services_consulting": "Услуги и консалтинг",
    "other": "Прочее",
}

# Public lot page on etender (pattern not verified against the site yet; protocol id = lot id)
LOT_URL = "https://etender.uzex.uz/lot/{lot_id}"

LEGAL_REF = "ЗРУ-850 «О конкуренции», ст. 19"
PRODUCT = "Shaffof"
