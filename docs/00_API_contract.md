# Tracer — API-контракт и форматы данных

Договор между бэком (Акмаль) и фронтом и данными (Ходжи). Меняешь поле — сначала пишешь в чат, потом правишь этот файл, потом код. Пока бэк не готов, фронт работает на моках = примерах ниже (`web/mocks/*.json`, `NEXT_PUBLIC_USE_MOCKS=true`).

## 1. Общее

- Base URL `http://localhost:8000/api/v1`, JSON, даты `YYYY-MM-DD`, время ISO 8601 (+05:00).
- Деньги — целые сумы, доли — `0.124`.
- Авторизации нет. Заголовок `X-Demo-Mask: 1` маскирует названия компаний («Компания 1», «Компания 2»…) — включён по умолчанию в демо.
- Ошибки: `{"error": {"code": "not_found", "message": "..."}}`.
- Swagger: `/docs`. Типы для фронта: `npx openapi-typescript http://localhost:8000/openapi.json -o web/lib/api-types.ts`.

## 2. Справочники

| Поле | Значения |
| --- | --- |
| `level` | `high`, `medium`, `low` |
| `layer` | `bids`, `behavior`, `graph`, `documents` |
| `feedback.verdict` | `confirmed`, `false_alarm`, `needs_more` |

Коды сигналов (`signal.code`):

| Слой | Коды |
| --- | --- |
| bids | `bid_model_high`, `low_bid_spread`, `small_winner_gap`, `cover_bids`, `bid_skew` |
| behavior | `near_start_price`, `few_bidders`, `pair_concentration`, `fast_submissions`, `equal_prices`, `category_anomaly` |
| graph | `rotation_in_group`, `group_wins_inside`, `perennial_loser`, `customer_lock` |
| documents | `same_author`, `close_creation_time`, `same_typos` |

## 3. Объект Signal

```json
{
  "layer": "bids",
  "code": "low_bid_spread",
  "points": 28,
  "reason": "Ставки участников отличаются на 0,4%, а в этой категории обычно на 6,1%",
  "evidence": {"cv": 0.004, "category_median_cv": 0.061, "z": -3.2},
  "refs": [{"type": "protocol", "id": "526279", "label": "Протокол лота 526279"}]
}
```

## 4. Эндпоинты

`GET /health` → `{"status": "ok", "data_until": "2026-12-02", "deals": 165468, "protocols_parsed": 3000}`

`GET /dashboard/summary`
```json
{"period": {"from": "2025-12-01", "to": "2026-12-02"},
 "deals": 31200, "tenders_with_bids": 3000,
 "alerts": {"high": 42, "medium": 310, "low": 0},
 "overpay_total_uzs": 0, "overpay_range_uzs": [0, 0],
 "share_near_start": 0.0, "share_1_2_bidders": 0.0,
 "top_categories": [{"category": "Строительные материалы", "alerts_high": 9}]}
```
(нули — только форма; реальные значения считает бэк)

`GET /alerts?level=high&category=&region=&from=&to=&sort=-risk&limit=50&offset=0`
```json
{"total": 42, "items": [{
  "tender_id": "526279", "date": "2026-11-14", "category": "Строительные материалы", "region": "Ташкент",
  "customer": {"key": "inn:301234567", "name": "Заказчик 1"},
  "winner": {"key": "inn:309876543", "name": "Компания 1"},
  "start_price": 412000000, "contract_price": 410500000, "n_bidders": 3,
  "risk": 87, "level": "high", "layers": ["bids", "behavior", "graph"],
  "top_signals": ["low_bid_spread", "near_start_price", "rotation_in_group"],
  "overpay_uzs": 38000000, "group_id": "g_14", "feedback": null
}]}
```

`GET /tenders/{id}`
```json
{
  "tender_id": "526279", "portal": "etender", "url": "https://etender.uzex.uz/...",
  "date": "2026-11-14", "category": "Строительные материалы", "region": "Ташкент",
  "method": "tender", "financing": "бюджет",
  "customer": {"key": "inn:301234567", "name": "Заказчик 1"},
  "start_price": 412000000, "contract_price": 410500000,
  "bids": [
    {"company": {"key": "inn:309876543", "name": "Компания 1"}, "price": 410500000, "price_no_vat": 366517857, "score": 98.0, "submitted_at": "2026-11-10T16:41:00+05:00", "is_winner": true, "is_reserve": false},
    {"company": {"key": "name:komp2", "name": "Компания 2"}, "price": 411200000, "price_no_vat": 367142857, "score": 95.1, "submitted_at": "2026-11-10T16:48:00+05:00", "is_winner": false, "is_reserve": true}
  ],
  "risk": 87, "level": "high", "layers": ["bids", "behavior", "graph"],
  "signals": [ "…Signal…" ],
  "category_norms": {"median_winner_to_start": 0.91, "median_bidders": 4, "median_cv": 0.061},
  "overpay": {"uzs": 38000000, "range": [21000000, 52000000], "explanation": "В конкурентных лотах категории цена падает в среднем до 91% стартовой; здесь — 99,6%."},
  "group": {"id": "g_14", "size": 5, "rotation": 0.92, "wins_inside": 0.88},
  "pair_history": {"lots": 7, "avg_winner_to_start": 0.993, "total_uzs": 2900000000},
  "dossier_id": null, "feedback": null
}
```

`GET /groups/{id}`
```json
{"id": "g_14", "members": [{"key": "inn:309876543", "name": "Компания 1", "participations": 41, "wins": 14}],
 "edges": [{"source": "inn:309876543", "target": "name:komp2", "shared_tenders": 33}],
 "shared_tenders": 40, "wins_inside": 0.88, "rotation": 0.92,
 "perennial_losers": ["name:komp2"], "top_customers": [{"key": "inn:301234567", "name": "Заказчик 1", "lots": 12}],
 "tenders": [{"tender_id": "526279", "winner_key": "inn:309876543", "risk": 87}], "overpay_uzs": 0}
```

`GET /graph?center={company_key}&depth=2&min_shared=2` → `{"nodes": [{"id", "name", "group_id", "wins", "participations", "is_flagged"}], "edges": [{"source", "target", "shared_tenders"}]}`

`GET /companies/{key}` → `{key, name, inn, is_individual, participations, wins, win_rate, groups[], top_customers[], co_bidders[], tenders[]}`

`POST /tenders/{id}/dossier?lang=ru&use_llm=false` →
```json
{"id": "d_9", "tender_id": "526279", "lang": "ru", "created_at": "…", "llm_used": false, "validation": {"passed": true, "replaced_paragraphs": 0},
 "sections": [{"title": "Суть", "text": "…", "facts": [{"text": "Ставки отличаются на 0,4%", "ref": {"type": "protocol", "id": "526279"}}]}]}
```
`GET /dossiers/{id}` → тот же объект.

`POST /tenders/{id}/feedback` `{"verdict": "confirmed", "comment": "..."}` → `{"ok": true, "feedback_total": 12}`

`POST /documents/check` (multipart, 2–10 файлов docx/pdf) →
```json
{"files": [{"name": "zayavka_1.docx", "author": "user01", "created": "…", "modified": "…", "app": "Microsoft Word"}],
 "matches": [{"a": "zayavka_1.docx", "b": "zayavka_2.docx", "same_author": true, "minutes_apart": 12, "text_similarity": 0.94, "shared_typos": ["поставкя"]}],
 "verdict": "strong"}
```

`GET /market/overview?category=` →
```json
{"categories": [{"category": "Строительные материалы", "deals": 2100, "median_winner_to_start": 0.91, "share_near_start": 0.31, "median_bidders": 4, "alerts_high": 9}],
 "near_start_hist": [{"bucket": "0.98-1.00", "share": 0.35}],
 "top_pairs": [{"customer": "Заказчик 1", "supplier": "Компания 1", "lots": 7, "avg_winner_to_start": 0.993}]}
```

`GET /validation` → содержимое `validation/metrics.json` (раздел 6).

### Ежедневное обновление и модель (добавлено 2026-12-04)

`/alerts`: у каждого элемента есть `"is_new": true|false` — алерт впервые появился в последнем успешном
запуске конвейера, который принёс новые сделки (повторный запуск без новых данных «новизну» не сбрасывает).
`/dashboard/summary`: поле `"new_since_last_run": 0` — число таких алертов (high + medium).

`GET /pipeline/status` (без сетевых запросов; `history` — последние 7 запусков, новые сверху;
`next_run_at` = null, если встроенный планировщик выключен; `last_run` = null, если запусков ещё не было)
```json
{"last_run": {"started_at": "2026-12-04T06:00:00+05:00", "finished_at": "2026-12-04T06:04:31+05:00", "status": "ok|partial|failed|running",
              "new_deals": 0, "new_protocols": 0, "parse_failures": 0, "new_alerts": 0, "new_high_risk": 0},
 "next_run_at": "2026-12-05T06:00:00+05:00",
 "schedule": "Ежедневно в 06:00 (Ташкент)",
 "sources": [
   {"id": "etender", "name": "etender.uzex.uz", "status": "connected", "last_sync_at": "…", "deals_total": 0, "note": null},
   {"id": "xarid", "name": "xarid.uzex.uz", "status": "needs_access", "last_sync_at": null, "deals_total": null, "note": "Нужен официальный доступ к данным площадки"},
   {"id": "xt_xarid", "name": "xt-xarid.uz", "status": "needs_access", "last_sync_at": null, "deals_total": null, "note": "Нужен официальный доступ к данным площадки"}],
 "history": [{"started_at": "…", "status": "ok", "new_deals": 0, "new_alerts": 0}]}
```

`GET /model/info` (`validation` читается из `validation/metrics.json`: `synthetic_in_real.ours.recall_at_fpr5` и
`labeled.coalition_model.roc_auc`; `trained_at` — время изменения файлов моделей; `feedback` — из таблицы feedback;
`since_last_training` — отметки после `trained_at`)
```json
{"version": "2026.12.03-1", "trained_at": "2026-12-03T11:02:12+05:00",
 "training_data": "Imhof & Wallimann (Mendeley): обучение — Швейцария и Япония, проверка — Италия; нормы и пороги откалиброваны на данных etender.uzex.uz",
 "thresholds": {"high": 55, "medium": 35, "min_layers_for_high": 2},
 "validation": {"recall_at_fpr_5": 0.638, "roc_auc_coalition": 0.962, "source": "validation/metrics.json"},
 "feedback": {"total": 0, "confirmed": 0, "false_alarm": 0, "since_last_training": 0},
 "next_retrain": {"policy": "Раз в месяц или после 50 новых отметок инспекторов", "eta": "2027-01-01T06:00:00+05:00"},
 "history": [{"version": "2026.12.03-1", "trained_at": "…", "note": "…"}]}
```
Как запускать конвейер и планировщик: `docs/PIPELINE.md`.

## 5. Файлы данных (`data/processed/`, делает Ходжи)

- **`deals.parquet`**: `deal_id, lot_id, portal, deal_date, customer_inn, customer_name, winner_inn, winner_name, winner_is_individual, start_price, contract_price, n_bidders, region, raw_category, currency`
  - `currency`: `UZS / USD / EUR / RUB / CNY` (~2% сделок не в сумах). Цены — в валюте сделки, **не складывать цены разных валют**; отношения (contract/start) считать можно.
  - `region` в DealsList нет → здесь null. `raw_category` — это на самом деле описание лота, а не категория. Регион и категорию брать из `lots.parquet` (join по `lot_id`).
- **`lots.parquet`**: `lot_id, category, category_group, region, method, financing, items_count, description` (из GetTrade; пока только лоты последних 12 месяцев)
  - `category` — самая частая `Category_Name` в позициях лота; `region` — регион поставки (иначе регион заказчика).
  - `category_group` — 15–25 укрупнённых групп для норм категории. Пока GetTrade не скачан, грубая группа по ключевым словам из описания лежит в `category_groups.parquet` (`lot_id, category_group`, для всех сделок); `lots.parquet` важнее, если лот есть в обоих.
- **`bids.parquet`**: `lot_id, participant_name, participant_inn, company_key, is_individual, price_with_vat, price_without_vat, score, submitted_at, is_winner, is_reserve, disqualified`
  - `disqualified = true`: участник «O'ta olmagan» (не прошёл квалификацию) — цены и балла нет, в статистику ставок не брать.
  - ИНН в протоколе есть только у победителя и резервного; у остальных `company_key = name:<имя>`.
- **`companies.parquet`**: `company_key, inn, name_norm, display_name, is_individual, aliases`
- **`parse_failures.csv`**: `lot_id, reason`
- **`data/external/labeled_tenders.parquet`**: `source (swiss/japan/italy), tender_id, n_bids, cv, spd, diffp, rd, kurt, skew, winner_to_start (если есть), collusion (0/1), n_tenders`
  - **Важно:** в датасете Mendeley (Imhof & Wallimann 2021, x8jwmbcpgn) нет сырых ставок. Строка — коалиция из 3 фирм; скрины посчитаны по каждому тендеру и сведены по `n_tenders` тендерам, где эти фирмы участвовали вместе. Здесь берём медианный тендер: `cv = median3cvbid/100`, `spd = median3Spread`, `diffp = median3Diffperc/100`, `rd = median3RD1`, `skew = median3skew1`.
  - `n_bids`, `kurt`, `winner_to_start` в данных нет → null. `tender_id = <source>:<строка>:<коалиция>`.
- **`data/external/labeled_coalitions.parquet`**: `source, tender_id, coalition` (id трёх фирм, напр. `(1,11,46)`), `n_tenders`, 36 скринов `{min3,max3,mean3,median3} × {cvbid, skew1, D, RD1, RDnorm, RDalter, Diffperc, Spread, Kolmo_stat}` как в файлах (cvbid и Diffperc в процентах), `collusion` (= `cartelperiod`). Для обучения так, как в статье.

Синтетика для проверки (`data/synth/gen_a|gen_b/`): те же схемы `deals`, `bids` + `labels.csv` (`lot_id, injected, cartel_id, pattern`). Картели подмешиваются в копию реальных лотов.
**Только для валидации:** там реальные заказчики и даты с выдуманными картелями. API, досье и UI никогда не читают `data/synth/`, только `data/processed/`. Цифры оттуда попадают только в `validation/metrics.json`. Синтетические фирмы называются `SYN …`, у них фальшивый ИНН на 9; в parquet есть метаданные схемы `tracer_synthetic=gen_b`.

## 6. `validation/metrics.json`

```json
{"generated_at": "…",
 "labeled": {"source": ["swiss", "japan"], "test_size": 0, "precision": 0, "recall": 0, "roc_auc": 0},
 "synthetic_in_real": {"generator": "gen_b", "n_lots": 0, "n_injected": 0,
   "ours": {"precision_at_top100": 0, "recall_at_fpr5": 0, "pr_auc": 0},
   "baselines": {"near_start_rule": {"recall_at_fpr5": 0, "pr_auc": 0}, "single_bidder_rule": {"recall_at_fpr5": 0, "pr_auc": 0}}},
 "manual_review": {"reviewed": 0, "legit_explanation_found": 0, "notes": "…"},
 "real_data": {"deals": 0, "protocols_parsed": 0, "parse_fail_rate": 0, "share_near_start": 0, "share_1_2_bidders": 0}}
```
Только из скрипта, руками ничего не пишем.
