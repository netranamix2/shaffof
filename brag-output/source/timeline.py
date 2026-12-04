"""Timeline for the long Uzbek Shaffof demo. Writes timeline.json (used by long.html and music2.py)."""
import json

INTRO = [  # animated scenes drawn in long.html
    {"id": "hook", "d": 5.5},
    {"id": "prob", "d": 5.0},
    {"id": "reveal", "d": 6.5},
    {"id": "steps", "d": 7.0},
]
# cam: [lt, x, y, z] = shot point at window top-left, zoom. hl: [lt0, lt1, [x,y,w,h]]. clicks: [lt, x, y].
# mask: [lt_fade_start, [x,y,w,h]] hides a region until the click "produces" it.
SHOTS = [
    dict(img="landing_hero", d=3.0, ch="Shaffof", cap="Tergovchi uchun SI yordamchi",
         cam=[[0, 0, 0, 1], [3, 300, 60, 1.12]], voice="Tergovchi uchun sunʼiy intellekt yordamchisi."),
    dict(img="landing_layers", d=3.5, ch="Shaffof", cap="To‘rt qatlam dalil — bitta tizimda",
         cam=[[0, 0, 0, 1], [3.5, 200, 90, 1.15]], voice="Toʻrt qatlam dalil, bitta tizimda."),
    dict(img="alerts_top", d=5.0, ch="Ishlar lentasi", cap="Eng xavfli ishlar — birinchi",
         cam=[[0, 0, 0, 1], [1.0, 0, 0, 1], [2.5, 276, 220, 1.18], [5, 276, 228, 1.2]],
         hl=[[2.6, 4.8, [296, 240, 1580, 330]]], voice="Eng xavfli ishlar birinchi turadi."),
    dict(img="alerts_list", d=5.5, ch="Ishlar lentasi", cap="Har bir ish — sababi bilan",
         cam=[[0, 0, 150, 1], [5.5, 0, 235, 1.04]],
         hl=[[1.0, 3.0, [300, 470, 905, 82]], [3.2, 5.3, [1232, 269, 644, 976]]],
         cursor=[[0.3, 1100, 900], [2.2, 700, 508], [5.5, 700, 508]], clicks=[[2.5, 700, 508]],
         voice="Har bir ish sababi bilan koʻrsatiladi."),
    dict(img="tender_top", d=5.5, ch="Ish kartasi", cap="Nega shubhali — bir qarashda",
         cam=[[0, 0, 0, 1], [1.0, 0, 0, 1], [2.8, 260, 300, 1.35], [5.5, 260, 300, 1.38]],
         hl=[[2.9, 5.3, [321, 379, 1078, 154]]], voice="Nega shubhali, bir qarashda."),
    dict(img="tender_top", d=3.5, ch="Ish kartasi", cap="Xavf 0–100 va qatlamlar ulushi",
         cam=[[0, 260, 300, 1.38], [1.0, 915, 330, 1.9], [3.5, 920, 334, 1.94]],
         hl=[[1.2, 3.4, [1420, 380, 460, 190]]], voice="Xavf bahosi va har bir qatlam ulushi."),
    dict(img="tender_evidence", d=5.0, ch="Ish kartasi", cap="Har bir dalil — toifa meʼyori bilan",
         cam=[[0, 0, 0, 1], [5, 0, 330, 1.0]],
         hl=[[0.5, 2.6, [320, 380, 500, 300]], [2.7, 4.9, [830, 380, 490, 300]]],
         voice="Har bir dalil toifa meʼyori bilan solishtiriladi."),
    dict(img="tender_evidence", d=3.0, ch="Ish kartasi", cap="Ortiqcha to‘lov bahosi",
         cam=[[0, 0, 330, 1.0], [0.9, 950, 250, 2.0], [3, 950, 254, 2.03]],
         hl=[[1.0, 2.9, [1365, 295, 511, 256]]], voice="Ortiqcha toʻlov bahosi."),
    dict(img="tender_bids", d=4.5, ch="Ish kartasi", cap="Takliflar zinapoyasi va vaqt",
         cam=[[0, 0, 180, 1.05], [4.5, 100, 236, 1.15]],
         hl=[[0.5, 2.3, [296, 295, 912, 283]], [2.4, 4.3, [1232, 295, 644, 283]]],
         voice="Takliflar zinapoyasi va topshirish vaqti."),
    dict(img="groups_list", d=4.0, ch="Guruhlar", cap="Bozorni bo‘lishadigan guruhlar",
         cam=[[0, 0, 0, 1], [4, 150, 120, 1.12]], hl=[[1.2, 3.8, [300, 280, 520, 250]]],
         voice="Bozorni boʻlishadigan guruhlar."),
    dict(img="group_top", d=4.5, ch="Guruhlar", cap="Kim kim bilan bog‘liq",
         cam=[[0, 0, 0, 1], [1.0, 0, 0, 1], [2.5, 280, 480, 1.2], [4.5, 280, 488, 1.22]],
         hl=[[2.6, 4.4, [296, 542, 1045, 591]]], voice="Kim kim bilan bogʻliq."),
    dict(img="group_rot", d=4.5, ch="Guruhlar", cap="Navbat bilan g‘alaba va abadiy yutqazuvchilar",
         cam=[[0, 0, 0, 1.05], [4.5, 0, 40, 1.08]],
         hl=[[0.4, 2.4, [296, 277, 1580, 245]], [2.5, 4.4, [1365, 545, 511, 180]]],
         voice="Navbat bilan gʻalaba va abadiy yutqazuvchilar."),
    dict(img="company", d=3.5, ch="Kompaniya", cap="Har bir ishtirokchi profili",
         cam=[[0, 0, 0, 1], [3.5, 250, 200, 1.15]], hl=[[1.0, 3.4, [296, 488, 778, 201]]],
         voice="Har bir ishtirokchi profili."),
    dict(img="market", d=4.5, ch="Bozor", cap="Toifa meʼyorlari — bozor manzarasi",
         cam=[[0, 0, 0, 1], [4.5, 280, 330, 1.2]],
         hl=[[0.5, 2.2, [296, 425, 912, 491]], [2.3, 4.4, [1232, 425, 644, 600]]],
         voice="Toifa meʼyorlari va bozor manzarasi."),
    dict(img="documents", d=6.0, ch="Hujjatlar", cap="Bitta muallif — to‘rt «raqobatchi»",
         cam=[[0, 0, 0, 1], [1.6, 0, 0, 1], [3.0, 285, 200, 1.2], [6, 288, 204, 1.21]],
         mask=[[1.25, [290, 600, 1600, 480]]],
         hl=[[3.0, 4.6, [296, 622, 1580, 176]], [4.6, 5.9, [296, 823, 1580, 257]]],
         cursor=[[0.0, 1000, 900], [0.9, 480, 398], [6, 480, 398]], clicks=[[1.1, 480, 398]],
         voice="Bitta muallif, toʻrt raqobatchi."),
    dict(img="tender_top", d=2.0, ch="Dosye", cap="Dosye — bir bosishda",
         cam=[[0, 700, 100, 1.6], [2, 705, 102, 1.62]],
         cursor=[[0.0, 1300, 450], [0.8, 1518, 236], [2, 1518, 236]], clicks=[[1.0, 1518, 236]],
         voice="Dosye bir bosishda."),
    dict(img="dossier", d=5.5, ch="Dosye", cap="Har bir fakt manba bilan tekshirilgan",
         cam=[[0, 250, 0, 1.15], [5.5, 250, 800, 1.15]], hl=[[0.6, 2.4, [580, 376, 520, 40]]],
         voice="Har bir fakt manba bilan tekshirilgan."),
    dict(img="tender_flag", d=4.0, ch="Fikr-mulohaza", cap="Inspektor belgisi modelni o‘qitadi",
         cam=[[0, 790, 100, 1.7], [4, 792, 108, 1.72]], mask=[[0.95, [1500, 252, 270, 160]]],
         cursor=[[0.0, 1400, 500], [0.7, 1667, 233], [1.6, 1667, 233], [2.3, 1600, 283], [4, 1600, 283]],
         clicks=[[0.85, 1667, 233], [2.6, 1600, 283]], hl=[[2.7, 3.9, [1517, 264, 214, 38]]],
         voice="Inspektor belgisi modelni oʻqitadi."),
    dict(img="validation", d=3.5, ch="Ishonch", cap="Isbotlangan kartellarda tekshirilgan",
         cam=[[0, 0, 0, 1], [3.5, 270, 200, 1.15]], hl=[[0.8, 3.4, [833, 275, 517, 374]]],
         voice="Isbotlangan kartellarda tekshirilgan."),
    dict(img="model", d=3.0, ch="Ishonch", cap="Har kecha yangilanadi",
         cam=[[0, 0, 250, 1], [3, 0, 290, 1.0]], hl=[[0.5, 2.9, [296, 649, 1580, 315]]],
         voice="Har kecha yangilanadi."),
    dict(img="sources", d=2.5, ch="Maʼlumotlar", cap="Ochiq maʼlumot: etender.uzex.uz",
         cam=[[0, 0, 0, 1], [2.5, 250, 150, 1.1]], hl=[[0.5, 2.4, [296, 328, 515, 217]]],
         voice="Ochiq maʼlumotlar."),
    dict(img="landing_road", d=4.0, ch="Joriy etish", cap="Pilot — Qo‘mitaning bitta bo‘limida",
         cam=[[0, 310, 0, 1.5], [4, 318, 0, 1.52]], hl=[[0.6, 3.8, [326, 312, 403, 191]]],
         voice="Pilot Qoʻmitaning bitta boʻlimida."),
]
OUTRO = {"id": "outro", "d": 6.0}

t = 0.0
for s in INTRO:
    s["t0"] = t; t += s["d"]
for s in SHOTS:
    s["t0"] = t; t += s["d"]
OUTRO["t0"] = t; t += OUTRO["d"]
chapters = []
for s in SHOTS:
    if not chapters or chapters[-1] != s["ch"]:
        chapters.append(s["ch"])
for s in SHOTS:
    s["chn"] = chapters.index(s["ch"]) + 1
json.dump({"T": t, "intro": INTRO, "shots": SHOTS, "outro": OUTRO, "nch": len(chapters)},
          open("timeline.json", "w"), ensure_ascii=False, indent=1)
print("total", t, "chapters", chapters)
