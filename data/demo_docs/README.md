# Demo bid documents (layer D, document check)

**Everything here is fictional and marked DEMO.** Companies "Kompaniya 1..9", people, INNs and the lot
`DEMO-2026-0001` do not exist. These files are for the document-check screen only, never real evidence.
Regenerate with `python -X utf8 data/demo_docs/make_demo_docs.py`. The output is deterministic.

Each set is one lot's bid letters (3–4 files, .docx and .pdf). Times are Tashkent time (+05:00); .docx stores them in UTC.

## set_collusion/ → expected: HIGH document signal
| File | Author | Last modified by | Application | Created |
|---|---|---|---|---|
| Kompaniya_1_taklif.docx | user | Admin | Microsoft Office Word 16 | 2026-11-18 10:02 |
| Kompaniya_2_taklif.pdf | user | – | Microsoft® Word 2016 | 2026-11-18 10:07 |
| Kompaniya_3_taklif.docx | user | Admin | Microsoft Office Word 16 | 2026-11-18 10:16 |
| Kompaniya_4_taklif.pdf | user | – | Microsoft® Word 2016 | 2026-11-18 10:28 |

What the check should find:
- **Same author / editor:** "user" / "Admin" across four "different" companies.
- **Same application:** all four files.
- **Creation times:** 5, 9 and 12 minutes apart on one morning.
- **Same text:** nearly identical structure and wording, with only the company number and price changed.
- **Shared typo:** «в соответсвии» (missing «т») in files 1, 2 and 3.
- **Prices:** cover-bid-like, 4–11% above the lowest.

## set_honest/ → expected: no signal
| File | Author | Application | Created |
|---|---|---|---|
| Kompaniya_5_taklif.docx | Dilnoza R. (DEMO) | LibreOffice 7.6 | 2026-11-11 15:40 |
| Kompaniya_6_kommercheskoe_predlozhenie.pdf | Buhgalteriya (DEMO) | Word for Microsoft 365 | 2026-11-14 09:12 |
| Kompaniya_7_scan.pdf | (empty) | Document Scanner | 2026-11-16 17:55 |

Different authors, applications, days, languages (Uzbek / Russian), templates and wording. No shared typos.

## set_borderline/ → expected: at most a LOW note, never HIGH (false-alarm test)
| File | Author | Application | Created |
|---|---|---|---|
| Kompaniya_8_forma2.docx | Aziz K. (DEMO) | Microsoft Office Word 16 | 2026-11-12 11:20 |
| Kompaniya_9_forma2.docx | Marina S. (DEMO) | WPS Office | 2026-11-15 10:41 |
| Kompaniya_1_forma2.pdf | Bekzod T. (DEMO) | LibreOffice 7.5 | 2026-11-17 18:03 |

All three fill in the customer's **published** form ("Форма № 2"). The boilerplate is identical, but that is
legitimate because the customer wrote it. Authors, applications and days all differ, and the filled-in values
(price, term, warranty) differ. Text similarity alone must not raise the risk. Only text similarity *outside the
public template* plus matching metadata should.
