"""Parse an etender protocol ("bayonnoma") text, as extracted by pypdf, into bid rows.

Only what the PDF says. Fields that can't be parsed stay None, and the caller logs the lot as a failure.
"""
import re

MONEY = r"\d{1,3}(?: \d{3})*,\d{2}"


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


def key(name):
    return re.sub(r"[^0-9A-ZА-ЯЁЎҚҒҲ]", "", name.upper())


def money(s):
    return float(s.replace(" ", "").replace(",", ".")) if s else None


def num(s):
    try:
        return float(s.replace(",", "."))
    except (AttributeError, ValueError):
        return None


def _block(text, start, end):
    """start: words that may wrap across lines in the PDF table header."""
    start_re = r"\s+".join(re.escape(w) for w in start.split())
    m = re.search(start_re + r"(.*?)(?:" + end + ")", text, re.S)
    return m.group(1) if m else ""


def parse_text(lot_id, text):
    """Returns (rows, problem). rows: list of dicts with the bids.csv columns plus a few extras."""
    text = re.sub(r"=== page \d+ ===", " ", text)
    deal = _block(text, "Narx QQS siz QQS Jami", r"Ishtirokchilarning\s+yakuniy\s+bahosi")
    prices = {}
    for m in re.finditer(rf"(.+?)\s+({MONEY})\s+({MONEY})\s+({MONEY})", norm(deal)):
        prices[key(m.group(1))] = (norm(m.group(1)), money(m.group(2)), money(m.group(3)), money(m.group(4)))

    fin = _block(text, "Taklif yuborilgan sana", r"xarid qilish uchun|g‘olibni\s+aniqladi")
    # Final table: one row per bidder ending in its submission time. Score cells can be numbers or
    # "O'tgan" (passed) / "O'ta olmagan" (did not pass, i.e. disqualified: no score, no price in deal table).
    scores = {}
    val = r"(?:\d+(?:,\d+)?|O['‘’`ʻ]ta olmagan|O['‘’`ʻ]tgan)"
    tail = re.compile(rf"^(.+?)(?:\s+(Muvofiq|Nomuvofiq|Mos emas))?((?:\s+{val}){{3,4}})\s*$")
    for m in re.finditer(r"(.+?)\s+(\d\d\.\d\d\.\d{4} \d\d:\d\d)", norm(fin)):
        t = tail.match(m.group(1).strip())
        if not t:
            continue
        vals = re.findall(val, t.group(3))
        final = num(vals[-1]) if re.fullmatch(r"\d+(?:,\d+)?", vals[-1]) else None
        disq = any("olmagan" in v for v in vals) or t.group(2) in ("Nomuvofiq", "Mos emas")
        scores[key(t.group(1))] = (norm(t.group(1)), "disqualified" if disq else (t.group(2) or ""), final, m.group(2))

    # INN is 9 digits for Uzbek companies; foreign bidders show other ids (e.g. 8 digits), so accept 5-15
    w = re.search(r"g‘olibni\s+aniqladi:\s*(.+?)\s+(\d{5,15})\s", text, re.S)
    r = re.search(r"zahira\s+g‘olibi:\s*(.+?)\s*\(\s*(\d{5,15})\s*\)", text, re.S)
    win_k, res_k = (key(w.group(1)) if w else None), (key(r.group(1)) if r else None)

    rows = []
    for k in dict.fromkeys(list(prices) + list(scores)):
        p = prices.get(k, (None, None, None, None))
        s = scores.get(k, (None, None, None, None))
        is_w, is_r = int(k == win_k), int(k == res_k)
        rows.append({
            "lot_id": lot_id, "participant_name": p[0] or s[0],
            "participant_inn": (w.group(2) if is_w else r.group(2) if is_r else ""),
            "price_with_vat": p[3], "price_without_vat": p[1], "score": s[2], "submitted_at": s[3],
            "is_winner": is_w, "is_reserve": is_r, "disqualified": int(s[1] == "disqualified"),
        })

    problems = []
    if not rows:
        problems.append("no participants parsed")
    disq = {k for k, s in scores.items() if s[1] == "disqualified"}
    keys = list(dict.fromkeys(list(prices) + list(scores)))
    if any(rows[i]["price_with_vat"] is None and k not in disq for i, k in enumerate(keys)):
        problems.append("missing price for some participants")
    if any(rows[i]["score"] is None and k not in disq for i, k in enumerate(keys)):
        problems.append("missing score for some participants")
    if not w:
        problems.append("winner not found")
    elif rows and not any(x["is_winner"] for x in rows):
        problems.append("winner name not matched to a participant")
    return rows, "; ".join(problems)
