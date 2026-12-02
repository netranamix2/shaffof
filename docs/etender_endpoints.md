# UZEX procurement endpoints (found 2026-12-02)

Found by watching the sites' own network calls in a browser and reading their Angular bundles (`main.*.js`). None of the endpoints below needs a login. The code that uses them is in `ingest/` (`polite.py`, `deals.py`, `protocols.py`, `parse_protocols.py`). Base URLs: `https://apietender.uzex.uz/api` (etender) and `https://xarid-api-auction.uzex.uz`, `https://xarid-api-shop.uzex.uz`, `https://xarid-api-trade.uzex.uz` (xarid).

## etender.uzex.uz: works with plain HTTP (Python `requests`)

| Method | Path | Body / params | Returns | Notes |
|---|---|---|---|---|
| POST | `/common/DealsList` | `{"From":1,"To":500,"System_Id":0}` | completed deals ("Amalga oshgan bitimlar"), newest first, `total_count` on each row | 500 rows/page work (~12 s server time). 165,468 rows on 2026-12-02. Same filter object as the page: `date_From`, `date_To`, `customer_Inn`, `provider_Inn`, `keyword`, … (names from the bundle, untested). |
| POST | `/common/NotDealedList` | same as DealsList | failed deals ("Amalga oshmagan") | not tried |
| POST | `/common/TradeList` | `{"From":1,"To":20,"TypeId":2}` (1 = best offer, 2 = tender, 3 = frame agreement, 5 = master plan) | active lots | seen on the home page, not used |
| GET | `/common/GetTrade/{trade_id}/0` | – | full lot detail (~140 keys): dates, type, valuation method, region/district, `budget_products` (JSON string: `Category_Id`, `Category_Name`, `Product_Code`, quantity, price, expenditure), pledge, payment terms, file paths | `proposal_converted_costs` = start price in other currencies, **not bids** |
| GET | `/common/GetProposalUsers/{trade_id}` | – | `[]` for all lots tried | needs login; useless anonymously |
| POST | `/Protocol/DownloadPDF/` | `{"keyword": base64(RSA_PKCS1v1.5(pubkey, str(trade_id))), "lang": 2}` (1 = ru, 2 = uz) | main protocol PDF ("Asosiy bayonnoma"): every bidder with price, scores and submission time; winner and reserve-winner INN; commission votes | The site's own button does exactly this. The public key is in `main.*.js`; a copy is in `ingest/etender_pubkey.pem`. Verified: the PDF from a real browser click is byte-identical to the scripted one. |
| POST | `/common/DownloadFile?path=…` | – | files by `*_file_path` from GetTrade/DealsList | not tried |
| GET | `/Libs/GetCategories`, `/Libs/GetRegions`, `/Libs/GetCurrencies`, `/Common/GetDealStatus` | – | reference lists | |
| POST | `/CivilContracts/GetResulted` | `{date_From, date_To, keyword, customer_Name, customer_Inn, provider_Inn, From, To}` | "civil" (non-state-budget) completed deals | not tried |

Rate limiting: none seen. 104 + 1 requests, all HTTP 200; response headers carry only `Server: nginx`, `X-Powered-By: ASP.NET`.

## xarid.uzex.uz: browser-only (not fetched by script)

Every call from a non-browser client fails with `{"status":500,"message":"Приложение : Missing User-Agent header"}`. That happened even with an honest User-Agent present (tested: `shaffof-feasibility-check/0.1`, `python-requests/2.32`). It's a browser-UA filter. **We do not bypass it.** The 64 rows we have were fetched from inside the browser on xarid.uzex.uz itself.

| Method | Path | Body | Returns | Notes |
|---|---|---|---|---|
| POST | `xarid-api-auction…/Common/GetCompletedDeals` | `{"region_ids":[],"from":N,"to":M}` | completed auction deals: lot, dates, `pcp_count` (offers), start/deal cost, customer and winner name + INN, `founder`, `beneficiary`, kazna status | **ignores `to`, always 16 rows from `from`**. 225,683 rows. Winner INN is empty for individual entrepreneurs (YTT). |
| POST | `xarid-api-shop…/Common/GetCompletedDeals` | `{"region_ids":[],"display_on_shop":1,"display_on_national":0,"year_id":2026,"from":1,"to":12}` | e-shop deals (national shop probably `display_on_national:1`) | seen in the browser, not fetched |
| POST | `xarid-api-auction…/Common/GetBidsStack/{lot_id}` | `{"from":1,"to":100}` | `[]` for a completed lot | auction bid history doesn't seem to be public after completion (1 lot tried) |
| GET | `xarid-api-auction…/Common/GetCompletedDealProducts/{id}` | – | `[]` (tried deal_id and lot_id) | |
| GET | `xarid-api-trade…/Lib/GetRegions`, `/Lib/GetCategories`, `/Info/GetSuppliers`, `/Info/GetUnfairExecutors`, `/Lib/GetDishonestSuppliers` | – | reference lists | the supplier and dishonest-supplier lists could be useful for name→INN matching; not tried |
