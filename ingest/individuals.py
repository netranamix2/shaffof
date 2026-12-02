"""Detect individual entrepreneurs (YTT). Tracer never displays them (CLAUDE.md, privacy).

Rule (checked on 165k etender deals, 2026-12-02):
- the name starts with YTT / YATT / ЯТТ / ЯККА ТАРТИБДАГИ ТАДБИРКОР / YAKKA TARTIBDAGI TADBIRKOR, or
- the INN is 9 digits starting with 4, 5 or 6 (individual taxpayers; legal entities start with 2 or 3).
"ИП" alone is NOT used: in Uzbekistan it usually means a foreign enterprise (иностранное предприятие).
False positives only hide a company, which is the safe direction for privacy.
"""
import re

_NAME = re.compile(r"^\W*(YTT|YATT|ЯТТ|ЯККА\s+ТАРТИБДАГИ\s+ТАДБИРКОР|YAKKA\s+TARTIBDAGI\s+TADBIRKOR)\b", re.I)


def is_individual(name, inn=None) -> bool:
    if name and _NAME.match(str(name)):
        return True
    inn = str(inn or "").strip()
    return len(inn) == 9 and inn.isdigit() and inn[0] in "456"
