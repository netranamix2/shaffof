"""Fact validator: every number, date and lot id in a paragraph must appear in that section's facts."""
from __future__ import annotations

import re

DATE = re.compile(r"\b\d{2}\.\d{2}\.\d{4}\b|\b\d{4}-\d{2}-\d{2}\b")
NUM = re.compile(r"\d+(?:[  ]\d{3})*(?:[.,]\d+)?")


def _norm(tok: str) -> str:
    t = tok.replace(" ", "").replace(" ", "").replace(",", ".")
    if "." in t:
        t = t.rstrip("0").rstrip(".")
    return t.lstrip("0") or "0"


def tokens(text: str) -> set[str]:
    """Dates (as whole tokens) + numbers, normalized ('0,40' == '0.4', '412 000 000' == '412000000')."""
    out = set(DATE.findall(text))
    rest = DATE.sub(" ", text)
    out |= {_norm(m) for m in NUM.findall(rest)}
    return out


def unknown(text: str, allowed: set[str]) -> set[str]:
    return tokens(text) - allowed


def allowed_from(facts: list[str], extra: list[str] | None = None) -> set[str]:
    a = set()
    for f in list(facts) + list(extra or []):
        a |= tokens(f)
    return a
