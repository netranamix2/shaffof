# Shaffof — long demo (Uzbek, 1920×1080, 30 fps, 120 s)

## Angle
For Raqobat qo‘mitasi experts: one big number (165 139 deals), the problem as the pitch deck states it (checks start after a complaint, manual, weeks), then a walkthrough of the **real product**: every page of the platform, in Uzbek, with captions, a chapter counter, highlights and cursor clicks. It closes on the deck's roadmap (pilot in one department) and its position: "not a verdict, a grounded reason to check; the decision stays with the inspector".

## How the screens were made
- The real web app (`web/`, production build, mock mode, demo mask ON) was driven by headless Firefox (`work/tools/shots.mjs`).
- Russian UI text was swapped for Uzbek in the browser at capture time: `work/uz.json` (≈560 strings) plus pattern rules (`work/uz_rules.json`) and a canvas text patch for graph labels. Layout, colours, data and components are the real ones.
- Company and customer names are the demo-mask pseudonyms (Kompaniya 14946, Buyurtmachi 1169). Document-check files are the labelled demo sets.
- Geist has no U+02BB, so oʻ/gʻ use the identical-looking ‘ (U+2018).

## Music and voice
120 BPM, D minor, Dm–B♭–F–C. Dark intro, impact on the reveal, groove under the product walkthrough with two soft lead passages, a riser into the outro. The SFX (clicks, whooshes on cuts, blips on highlights) sit on the same grid. The voice is espeak-ng Uzbek, ducked under the music. The script is in `narration-long.txt`.

## Storyboard
| Time (s) | Chapter | Scene |
|---|---|---|
| 0.0–5.5 | — | HOOK — the one big number: 165 139 deals, "Hammasini kim tekshiradi?" |
| 5.5–10.5 | — | PROBLEM (deck) — Shikoyat → Qo‘lda solishtirish → Haftalar |
| 10.5–17.0 | — | REVEAL — logo, "Til biriktirishni topadi. Dalillarni o‘zi yig‘adi." → "Haftalar emas — daqiqalar" |
| 17.0–24.0 | — | HOW (deck) — 4 steps: Yig‘amiz · Bog‘laymiz · Baholaymiz · Dosye |
| 24.0–27.0 | 01 Shaffof | `landing_hero` — «Tergovchi uchun SI yordamchi» |
| 27.0–30.5 | 01 Shaffof | `landing_layers` — «To‘rt qatlam dalil — bitta tizimda» |
| 30.5–35.5 | 02 Ishlar lentasi | `alerts_top` — «Eng xavfli ishlar — birinchi» |
| 35.5–41.0 | 02 Ishlar lentasi | `alerts_list` — «Har bir ish — sababi bilan» |
| 41.0–46.5 | 03 Ish kartasi | `tender_top` — «Nega shubhali — bir qarashda» |
| 46.5–50.0 | 03 Ish kartasi | `tender_top` — «Xavf 0–100 va qatlamlar ulushi» |
| 50.0–55.0 | 03 Ish kartasi | `tender_evidence` — «Har bir dalil — toifa meʼyori bilan» |
| 55.0–58.0 | 03 Ish kartasi | `tender_evidence` — «Ortiqcha to‘lov bahosi» |
| 58.0–62.5 | 03 Ish kartasi | `tender_bids` — «Takliflar zinapoyasi va vaqt» |
| 62.5–66.5 | 04 Guruhlar | `groups_list` — «Bozorni bo‘lishadigan guruhlar» |
| 66.5–71.0 | 04 Guruhlar | `group_top` — «Kim kim bilan bog‘liq» |
| 71.0–75.5 | 04 Guruhlar | `group_rot` — «Navbat bilan g‘alaba va abadiy yutqazuvchilar» |
| 75.5–79.0 | 05 Kompaniya | `company` — «Har bir ishtirokchi profili» |
| 79.0–83.5 | 06 Bozor | `market` — «Toifa meʼyorlari — bozor manzarasi» |
| 83.5–89.5 | 07 Hujjatlar | `documents` — «Bitta muallif — to‘rt «raqobatchi»» |
| 89.5–91.5 | 08 Dosye | `tender_top` — «Dosye — bir bosishda» |
| 91.5–97.0 | 08 Dosye | `dossier` — «Har bir fakt manba bilan tekshirilgan» |
| 97.0–101.0 | 09 Fikr-mulohaza | `tender_flag` — «Inspektor belgisi modelni o‘qitadi» |
| 101.0–104.5 | 10 Ishonch | `validation` — «Isbotlangan kartellarda tekshirilgan» |
| 104.5–107.5 | 10 Ishonch | `model` — «Har kecha yangilanadi» |
| 107.5–110.0 | 11 Maʼlumotlar | `sources` — «Ochiq maʼlumot: etender.uzex.uz» |
| 110.0–114.0 | 12 Joriy etish | `landing_road` — «Pilot — Qo‘mitaning bitta bo‘limida» |
| 114.0–120.0 | — | OUTRO — Shaffof savdo — adolatli raqobat · Hukm emas — tekshiruv uchun asosli sabab · Qaror har doim inspektorda |
