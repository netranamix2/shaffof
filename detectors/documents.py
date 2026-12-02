"""Layer D (demo files only): compare metadata and text of a lot's bid documents (docx / pdf).

Text similarity alone never makes a strong verdict: bidders legitimately fill the customer's public form.
Strong = same author/editor + created close in time + (similar text or shared typos).
"""
from __future__ import annotations

import io
import itertools
import re
import zipfile
from datetime import datetime, timedelta, timezone

from rapidfuzz import fuzz
from rapidfuzz.distance import Levenshtein

TZ = timezone(timedelta(hours=5))
CLOSE_MIN = 60
# frequent misspellings in Russian/Uzbek business letters (extended as cases come in)
KNOWN_TYPOS = {"соответсвии", "соответсвие", "извесно", "впоследствие", "будующий", "учавствовать",
               "руководствоватся", "придоставить", "сотрудничесво"}
WORD = re.compile(r"[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳʻʼ'-]{5,}")


def _parse_pdf_date(s) -> datetime | None:
    if not s:
        return None
    m = re.match(r"D?:?(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?([+-Z])?(\d{2})?'?(\d{2})?", str(s))
    if not m:
        return None
    y, mo, d, h, mi, se, sign, th, tm = m.groups()
    tz = TZ
    if sign in "+-" and sign and th:
        off = timedelta(hours=int(th), minutes=int(tm or 0))
        tz = timezone(off if sign == "+" else -off)
    elif sign == "Z":
        tz = timezone.utc
    return datetime(int(y), int(mo), int(d), int(h or 0), int(mi or 0), int(se or 0), tzinfo=tz)


def read_docx(data: bytes) -> dict:
    import docx
    d = docx.Document(io.BytesIO(data))
    cp = d.core_properties
    app = ""
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if "docProps/app.xml" in z.namelist():
            m = re.search(r"<Application>(.*?)</Application>", z.read("docProps/app.xml").decode("utf-8", "ignore"))
            app = m.group(1) if m else ""
    def utc(x):
        return x.replace(tzinfo=timezone.utc).astimezone(TZ) if x else None
    text = "\n".join(p.text for p in d.paragraphs)
    for t in d.tables:
        for row in t.rows:
            text += "\n" + " | ".join(c.text for c in row.cells)
    return {"author": cp.author or "", "last_modified_by": cp.last_modified_by or "", "created": utc(cp.created),
            "modified": utc(cp.modified), "app": app, "text": text}


def read_pdf(data: bytes) -> dict:
    from pypdf import PdfReader
    r = PdfReader(io.BytesIO(data))
    md = r.metadata or {}
    text = "\n".join((p.extract_text() or "") for p in r.pages)
    return {"author": str(md.get("/Author") or ""), "last_modified_by": "",
            "created": _parse_pdf_date(md.get("/CreationDate")), "modified": _parse_pdf_date(md.get("/ModDate")),
            "app": str(md.get("/Creator") or md.get("/Producer") or ""), "text": text}


def read(name: str, data: bytes) -> dict:
    low = name.lower()
    try:
        if low.endswith(".docx"):
            return read_docx(data)
        if low.endswith(".pdf"):
            return read_pdf(data)
    except Exception as e:  # unreadable file: still listed, no metadata
        return {"author": "", "last_modified_by": "", "created": None, "modified": None, "app": "", "text": "",
                "error": str(e)}
    return {"author": "", "last_modified_by": "", "created": None, "modified": None, "app": "", "text": "",
            "error": "unsupported type"}


def _words(text: str) -> set[str]:
    return {w.lower() for w in WORD.findall(text)}


def _inner_typo(w: str, v: str) -> bool:
    """w is v with one letter dropped/changed inside the word (endings differ by inflection, not by typos)."""
    if len(v) < len(w) or Levenshtein.distance(w, v) != 1:
        return False
    ops = Levenshtein.editops(w, v)
    return all(op.src_pos < len(w) - 2 for op in ops)


def _typos(a: set[str], b: set[str], vocab_rest: set[str]) -> list[str]:
    """Words shared by both files that look misspelled: a known typo, or a 1-edit variant of a word used elsewhere."""
    out = []
    for w in sorted(a & b):
        if w in KNOWN_TYPOS:
            out.append(w)
            continue
        if any(_inner_typo(w, v) for v in vocab_rest if v[:3] == w[:3]):
            out.append(w)
    return out


def check(blobs: list[tuple[str, bytes]]) -> dict:
    docs = [(name, read(name, data)) for name, data in blobs]
    files = [{"name": n, "author": d["author"], "last_modified_by": d["last_modified_by"],
              "created": d["created"].isoformat() if d["created"] else None,
              "modified": d["modified"].isoformat() if d["modified"] else None, "app": d["app"],
              **({"error": d["error"]} if d.get("error") else {})} for n, d in docs]
    words = {n: _words(d["text"]) for n, d in docs}
    matches, strengths = [], []
    for (na, a), (nb, b) in itertools.combinations(docs, 2):
        same_author = bool(a["author"]) and a["author"].strip().lower() == b["author"].strip().lower()
        same_editor = bool(a["last_modified_by"]) and a["last_modified_by"] == b["last_modified_by"]
        same_app = bool(a["app"]) and a["app"] == b["app"]
        minutes = None
        if a["created"] and b["created"]:
            minutes = round(abs((a["created"] - b["created"]).total_seconds()) / 60)
        sim = fuzz.token_set_ratio(a["text"], b["text"]) / 100 if a["text"] and b["text"] else 0.0
        rest = set().union(*(w for n, w in words.items() if n not in (na, nb))) if len(docs) > 2 else set()
        # correct spellings can also sit in the pair itself (one file has the typo in one place only)
        typos = _typos(words[na], words[nb], rest | (words[na] ^ words[nb]))
        close = minutes is not None and minutes <= CLOSE_MIN
        meta = same_author or same_editor
        if meta and close and (sim >= 0.8 or typos):
            strength = "strong"
        elif sum([meta, close, bool(typos)]) >= 2:
            strength = "medium"
        elif sim >= 0.8 or typos or meta:
            strength = "weak"
        else:
            strength = "none"
        strengths.append(strength)
        signals = [c for c, on in [("same_author", meta), ("close_creation_time", close), ("same_typos", bool(typos))] if on]
        matches.append({"a": na, "b": nb, "same_author": same_author, "same_editor": same_editor, "same_app": same_app,
                        "minutes_apart": minutes, "text_similarity": round(sim, 3), "shared_typos": typos,
                        "signals": signals, "strength": strength})
    order = ["none", "weak", "medium", "strong"]
    verdict = max(strengths, key=order.index) if strengths else "none"
    return {"files": files, "matches": matches, "verdict": verdict, "demo_only": True}
