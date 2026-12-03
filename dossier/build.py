"""Dossier (служебная записка): facts from the database -> template ru/uz -> optional local LLM -> validator.

Every section carries its facts with refs (lot / protocol / group). The text of a section may contain only
numbers, dates and lot ids that appear in its facts; otherwise the paragraph is replaced by the template text.
"""
from __future__ import annotations

from api import db, views
from api.store import Store
from detectors.common import money, pct


def exact(x) -> str:
    return f"{int(x):,}".replace(",", " ") + " сум"
from dossier import llm, validator

LEGAL = {
    "ru": ("Признаки соответствуют составу, запрещённому статьёй 19 Закона Республики Узбекистан «О конкуренции» "
           "(ЗРУ-850): соглашения участников торгов, которые приводят или могут привести к повышению, снижению "
           "или поддержанию цен на торгах. Ответственность — по статье 42 того же Закона."),
    "uz": ("Belgilar O'zbekiston Respublikasining «Raqobat to'g'risida»gi Qonunining (O'RQ-850) 19-moddasida "
           "taqiqlangan holatga mos keladi: savdo ishtirokchilarining narxlarni oshirish, pasaytirish yoki ushlab "
           "turishga olib keladigan kelishuvlari. Javobgarlik — shu Qonunning 42-moddasiga muvofiq."),
}
RECOMMEND = {
    "ru": "Рекомендуется провести проверку: запросить у оператора файлы заявок, IP-адреса подачи и сведения об "
          "учредителях участников, сверить с другими лотами группы.",
    "uz": "Tekshiruv o'tkazish tavsiya etiladi: operatordan ariza fayllari, IP-manzillar va ishtirokchilar "
          "ta'sischilari haqida ma'lumot so'rash, guruhning boshqa lotlari bilan solishtirish.",
}
LIMITS = {
    "ru": "Это не доказательство сговора, а обоснованный повод для проверки. Часть признаков может иметь законное "
          "объяснение (узкий рынок, единственный поставщик). Модель ставок обучена на зарубежных картелях "
          "(Швейцария, Япония). Решение принимает сотрудник Комитета.",
    "uz": "Bu til biriktirish isboti emas, balki tekshiruv uchun asosli sababdir. Ayrim belgilar qonuniy izohga ega "
          "bo'lishi mumkin (tor bozor, yagona yetkazib beruvchi). Takliflar modeli xorijiy kartellarda o'qitilgan "
          "(Shveytsariya, Yaponiya). Qarorni Qo'mita xodimi qabul qiladi.",
}
TITLES = {
    "ru": ["Суть", "Лот и участники", "Сработавшие признаки", "Связи (группа)", "История пары «заказчик — поставщик»",
           "Оценка переплаты", "Правовая квалификация", "Рекомендация", "Ограничения"],
    "uz": ["Mohiyat", "Lot va ishtirokchilar", "Ishga tushgan belgilar", "Aloqalar (guruh)",
           "«Buyurtmachi — yetkazib beruvchi» juftligi tarixi", "Ortiqcha to'lov bahosi", "Huquqiy baho",
           "Tavsiya", "Cheklovlar"],
}
LEVEL = {"ru": {"high": "высокий", "medium": "средний", "low": "низкий"},
         "uz": {"high": "yuqori", "medium": "o'rta", "low": "past"}}
LAYER = {"ru": {"bids": "ставки", "behavior": "поведение", "graph": "связи", "documents": "документы"},
         "uz": {"bids": "takliflar", "behavior": "xulq", "graph": "aloqalar", "documents": "hujjatlar"}}


def _ddmmyyyy(iso: str | None) -> str:
    if not iso:
        return "—"
    y, m, d = iso[:10].split("-")
    return f"{d}.{m}.{y}"


REF_LABEL = {"protocol": "Протокол лота {id}", "lot": "Лот {id}", "deal": "Сделка {id}", "group": "Группа {id}",
             "company": "Компания {id}", "category": "Категория {id}"}


REF_LABEL_UZ = {"protocol": "Lot {id} bayonnomasi", "lot": "Lot {id}", "deal": "Bitim {id}", "group": "Guruh {id}",
                "company": "Kompaniya {id}", "category": "Toifa {id}"}


def relabel(secs: list[dict], lang: str) -> list[dict]:
    """Ref labels in the dossier language (facts are built with Russian labels)."""
    table = REF_LABEL_UZ if lang == "uz" else REF_LABEL
    for sec in secs:
        for f in sec["facts"]:
            r = f["ref"]
            r["label"] = table.get(r["type"], "{id}").format(id=r["id"])
    return secs


def _fact(text: str, ref_type: str, ref_id: str) -> dict:
    label = REF_LABEL.get(ref_type, "{id}").format(id=ref_id)
    return {"text": text, "ref": {"type": ref_type, "id": str(ref_id), "label": label}}


def collect(t: dict, lang: str) -> list[dict]:
    """Sections as {title, facts, template} built only from the tender card (which comes from the database)."""
    ru = lang == "ru"
    lot, T = t["tender_id"], TITLES[lang]
    date = _ddmmyyyy(t["date"])
    secs = []

    # 1. summary
    lv = LEVEL[lang][t["level"]]
    layers = ", ".join(LAYER[lang][x] for x in t["layers"])
    f = [_fact((f"Лот {lot}, дата сделки {date}" if ru else f"Lot {lot}, bitim sanasi {date}"), "lot", lot),
         _fact((f"Риск {t['risk']} из 100, уровень {lv}" if ru else f"Xavf 100 dan {t['risk']}, daraja: {lv}"), "lot", lot),
         _fact((f"Сработали слои: {layers}" if ru else f"Ishga tushgan qatlamlar: {layers}"), "lot", lot)]
    tpl = (f"По лоту {lot} от {date} система выставила риск {t['risk']} из 100 (уровень {lv}). "
           f"Признаки сговора найдены в слоях: {layers}." if ru else
           f"{date} sanadagi {lot}-lot bo'yicha tizim 100 dan {t['risk']} xavf bahosini berdi (daraja: {lv}). "
           f"Til biriktirish belgilari qatlamlarda topildi: {layers}.")
    secs.append({"title": T[0], "facts": f, "template": tpl})

    # 2. lot and participants
    ratio = t["contract_price"] / t["start_price"] if t["start_price"] else None
    f = [_fact((f"Категория: {t['category']}" if ru else f"Toifa: {t['category']}"), "lot", lot),
         _fact((f"Заказчик: {t['customer']['name']}" if ru else f"Buyurtmachi: {t['customer']['name']}"), "lot", lot),
         _fact((f"Стартовая цена {money(t['start_price'])}, итоговая {money(t['contract_price'])}" if ru else
                f"Boshlang'ich narx {money(t['start_price'])}, yakuniy {money(t['contract_price'])}"), "lot", lot)]
    if ratio:
        f.append(_fact((f"Итоговая цена составила {pct(ratio)} от стартовой" if ru else
                        f"Yakuniy narx boshlang'ichning {pct(ratio)} qismini tashkil etdi"), "lot", lot))
    for b in t["bids"]:
        who = b["company"]["name"]
        role = (" (победитель)" if ru else " (g'olib)") if b["is_winner"] else ""
        f.append(_fact((f"{who}{role}: {exact(b['price_no_vat'])} без НДС" if ru else
                        f"{who}{role}: QQSsiz {exact(b['price_no_vat'])}"), "protocol", lot))
    tpl = " ".join(x["text"].rstrip(".") + "." for x in f)
    if not t["bids"]:
        tpl += (" Протокол с ценами участников не разобран." if ru else " Ishtirokchilar narxlari bilan bayonnoma tahlil qilinmagan.")
    secs.append({"title": T[1], "facts": f, "template": tpl})

    # 3. signals (reasons are in Russian; for uz the label + points are prefixed)
    f = []
    for s in t["signals"]:
        ref = s["refs"][0] if s["refs"] else {"type": "lot", "id": lot}
        f.append(_fact(f"{s['reason']} (+{s['points']})", ref["type"], ref["id"]))
    tpl = " ".join(f"• {x['text']}." for x in f) or "—"
    secs.append({"title": T[2], "facts": f, "template": tpl})

    # 4. group
    g = t.get("group")
    if g:
        f = [_fact((f"Группа {g['id']}, компаний в группе: {g['size']}" if ru else f"{g['id']} guruhi: {g['size']} ta kompaniya"), "group", g["id"]),
             _fact((f"Победа остаётся внутри группы в {pct(g['wins_inside'], 0)} совместных лотов" if ru else
                    f"Birgalikdagi lotlarning {pct(g['wins_inside'], 0)} qismida g'alaba guruh ichida qoladi"), "group", g["id"]),
             _fact((f"Ротация побед {pct(g['rotation'], 0)}" if ru else f"G'alabalar rotatsiyasi {pct(g['rotation'], 0)}"), "group", g["id"])]
        tpl = " ".join(x["text"] + "." for x in f)
    else:
        f, tpl = [], ("Устойчивая группа участников не выявлена." if ru else "Barqaror ishtirokchilar guruhi aniqlanmadi.")
    secs.append({"title": T[3], "facts": f, "template": tpl})

    # 5. pair history
    p = t.get("pair_history")
    if p:
        f = [_fact((f"Лотов пары заказчик — победитель в этой категории за 2 года: {p['lots']}" if ru else
                    f"Buyurtmachi — g'olib juftligi: ushbu toifada 2 yilda {p['lots']} ta lot"), "lot", lot),
             _fact((f"Средняя итоговая цена {pct(p['avg_winner_to_start'])} от стартовой" if ru else
                    f"O'rtacha yakuniy narx boshlang'ichning {pct(p['avg_winner_to_start'])}"), "lot", lot),
             _fact((f"Общая сумма контрактов пары {money(p['total_uzs'])}" if ru else
                    f"Juftlik shartnomalarining umumiy summasi {money(p['total_uzs'])}"), "lot", lot)]
        tpl = " ".join(x["text"] + "." for x in f)
    else:
        f, tpl = [], ("Повторяющихся контрактов пары не найдено." if ru else "Juftlikning takroriy shartnomalari topilmadi.")
    secs.append({"title": T[4], "facts": f, "template": tpl})

    # 6. overpay
    o = t.get("overpay")
    if o and o["uzs"] > 0:
        f = [_fact((f"Оценка переплаты {money(o['uzs'])}, диапазон {money(o['range'][0])} — {money(o['range'][1])}" if ru else
                    f"Ortiqcha to'lov bahosi {money(o['uzs'])}, oraliq {money(o['range'][0])} — {money(o['range'][1])}"), "lot", lot)]
        if ru and o.get("explanation"):
            f.append(_fact(o["explanation"], "lot", lot))
        tpl = " ".join(x["text"].rstrip(".") + "." for x in f)
    else:
        f, tpl = [], ("Переплата относительно конкурентных лотов категории не выявлена." if ru else
                      "Toifaning raqobatli lotlariga nisbatan ortiqcha to'lov aniqlanmadi.")
    secs.append({"title": T[5], "facts": f, "template": tpl})

    secs.append({"title": T[6], "facts": [_fact(LEGAL[lang], "law", "ZRU-850:19")], "template": LEGAL[lang]})
    secs.append({"title": T[7], "facts": [], "template": RECOMMEND[lang]})
    secs.append({"title": T[8], "facts": [], "template": LIMITS[lang]})
    return secs


STATIC = [t for d in (RECOMMEND, LIMITS) for t in d.values()]


def check(sections: list[dict], templates: list[str]) -> tuple[list[dict], int]:
    """Validator: a paragraph with a number/date/lot id that is not in its section's facts is replaced by the
    template paragraph (built from the same facts). Returns (sections, replaced_count)."""
    out, replaced = [], 0
    for s, tpl in zip(sections, templates):
        allowed = validator.allowed_from([x["text"] for x in s["facts"]], STATIC)
        text = s["text"]
        if validator.unknown(text, allowed):
            text, replaced = tpl, replaced + 1
        out.append({**s, "text": text})
    return out, replaced


LLM_BUDGET_S = 120           # whole dossier; per paragraph at most 45 s, then the template is kept


def render(secs: list[dict], lang: str, use_llm: bool) -> tuple[list[dict], bool, int, bool, dict]:
    """Template text, optionally rewritten by the local LLM paragraph by paragraph; every paragraph then goes
    through the fact validator and falls back to its template if a number/date/lot id is not in its facts."""
    import time
    llm_ok = use_llm and llm.available()
    deadline = time.monotonic() + LLM_BUDGET_S
    drafts, rewritten = [], []
    for s in secs:
        text, by_llm = s["template"], False
        left = deadline - time.monotonic()
        if llm_ok and s["template"].strip() and left > 5:
            cand = llm.rewrite(s["template"], lang, timeout=min(45.0, left))
            if cand:
                text, by_llm = cand, True
        drafts.append({"title": s["title"], "text": text, "facts": s["facts"]})
        rewritten.append(by_llm)
    templates = [s["template"] for s in secs]
    out, replaced = check(drafts, templates)
    kept = 0
    for o, d, by_llm, tpl in zip(out, drafts, rewritten, templates):
        ok_llm = by_llm and o["text"] == d["text"]
        kept += ok_llm
        o["source"] = "llm" if ok_llm else "template"   # additive: which text the investigator sees
    # templates themselves must pass (they are built only from facts)
    _, bad_tpl = check([{**d, "text": t} for d, t in zip(drafts, templates)], templates)
    info = {"requested": bool(use_llm), "available": bool(llm_ok), "model": llm.OLLAMA_MODEL if llm_ok else None,
            "paragraphs_rewritten": int(sum(rewritten)), "paragraphs_kept": int(kept),
            "paragraphs_rejected_by_validator": int(sum(rewritten) - kept)}
    return out, kept > 0, replaced, bad_tpl == 0, info


def create(store: Store, tender_id: str, lang: str = "ru", use_llm: bool = False, mask: bool = True) -> dict | None:
    t = views.tender(store, tender_id, mask)
    if t is None:
        return None
    sections, used, replaced, ok, info = render(relabel(collect(t, lang), lang), lang, use_llm)
    d = {"id": db.next_dossier_id(), "tender_id": tender_id, "lang": lang, "created_at": db.now_iso(),
         "llm_used": used, "validation": {"passed": ok, "replaced_paragraphs": replaced}, "sections": sections,
         "llm": info}
    db.save_dossier(d)
    return d
