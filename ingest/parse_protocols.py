"""Parse an etender protocol ("bayonnoma") text, as extracted by pypdf, into bid rows.

Only what the PDF says. Fields that can't be parsed stay None, and the caller logs the lot as a failure.

Two tables are read:
- price table ("Narx QQS siz QQS Jami"): name + price without VAT, VAT, total. A long name can wrap around the
  price cells (part before, part after).
- final table ("Taklif yuborilgan sana"): name, compliance, 3-4 score cells, submission date and time. A long
  name can wrap around the date cell, so the date may come before, inside or after the name; the time always
  ends the row. Rows are therefore split at each time, and date/compliance/score cells are taken out of the
  row, leaving the name.
Price rows are matched to final-table rows by normalized name (ingest.companies.name_norm, fuzzy), not by an
exact string, so "MCHJ X MCHJ" and "X MCHJ" are one bidder.
"""
import re
from difflib import SequenceMatcher

from ingest.companies import name_norm

MONEY = r"\d{1,3}(?: \d{3})*,\d{2}"
DATE = r"\d\d\.\d\d\.\d{4}"
TIME = r"(?<![\d:.])\d\d:\d\d(?![\d:])"
APOS = "['‘’`ʻʼ]"
VAL = rf"(?:\d+(?:,\d+)?|O{APOS}ta olmagan|O{APOS}tgan)"
VALRUN = re.compile(rf"(?<!\S){VAL}(?:\s+{VAL}){{2,3}}(?!\S)")
COMPL = re.compile(r"(?<!\S)(Muvofiq|Nomuvofiq|Mos emas)(?!\S)")
JUNK = re.compile(rf"{DATE}|{TIME}|(?<!\S)(?:Muvofiq|Nomuvofiq|Mos emas|O{APOS}ta olmagan|O{APOS}tgan)(?!\S)")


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


def clean_name(s):
    """Remove protocol cells (dates, times, compliance/pass words) that got glued onto a name."""
    return norm(JUNK.sub(" ", s or "")).strip(" -,;")


def _letters(s):
    return len(re.findall(r"[^\W\d_]", s or ""))


def sim(a, b):
    na, nb = name_norm(a), name_norm(b)
    if not na or not nb:
        return 0.0
    if na == nb:
        return 1.0
    short, long_ = sorted((na, nb), key=len)
    if len(short) >= 5 and short in long_:
        return 0.9
    return SequenceMatcher(None, na, nb).ratio()


def _block(text, start, end):
    """start: words that may wrap across lines in the PDF table header."""
    start_re = r"\s+".join(re.escape(w) for w in start.split())
    m = re.search(start_re + r"(.*?)(?:" + end + ")", text, re.S)
    return m.group(1) if m else ""


def _price_rows(deal):
    """[(name, without_vat, vat, total)]; a letterless name takes the text after its prices (wrapped name)."""
    s = norm(deal)
    ms = list(re.finditer(rf"({MONEY})\s+({MONEY})\s+({MONEY})", s))
    out = []
    for i, m in enumerate(ms):
        before = s[(ms[i - 1].end() if i else 0):m.start()]
        after = s[m.end():(ms[i + 1].start() if i + 1 < len(ms) else len(s))]
        name = clean_name(before)
        if _letters(name) < 3 and _letters(after) >= 3 and i + 1 == len(ms):
            name = clean_name(name + " " + after)
        out.append((name, money(m.group(1)), money(m.group(2)), money(m.group(3))))
    return out


def _score_rows(fin):
    """[(name, status, final_score, 'dd.mm.yyyy hh:mm')]"""
    s = norm(fin)
    out, pos = [], 0
    for tm in re.finditer(TIME, s):
        seg, pos = s[pos:tm.start()], tm.end()
        dates = list(re.finditer(DATE, seg))
        runs = list(VALRUN.finditer(seg))
        if not dates or not runs:
            continue
        run = runs[-1]
        vals = re.findall(VAL, run.group(0))
        c = COMPL.search(seg)
        name = clean_name(seg[:run.start()] + " " + seg[run.end():])
        if _letters(name) < 2:
            continue
        final = num(vals[-1]) if re.fullmatch(r"\d+(?:,\d+)?", vals[-1]) else None
        disq = any("olmagan" in v for v in vals) or (c and c.group(1) in ("Nomuvofiq", "Mos emas"))
        out.append((name, "disqualified" if disq else (c.group(1) if c else ""), final,
                    f"{dates[-1].group(0)} {tm.group(0)}"))
    return out


def _best(name, cands, used, thr=0.6):
    best, bi = thr, None
    for i, c in enumerate(cands):
        if i in used:
            continue
        v = sim(name, c)
        if v >= best:
            best, bi = v, i
    return bi


def parse_text(lot_id, text):
    """Returns (rows, problem). rows: list of dicts with the bids.csv columns plus `disqualified`."""
    text = re.sub(r"=== page \d+ ===", " ", text)
    prices = _price_rows(_block(text, "Narx QQS siz QQS Jami", r"Ishtirokchilarning\s+yakuniy\s+bahosi"))
    scores = _score_rows(_block(text, "Taklif yuborilgan sana", r"xarid qilish uchun|g‘olibni\s+aniqladi"))

    # match price rows to score rows by normalized name
    pairs, used = [], set()
    for pi, p in enumerate(prices):
        si = _best(p[0], [s[0] for s in scores], used) if _letters(p[0]) >= 3 else None
        if si is not None:
            used.add(si)
        pairs.append((pi, si))
    free = [i for i in range(len(scores)) if i not in used and scores[i][1] != "disqualified"]
    lone = [k for k, (pi, si) in enumerate(pairs) if si is None and _letters(prices[pi][0]) < 3]
    if len(lone) == 1 and len(free) == 1:  # a price row whose name was lost to wrapping
        pairs[lone[0]] = (pairs[lone[0]][0], free[0])
        used.add(free[0])
    pairs += [(None, si) for si in range(len(scores)) if si not in used]

    # INN is 9 digits for Uzbek companies; foreign bidders show other ids (e.g. 8 digits), so accept 5-15
    w = re.search(r"g‘olibni\s+aniqladi:\s*(.+?)\s+(\d{5,15})\s", text, re.S)
    r = re.search(r"zahira\s+g‘olibi:\s*(.+?)\s*\(\s*(\d{5,15})\s*\)", text, re.S)

    rows = []
    for pi, si in pairs:
        p = prices[pi] if pi is not None else (None, None, None, None)
        s = scores[si] if si is not None else (None, None, None, None)
        name = p[0] if _letters(p[0]) >= 3 else (s[0] or p[0])
        rows.append({
            "lot_id": lot_id, "participant_name": name, "participant_inn": "",
            "price_with_vat": p[3], "price_without_vat": p[1], "score": s[2], "submitted_at": s[3],
            "is_winner": 0, "is_reserve": 0, "disqualified": int(s[1] == "disqualified"),
        })
    names = [x["participant_name"] or "" for x in rows]
    for m, flag in ((w, "is_winner"), (r, "is_reserve")):
        if m:
            i = _best(norm(m.group(1)), names, set(), thr=0.5)
            if i is not None:
                rows[i][flag], rows[i]["participant_inn"] = 1, m.group(2)

    problems = []
    if not rows:
        problems.append("no participants parsed")
    if any(x["price_with_vat"] is None and not x["disqualified"] for x in rows):
        problems.append("missing price for some participants")
    if any(x["score"] is None and not x["disqualified"] for x in rows):
        problems.append("missing score for some participants")
    if not w:
        problems.append("winner not found")
    elif rows and not any(x["is_winner"] for x in rows):
        problems.append("winner name not matched to a participant")
    return rows, "; ".join(problems)
