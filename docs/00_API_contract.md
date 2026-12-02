# Shaffof — API-контракт и форматы данных

Это общий договор между бэком (Акмаль) и фронтом и данными (Ходжи). Если меняешь здесь хоть одно поле, сначала пишешь в чат команды, потом меняешь этот файл, потом код. Файл лежит в репо: `docs/00_API_contract.md`.

Пока бэк не готов, фронт работает на моках, которые точно повторяют примеры ниже (`web/mocks/*.json`). Когда бэк поднят, фронт переключается одной переменной `NEXT_PUBLIC_USE_MOCKS=false`.

---

## 1. Общие правила

- Base URL: `http://localhost:8000/api/v1`
- Формат: JSON, UTF-8, даты `YYYY-MM-DD`, время ISO 8601 (`2026-12-03T10:15:00+05:00`).
- Деньги — целые сумы (`int`), проценты — доли (`0.124` = 12.4%).
- Авторизации нет, есть роль в заголовках:
  - `X-Role: company` + `X-Company-Id: c_001`
  - `X-Role: committee`
  - гость (публичный портал) — без заголовков, доступны только `/public/*` и `/health`
- Ошибки: `{"error": {"code": "not_found", "message": "Report r_123 not found"}}` + HTTP 4xx/5xx.
- Swagger сам генерится FastAPI: `http://localhost:8000/docs`. Фронт генерит TS-типы: `npx openapi-typescript http://localhost:8000/openapi.json -o web/lib/api-types.ts`.
- CORS: разрешён `http://localhost:3000`.

## 2. Справочники (enum)

| Поле | Значения |
| --- | --- |
| `report.status` | `draft`, `submitted`, `in_review`, `closed` |
| `flag.stage` | `precheck` (до отправки), `review` (после отправки) |
| `flag.audience` | `company`, `committee` |
| `flag.severity` | `low`, `medium`, `high` |
| `priority_level` | `low` (score < 0.3), `medium` (0.3–0.6), `high` (> 0.6) |
| `measure.type` | `none`, `request_justification`, `taqdimnoma`, `korsatma`, `open_case` |
| `measure.decision` | `pending`, `accepted`, `modified`, `rejected` |
| `signal.type` | `price_above_corridor`, `twin_gap`, `feathers`, `sharp_jump_716`, `coordination_signal`, `structural_break` |
| `discount.verdict` | `honest`, `fake`, `insufficient_data` |

Типы флагов (`flag.type`):

| Тип | Группа | Кто видит |
| --- | --- | --- |
| `late_publication` | юридический | компания + комитет |
| `late_notice` | юридический | компания + комитет |
| `late_report` | юридический | компания + комитет |
| `missing_calculation` | юридический | компания + комитет |
| `off_exchange_sale` | юридический | компания + комитет |
| `volume_cut_price_up` | юридический | только комитет |
| `data_gaps` | качество | компания + комитет |
| `cost_claim_gap` | рыночный | компании — только общий текст, комитету — всё |
| `price_above_corridor` | рыночный | только комитет |
| `twin_gap` | рыночный | только комитет |
| `feathers` | рыночный | только комитет |
| `sharp_jump_716` | рыночный | только комитет |
| `coordination_signal` | рыночный | только комитет |

## 3. Объект Flag

```json
{
  "id": "f_0012",
  "type": "cost_claim_gap",
  "stage": "review",
  "audience": "committee",
  "severity": "high",
  "score": 0.82,
  "title": "Заявленный рост себестоимости не подтверждается рынком",
  "explanation": "Компания заявила рост себестоимости на 18.0%. По рыночным данным (мировая цена сахара-сырца, курс ЦБ, ИЦП) ожидаемый рост — 4.1% (коридор 2.3–6.0%). Разрыв 13.9 п.п.",
  "evidence": {
    "claimed_cost_growth": 0.18,
    "expected_cost_growth": 0.041,
    "expected_ci": [0.023, 0.060],
    "gap_pp": 0.139,
    "period": "2026-Q3",
    "good_id": "g_sugar"
  },
  "law_refs": [
    {"code": "PKM-722", "item": "п. 28", "title": "Признаки монопольно высокой цены"},
    {"code": "PKM-722", "item": "п. 32", "title": "Декларация с расчётом цены"}
  ],
  "proposed_measure": {"type": "request_justification", "deadline_days": 15, "law_ref": "ПКМ №722, п. 21"}
}
```

Компания в предпроверке получает этот же объект, но урезанный: без `score`, без `evidence` с цифрами рынка, `explanation` общий: «Заявленный рост себестоимости заметно расходится с рыночными данными. Проверьте расчёт и приложите обоснование». Урезает бэк, фронт ничего не прячет сам.

## 4. Эндпоинты

### 4.1 Служебное

`GET /health` → `{"status": "ok", "models_loaded": true, "data_until": "2026-11-24"}`

`GET /dashboard/summary` (committee)
```json
{
  "quarter": "2026-Q3",
  "reports_total": 48,
  "submitted": 41,
  "flagged": 17,
  "by_level": {"high": 5, "medium": 7, "low": 29},
  "overpay_total_uzs": 18400000000,
  "top_goods": [{"good_id": "g_sugar", "name": "Сахар", "flagged": 4}],
  "data_until": "2026-11-24"
}
```

### 4.2 Справочники

`GET /goods`
```json
[{"id": "g_sugar", "name": "Сахар", "name_uz": "Shakar", "unit": "кг", "narx_code": "174", "in_registry": true, "exchange_required": true}]
```

`GET /companies` (committee) и `GET /companies/{id}`
```json
[{
  "id": "c_001", "name": "Компания А", "region_id": "UZ-AN", "region_name": "Андижанская обл.",
  "goods": ["g_sugar"], "in_registry": true, "market_share": 0.46,
  "reports_count": 6, "open_flags": 3, "last_priority": 0.78, "last_priority_level": "high",
  "warnings_count": 2
}]
```

### 4.3 Отчёты

`GET /reports?status=submitted&company_id=c_001&sort=-priority&limit=50`
```json
[{
  "id": "r_101", "company_id": "c_001", "company_name": "Компания А",
  "period": "2026-Q3", "status": "submitted", "submitted_at": "2026-10-09T17:40:00+05:00",
  "priority": 0.78, "priority_level": "high", "overpay_uzs": 3200000000,
  "top_flags": ["cost_claim_gap", "feathers", "late_publication"]
}]
```
Для роли `company` бэк сам фильтрует по `X-Company-Id` и не отдаёт `priority`, `overpay_uzs`, `top_flags`.

`POST /reports` — создать черновик
```json
{
  "period": "2026-Q3",
  "items": [{
    "good_id": "g_sugar", "region_id": "UZ-AN",
    "price": 14500, "price_prev": 12300,
    "volume": 21000, "volume_prev": 24000,
    "revenue": 304500000000,
    "unit_cost": 12900, "unit_cost_prev": 10930,
    "cost_raw": 9400, "cost_energy": 1300, "cost_logistics": 900, "cost_other": 1300,
    "sold_on_exchange": 0.35
  }],
  "announcements": [{
    "good_id": "g_sugar", "new_price": 14500,
    "published_at": "2026-07-10", "committee_notified_at": "2026-07-15", "effective_at": "2026-07-20"
  }],
  "calculation_attached": false
}
```
→ `201` + полный объект отчёта (как в `GET /reports/{id}`) со `status: "draft"`.

`PATCH /reports/{id}` — те же поля, частично. Только для `draft`.

`POST /reports/{id}/precheck` (company)
```json
{
  "can_submit": true,
  "flags": [
    {"id": "f_p1", "type": "late_publication", "stage": "precheck", "audience": "company", "severity": "high",
     "title": "Цена опубликована менее чем за 15 дней до вступления в силу",
     "explanation": "Новая цена опубликована 10.07, вступает в силу 20.07 — это 10 дней. Закон требует публикации не позднее чем за 15 дней.",
     "law_refs": [{"code": "ZRU-850", "item": "ст. 15", "title": "Публикация цены"}]},
    {"id": "f_p2", "type": "cost_claim_gap", "stage": "precheck", "audience": "company", "severity": "medium",
     "title": "Данные расходятся с рынком",
     "explanation": "Заявленный рост себестоимости заметно расходится с рыночными данными. Проверьте расчёт и приложите обоснование.",
     "law_refs": [{"code": "PKM-722", "item": "п. 32", "title": "Декларация с расчётом цены"}]}
  ]
}
```
`can_submit` = `false` только если не заполнены обязательные поля. Флаги не блокируют отправку.

`POST /reports/{id}/submit` → отчёт со `status: "submitted"`. Анализ считается синхронно (до 3 секунд), результат сразу лежит в `GET /reports/{id}`.

`GET /reports/{id}` (committee — полная версия)
```json
{
  "id": "r_101", "company": {"id": "c_001", "name": "Компания А", "in_registry": true, "market_share": 0.46},
  "period": "2026-Q3", "status": "submitted", "submitted_at": "2026-10-09T17:40:00+05:00",
  "items": [ "…как в POST…" ],
  "announcements": [ "…" ],
  "analysis": {
    "score": 0.62, "legal_multiplier": 1.15, "in_registry": true,
    "priority": 0.78, "priority_level": "high",
    "components": {
      "cost_claim_gap": 0.93, "price_above_corridor": 0.55, "twin_gap": 0.48,
      "feathers": 0.70, "coordination_signal": 0.10
    },
    "weights": {"cost_claim_gap": 0.4, "price_above_corridor": 0.2, "twin_gap": 0.2, "feathers": 0.1, "coordination_signal": 0.1},
    "overpay_uzs": 3200000000,
    "overpay_explanation": "Обоснованный рост цены — 4.1% от себестоимости; фактический — 17.9%. Разница × объём 21 000 т.",
    "flags": [ "…Flag…" ],
    "charts": {
      "cost": [{"date": "2026-01", "claimed": 100, "market": 100, "market_lo": 100, "market_hi": 100}],
      "price_corridor": [{"date": "2026-09-01", "actual": 14100, "p05": 12200, "p50": 12900, "p95": 13600}],
      "twin": {"actual": [{"date": "2026-05-04", "value": 12100}], "twin": [{"date": "2026-05-04", "value": 12050}], "event_date": "2026-07-20", "gap_pct": 0.087, "p_value": 0.04},
      "feathers": {"beta_up": 0.62, "beta_down": 0.18, "diff": 0.44, "ci": [0.21, 0.66], "confirmed": true}
    }
  },
  "measure": {
    "id": "m_55", "type": "request_justification", "deadline_days": 15, "law_ref": "ПКМ №722, п. 21",
    "text_ru": "Запросить у ООО «Компания А» обоснование расчёта цены на сахар в течение 15 дней…",
    "text_uz": "…", "decision": "pending", "decided_at": null, "comment": null
  },
  "warning_log": [
    {"id": "w_7", "created_at": "2026-04-12T11:00:00+05:00", "type": "late_notice", "period": "2026-Q1", "text": "…", "status": "sent"}
  ]
}
```
Для роли `company` — тот же отчёт без `analysis`, `measure`, `warning_log`, зато с `precheck_flags` (то, что компания видела).

### 4.4 Меры и журнал

`POST /measures/{id}/decide` (committee)
```json
{"decision": "modified", "type": "taqdimnoma", "deadline_days": 10, "comment": "Повторное нарушение срока публикации"}
```
→ объект `measure`. Каждое решение пишется в `warning_log` (только INSERT, ничего не удаляется и не редактируется).

`GET /warning-log?company_id=c_001` → массив записей журнала, новые сверху.

### 4.5 Рынок

`GET /market/index?region_id=all&from=2022-01-01`
```json
{"base_date": "2022-01-03", "series": [{"date": "2022-01-03", "national": 100.0, "region": 100.0}], "goods_in_basket": ["174", "1302", "4001"]}
```

`GET /market/series?product_code=174&region_id=UZ-AN`
```json
{
  "product_code": "174", "product_name": "Сахар", "region_id": "UZ-AN", "unit": "кг",
  "history": [{"date": "2026-11-24", "price": 14300}],
  "cost_index": [{"date": "2026-11-24", "value": 131.2}],
  "forecast": [{"date": "2026-12-01", "horizon": 1, "p05": 13900, "p50": 14350, "p95": 14800}],
  "breaks": ["2026-07-20"],
  "coverage_check": {"target": 0.9, "observed": 0.88}
}
```

`GET /market/signals?product_code=174&type=twin_gap&limit=50`
```json
[{"id": "s_9", "type": "twin_gap", "product_code": "174", "product_name": "Сахар", "region_id": "UZ-AN", "region_name": "Андижанская обл.",
  "district_id": null, "date": "2026-08-03", "score": 0.71,
  "explanation": "После 20.07 цена в регионе на 8.7% выше синтетического двойника (p = 0.04).",
  "evidence": {"gap_pct": 0.087, "p_value": 0.04}}]
```

`GET /market/map?product_code=174&metric=twin_gap` (`metric`: `price`, `price_change_4w`, `twin_gap`, `signals`)
```json
[{"region_id": "UZ-AN", "region_name": "Андижанская обл.", "value": 0.087}]
```

`GET /market/twin?product_code=174&region_id=UZ-AN&event_date=2026-07-20`
```json
{"actual": [{"date": "…", "value": 0}], "twin": [{"date": "…", "value": 0}], "weights": [{"donor": "Ферганская обл., Кувинский р-н", "weight": 0.34}], "gap_pct": 0.087, "p_value": 0.04, "pre_rmse": 41.2}
```

`GET /market/feathers?product_code=174`
```json
{"product_code": "174", "beta_up": 0.62, "beta_down": 0.18, "diff": 0.44, "ci": [0.21, 0.66], "confirmed": true,
 "half_life_up_weeks": 2.1, "half_life_down_weeks": 7.4,
 "by_region": [{"region_id": "UZ-AN", "diff": 0.51, "ci": [0.18, 0.80], "confirmed": true}]}
```

### 4.6 Скидки

`POST /discounts/check`
```json
{"product": "Масло подсолнечное 1 л", "seller": "Магазин Б", "announced_at": "2026-11-20",
 "price_now": 25900, "price_before_claimed": 32000, "discount_pct_claimed": 0.19,
 "history": [{"date": "2026-10-21", "price": 26500}, {"date": "2026-11-05", "price": 32000}]}
```
→
```json
{"verdict": "fake", "true_reference_price": 26500, "real_discount_pct": 0.023,
 "explanation": "Минимальная цена за 30 дней до объявления — 26 500 сум (21.10). Реальная скидка 2.3%, а не 19%.",
 "law_ref": "ПКМ №662 от 21.10.2025", "days_covered": 30}
```
`insufficient_data` — если в истории меньше 20 дней из 30.

`GET /discounts` → список проверенных кейсов (seed), те же поля + `id`, `checked_at`.

### 4.7 Публичный портал (без заголовков)

`GET /public/index?region_id=all` — то же, что `/market/index`, но только национальный и региональный индекс, без сигналов.

`GET /public/prices?product_code=174` → последние цены по регионам для карты и таблицы
```json
{"product_code": "174", "product_name": "Сахар", "unit": "кг", "date": "2026-11-24",
 "regions": [{"region_id": "UZ-AN", "region_name": "Андижанская обл.", "price": 14300, "change_4w": 0.021}]}
```

`GET /public/goods` → товары, доступные на портале (`id, name, name_uz, unit, narx_code`).

`POST /public/discounts/check` — то же тело и ответ, что `/discounts/check`. Результат на портале не сохраняется в список Комитета.

### 4.8 Проверка модели

`GET /validation` → содержимое `validation/metrics.json` (схема в разделе 6).

---

## 5. Форматы файлов данных

### 5.1 Что отдаёт Ходжи (папка `data/processed/`)

**`prices_weekly.parquet`** — цены из NarxStat:

| колонка | тип | пример |
| --- | --- | --- |
| date | date | 2026-11-24 (понедельник недели) |
| product_code | str | "174" |
| product_name | str | "Shakar" |
| unit | str | "kg" |
| region_id | str | "UZ-AN" (ISO 3166-2) |
| region_name | str | "Andijon viloyati" |
| district_id | str / null | SOATO района или null для областного уровня |
| district_name | str / null | |
| price | float | 14300.0 |
| quality_flag | str | `ok`, `imputed`, `outlier` |

**`fx_monthly.parquet`**: `month` (date, 1-е число), `usd_uzs` (среднее за месяц), `usd_uzs_eom` (на конец месяца).

**`world_prices_monthly.parquet`**: `month`, `commodity` (`sugar_raw`, `sugar_white`, `sunflower_oil`, `soybean_oil`, `palm_oil`, `wheat`, `cotton`), `price_usd`, `unit` ("USD/kg", "USD/mt"), `source` ("worldbank_pinksheet" / "fao").

**`ppi_monthly.parquet`**: `month`, `series` (`ppi_total`, `ppi_food`, `ppi_energy`, если есть), `value` (индекс, база как в источнике).

**`registry.parquet`**: `version_date`, `company_name`, `inn` (может быть пусто), `good_name`, `good_id` (наш, по `goods_map.csv`), `market` (описание рынка).

**`uzex_snapshot.parquet`**: `date`, `product`, `good_id`, `price_uzs`, `volume`, `unit`, `seller`.

**`panel.parquet`** — главная таблица для моделей (собирает Ходжи из всего выше):

| колонка | откуда |
| --- | --- |
| date, product_code, product_name, unit, region_id, region_name, district_id, district_name, price, quality_flag | prices_weekly |
| world_price_usd | world_prices_monthly через `goods_map.csv`, месяц даты, без лага (лаг подбирает Акмаль) |
| fx_usd_uzs | fx_monthly, месяц даты |
| ppi_food | ppi_monthly |
| event_flag | 1, если дата попадает в окно события из `data/events.csv` для этого товара |
| in_registry | 1, если товар есть в актуальной версии реестра |

**`data/goods_map.csv`** (делают Фара/Сурайе, Ходжи проверяет): `good_id, name_ru, name_uz, narx_code, world_commodity, registry_names, exchange_required, unit_retail, unit_world, conversion`.

**`data/events.csv`** (Фара/Сурайе): `event_id, date_start, date_end, good_id, type, description, source_url`. `type`: `export_ban`, `import_duty`, `tariff_change`, `fx_shock`, `regulation`, `committee_action`.

### 5.2 Синтетические отчёты (генератор А — Акмаль, генератор Б — Ходжи)

Оба генератора пишут **одинаковые** файлы в `data/synth/<generator>/` (`gen_a` или `gen_b`):

- `companies.csv`: `company_id, name, region_id, good_id, market_share, in_registry, base_volume, base_unit_cost, cost_share_raw, cost_share_energy, cost_share_logistics, cost_share_other`
- `reports.csv`: `report_id, company_id, period, submitted_at, calculation_attached`
- `report_items.csv`: колонки из `POST /reports` (`report_id, good_id, region_id, price, price_prev, volume, volume_prev, revenue, unit_cost, unit_cost_prev, cost_raw, cost_energy, cost_logistics, cost_other, sold_on_exchange`)
- `announcements.csv`: `report_id, good_id, new_price, published_at, committee_notified_at, effective_at`
- `labels.csv` — правда, которую модель **не видит**: `report_id, good_id, injected (0/1), injection_type, inflation_pct, start_period, duration_weeks, legal_violation_types`

`injection_type`: `cost_inflation` (завысили заявленную себестоимость), `price_markup` (подняли цену без роста затрат), `feathers` (не снизили цену при падении затрат), `legal_only` (только нарушили сроки), `none`.

Периоды — кварталы с 2023-Q1 по 2026-Q3. Рыночная часть себестоимости в отчётах должна опираться на реальный `panel.parquet` (через `cost_index`), иначе проверка бессмысленна.

### 5.3 Скидки

`data/synth/discounts/cases.csv`: `case_id, seller, product, announced_at, price_now, price_before_claimed, discount_pct_claimed, label (honest/fake)`.
`data/synth/discounts/history.csv`: `case_id, date, price`.

## 6. `validation/metrics.json`

Единственный источник цифр для слайдов и страницы «Проверка модели».

```json
{
  "generated_at": "2026-12-03T06:30:00+05:00",
  "data_until": "2026-11-24",
  "detection": {
    "test_generator": "gen_b",
    "n_reports": 1200, "n_injected": 300,
    "ours":     {"recall_at_fpr5": 0.0, "pr_auc": 0.0, "median_delay_weeks": 0.0},
    "baselines": {
      "pkm716_threshold": {"recall_at_fpr5": 0.0, "pr_auc": 0.0},
      "seasonal_naive":   {"recall_at_fpr5": 0.0, "pr_auc": 0.0},
      "rolling_z":        {"recall_at_fpr5": 0.0, "pr_auc": 0.0},
      "price_vs_claimed_cost_rule": {"recall_at_fpr5": 0.0, "pr_auc": 0.0}
    },
    "by_inflation": [{"inflation_pct": 0.05, "recall": 0.0}],
    "cross_generator": {"train_a_test_b": 0.0, "train_a_test_a": 0.0}
  },
  "forecast": {
    "by_horizon": [{"horizon_weeks": 1, "mape": 0.0, "mase": 0.0, "coverage90": 0.0}]
  },
  "feathers": [{"product_code": "174", "diff": 0.0, "ci": [0.0, 0.0], "confirmed": false}],
  "real_cases": [
    {"case": "sugar_2022", "expected": "flag", "result": "flag", "first_flag_date": "2022-04-04"},
    {"case": "cotton_2021", "expected": "no_flag", "result": "no_flag"}
  ],
  "discounts": {"accuracy": 0.0, "n": 0}
}
```
Нули здесь — только форма. Реальные цифры появляются только из `run_metrics.py`, руками туда ничего не пишем.
