"""Company keys -> data/processed/companies.parquet

company_key = inn:<INN>             when the INN is known
            = inn:<INN>             when a name without INN normalizes to exactly one known INN
            = name:<name_norm>      otherwise (losing bidders in protocols have names only)

name_norm (a matching key, not for display):
  lowercase -> Cyrillic to Latin (Uzbek + Russian) -> strip quotes/apostrophes/punctuation
  -> fold common spelling variants (x->h, q->k, since people write "Бахолаш"/"BAHOLASH", "к" for "қ")
  -> legal forms unified and moved to the end: mchj (OOO/ООО/МЧЖ/LLC/...), xk (XK/ХК/ЧП),
     aj (AJ/АЖ/AO/ОАО/JSC), qk (QK/ҚК/СП), ytt (YTT/ЯТТ/YATT), duk (DUK/ГУП), uk (UK/УП)
display_name: the most frequent raw spelling. aliases: every raw spelling seen.
is_individual: ingest.individuals rule (never displayed).

Sources: deals.parquet (winners) and, when present, bids.parquet or bids.csv (all participants).
Customers are always keyed by INN in features and are not included here.

Usage (from repo root): python -X utf8 -m ingest.companies [processed_dir=data/processed]
"""
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

import pandas as pd

from ingest.individuals import is_individual

REPO = Path(__file__).resolve().parents[1]
PROC = REPO / "data" / "processed"  # set from argv only when run as a script

_CYR = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "yo", "ж": "j", "з": "z", "и": "i",
    "й": "y", "к": "k", "л": "l", "м": "m", "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t",
    "у": "u", "ф": "f", "х": "x", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "sh", "ъ": "", "ы": "i", "ь": "",
    "э": "e", "ю": "yu", "я": "ya", "ў": "o", "қ": "q", "ғ": "g", "ҳ": "h", "і": "i", "ә": "a", "ө": "o",
    "ү": "u", "ң": "n",
}
# multi-word legal forms (after transliteration + folding), longest first
_PHRASES = [
    (r"\bmasuliyati cheklangan jamiyati\b", "mchj"),
    (r"\bmasuliyati cheklangan jamiyat\b", "mchj"),
    (r"\bobshchestvo s ogranichennoy otvetstvennostyu\b", "mchj"),
    (r"\bobshestvo s ogranichennoy otvetstvennostyu\b", "mchj"),
    (r"\bxususiy korhona\b", "xk"), (r"\bhususiy korhona\b", "xk"),
    (r"\bchastnoe predpriyatie\b", "xk"),
    (r"\baksiyadorlik jamiyati\b", "aj"), (r"\baktsionernoe obshchestvo\b", "aj"),
    (r"\bkoshma korhona\b", "qk"), (r"\bsovmestnoe predpriyatie\b", "qk"),
    (r"\byakka tartibdagi tadbirkor\b", "ytt"),
    (r"\bdavlat unitar korhonasi\b", "duk"),
]
_TOKENS = {
    "ooo": "mchj", "mchj": "mchj", "mchzh": "mchj", "llc": "mchj", "ltd": "mchj", "mchjsi": "mchj",
    "xk": "xk", "hk": "xk", "chp": "xk",
    "aj": "aj", "ao": "aj", "oao": "aj", "zao": "aj", "pao": "aj", "jsc": "aj", "atb": "aj",
    "qk": "qk", "kk": "qk", "sp": "qk",
    "ytt": "ytt", "yatt": "ytt",
    "duk": "duk", "gup": "duk",
    "uk": "uk", "up": "uk",
}


def name_norm(raw) -> str:
    if raw is None or (isinstance(raw, float) and pd.isna(raw)):
        return ""
    s = str(raw).lower()
    s = "".join(_CYR.get(ch, ch) for ch in s)
    s = re.sub(r"[\"'`‘’ʻʼ‛″“”„«»]", "", s)          # quotes and apostrophes (o‘ -> o)
    s = re.sub(r"[^0-9a-z]+", " ", s)
    s = s.replace("x", "h").replace("q", "k")         # spelling fold for matching
    s = s.replace("hk", "xk")                         # keep the canonical form token readable
    forms = []
    for pat, form in _PHRASES:
        pat = pat.replace("x", "h").replace("q", "k").replace("hk", "xk")
        if re.search(pat, s):
            forms.append(form)
            s = re.sub(pat, " ", s)
    words = []
    for w in s.split():
        canon = _TOKENS.get(w) or _TOKENS.get(w.replace("h", "x"))
        if canon:
            forms.append(canon)
        else:
            words.append(w)
    core = " ".join(words)
    return " ".join([core] + sorted(set(forms))).strip()


def load_sources():
    recs = []  # (raw_name, inn, source)
    d = pd.read_parquet(PROC / "deals.parquet", columns=["winner_name", "winner_inn"])
    recs += [(n, i, "deal") for n, i in zip(d.winner_name, d.winner_inn) if n or i]
    for f in (PROC / "bids.parquet", PROC / "bids.csv"):
        if f.exists():
            b = pd.read_parquet(f) if f.suffix == ".parquet" else pd.read_csv(f, dtype=str, encoding="utf-8-sig")
            recs += [(n, (i if isinstance(i, str) and i.strip() else None), "bid")
                     for n, i in zip(b.participant_name, b.participant_inn)]
            print(f"  + {len(b)} bid rows from {f.name}")
            break
    return recs


def _clean_inn(inn):
    if inn is None or (not isinstance(inn, str) and pd.isna(inn)):
        return None
    inn = str(inn).strip()
    return inn if inn and inn.lower() not in ("nan", "none", "<na>") else None


def build(recs):
    norm = [(raw if isinstance(raw, str) else None, _clean_inn(inn), name_norm(raw)) for raw, inn, _ in recs]
    inns_by_name = defaultdict(set)
    for raw, inn, nn in norm:
        if inn and nn:
            inns_by_name[nn].add(inn)
    agg = defaultdict(lambda: {"inn": None, "names": Counter(), "norms": Counter()})
    resolved_by_name, keys = 0, []
    for raw, inn, nn in norm:
        if inn:
            key = f"inn:{inn}"
        elif nn and len(inns_by_name.get(nn, ())) == 1:
            key = f"inn:{next(iter(inns_by_name[nn]))}"
            resolved_by_name += 1
        elif nn:
            key = f"name:{nn}"
        else:
            keys.append(None)
            continue
        keys.append(key)
        a = agg[key]
        a["inn"] = key[4:] if key.startswith("inn:") else None
        if raw:
            a["names"][str(raw).strip()] += 1
        if nn:
            a["norms"][nn] += 1
    rows = []
    for key, a in agg.items():
        display = a["names"].most_common(1)[0][0] if a["names"] else None
        rows.append({
            "company_key": key, "inn": a["inn"],
            "name_norm": a["norms"].most_common(1)[0][0] if a["norms"] else None,
            "display_name": display,
            "is_individual": any(is_individual(n, a["inn"]) for n in a["names"]) or is_individual(None, a["inn"]),
            "aliases": sorted(a["names"]),
        })
    ambiguous = sum(len(v) > 1 for v in inns_by_name.values())
    return pd.DataFrame(rows), resolved_by_name, ambiguous, keys  # keys[i] = company_key of recs[i]


def main(recs=None):
    """Writes companies.parquet and returns the company_key of every record (aligned with recs)."""
    recs = load_sources() if recs is None else recs
    df, by_name, ambiguous, keys = build(recs)
    out = PROC / "companies.parquet"
    df.to_parquet(out, index=False)
    print(f"{len(recs)} name/INN records -> {len(df)} companies -> {out}")
    print(f"  keyed by INN: {int(df.company_key.str.startswith('inn:').sum())}, by name: "
          f"{int(df.company_key.str.startswith('name:').sum())}, individuals: {int(df.is_individual.sum())}")
    print(f"  records without INN resolved to an INN via unique name: {by_name}; "
          f"names shared by 2+ INNs (left as separate companies): {ambiguous}")
    return keys


if __name__ == "__main__":
    if len(sys.argv) > 1:
        PROC = Path(sys.argv[1])
    main()
