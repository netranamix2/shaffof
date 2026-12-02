"""Rough category_group from free text -> data/processed/category_groups.parquet (lot_id, category_group)

A quick keyword rule so features have category norms before GetTrade details are downloaded.
lots.parquet (ingest.details) applies the same rule to the real GetTrade category and wins over this file.

Text is folded first (lowercase, Cyrillic -> Latin, apostrophes dropped, x->h, q->k), so one stem covers
Uzbek Latin, Uzbek Cyrillic and Russian spellings ("таъмирлаш" / "ta'mirlash" -> "tamirlash").
Rules are checked in order; the first group with a matching stem wins (so "loyiha-smeta for repair" is
design, "construction materials" are materials, not construction). No match -> "other".

Usage (from repo root): python -X utf8 -m ingest.categories [processed_dir=data/processed]
"""
import re
import sys
from pathlib import Path

import pandas as pd

from ingest.companies import _CYR

REPO = Path(__file__).resolve().parents[1]

# (group, stems) in priority order. Stems are regexes on the folded text; \b marks a word start.
RULES = [
    ("design_survey", [r"loyih", r"proekt", r"smet", r"ekspertiz", r"topograf", r"izyskan", r"kadastr",
                       r"\bshaharsozlik", r"\bgenplan", r"\bbosh reja"]),
    ("building_materials", [r"kurilish mol", r"stroymaterial", r"stroitelnyh material", r"\bsement", r"\btsement",
                            r"\bgisht", r"\bkirpich", r"armatur", r"\bbeton", r"\bkraska", r"\bboyok", r"\btrub",
                            r"\bkuvur", r"polietilen", r"\bprofil", r"\bshifer", r"\bplitk", r"\bdoska", r"\byogoch",
                            r"\bdrevesin", r"\bkum\b", r"\bshag[ae]l", r"\bmetall", r"\brastvor", r"\beshik", r"\bderaza", r"\bdver", r"\bokn[oa]", r"kurulish mol", r"\balyumin"]),
    ("roads", [r"\by[ou]l(lar|ni|i|ga|da|lari|larni|larida|dan)?\b", r"\bavtomobil y[ou]l", r"\bdorog", r"asfalt",
               r"\bk[ou]cha(si|sini|lar|larni|larini|larining|da|ga)?\b", r"\btrotuar", r"\byolak", r"\bkoprik",
               r"\bmost\b", r"\bulits", r"\bsvetofor", r"\byol belgi", r"\bdorozhn"]),
    ("construction", [r"kurilish", r"kurish ish", r"\bkurish\b", r"stroitel", r"rekonstruk", r"\bkushimcha bino",
                      r"montaj ish", r"montazh", r"bunyod"]),
    ("repair", [r"tamirla", r"tamir\b", r"remont", r"\bkapitaln", r"\bkap\.? ?remont", r"\bjoriy tamir",
                r"\bmukammal"]),
    ("fuel", [r"yokilgi", r"\bbenzin", r"\bdizel", r"toplivo", r"\bgsm\b", r"\bpropan", r"\bmetan\b", r"\bk[ou]mir",
              r"\bugol", r"\bdrova", r"\bmazut", r"\bneft mahsul", r"\bai ?(80|92|95)\b", r"\bsuyultirilgan gaz"]),
    ("food", [r"ozik", r"\bovkat", r"pitani", r"\btaom", r"\bsut\b", r"\bsut mahsul", r"molochn", r"\bgosht",
              r"\bmyas", r"\bnon\b", r"\bhleb", r"\bmeva", r"sabzavot", r"ovosh", r"frukt", r"produkt", r"\bun\b",
              r"\bmuk[ai]\b", r"\bshakar", r"\bsahar", r"\bguruch", r"\bris\b", r"\byog\b", r"\bmaslo", r"\bchoy",
              r"\btuhum", r"\byaits", r"\bkonserv", r"zahira mahsulot", r"\bpiyoz", r"\bkartosh", r"\bkartoshk", r"\bkonditer", r"\bpishlok", r"\bkatik", r"\bsmetan", r"\bkefir"]),
    ("medical", [r"tibbi", r"medits", r"\bdori", r"lekarst", r"preparat", r"rentgen", r"laborator", r"shprits",
                 r"\bapteka", r"stomatolog", r"\breagent", r"\bvaktsin", r"\bdiagnost", r"\bshifo", r"\bkasalhon",
                 r"\bbolnits", r"\bpoliklinik", r"\bhirurg", r"\bperevyaz", r"\bbint", r"\bperchatk", r"\btest ?sist", r"\bmikroskop", r"\bmrt\b", r"\bafere"]),
    ("it_electronics", [r"kompyuter", r"komputer", r"noutbuk", r"\bprinter", r"\bserver", r"dasturi", r"programm",
                        r"\bsoftware", r"litsenzi", r"video ?kuzat", r"videonabl", r"\bkamera", r"\binternet",
                        r"orgtehn", r"kartridj", r"\bmonitor", r"\bplanshet", r"\bit\b", r"axborot tizim",
                        r"ahborot tizim", r"\bsayt", r"\bplatform", r"\bkommutator", r"\bmarshrutizator",
                        r"elektron hukumat", r"\btelefon", r"\baloka", r"\bsvyaz", r"\bproektor", r"\bkoder", r"\btarmok", r"\bdublikator|\bduplikator"]),
    ("furniture", [r"mebel", r"\bshkaf", r"\bstol", r"\bstul", r"\bkresl", r"\bparta", r"\bdivan", r"\bjavon",
                   r"\bkrovat", r"\bkarovat", r"\bstelaj", r"\bstellazh", r"\bkovrolin", r"\bmatrats", r"\bk[ou]rpa\b", r"\byostik"]),
    ("vehicles_parts", [r"avtomobil", r"avtomashin", r"\bavtobus", r"\btraktor", r"\bekskavator", r"\bbuldozer",
                        r"\btyagach", r"\bpritsep", r"ehtiyot k", r"zapchast", r"zapasn", r"\bshina", r"\bakkumulyator",
                        r"\bdamas", r"\blabo\b", r"\bkobalt", r"\bnehsia|\bnexia", r"\bisuzu", r"\bkamaz", r"\bgazel",
                        r"\bspetsteh", r"mahsus teh", r"\bavtoteh", r"\bpogruzchik", r"\bdisk\b"]),
    ("transport_services", [r"tashish", r"perevoz", r"\byuk\b", r"\byuklarni", r"gruzo", r"transport hizmat",
                            r"\bdostavk", r"\blogist", r"\btransport us", r"\bekspedi", r"\bavia ?bilet", r"\bbilet", r"avtotransport", r"\blegkov"]),
    ("rental", [r"ijara", r"\barend", r"\bprokat"]),
    ("security_cleaning", [r"\bk[ou]rikla", r"\bohran", r"tozala", r"\bubork", r"\bklining", r"\bdezin", r"\bdezinsek",
                           r"\bderatiz", r"\bchikindi", r"\bmusor", r"\botho", r"\bsanitar", r"\bkir yuv", r"\bstirk"]),
    ("utilities_energy", [r"elektr", r"\bgaz\b", r"\bgaz ta", r"issiklik", r"isitish", r"otoplen", r"teplo",
                          r"kot[ey]?o?l\b", r"kotyol", r"kozon", r"\bkonditsion", r"ventilyats", r"\bnasos", r"\bkabel", r"transformator",
                          r"\bk[ou]yosh panel", r"solnech", r"\bsolar", r"\bsuv ta", r"vodosnab", r"kanaliz",
                          r"\bsuv\b", r"\bvoda\b", r"\byoritish", r"\byoritgich", r"osvesh", r"\blampa", r"\bchiller",
                          r"\bgenerator", r"\benergiya", r"\bschetchik", r"\bhisoblagich", r"prozhektor", r"projektor", r"svetodiod", r"\bk[ou]yosh"]),
    ("equipment", [r"uskuna", r"jihoz", r"oborudov", r"\bstanok", r"\bapparat", r"\bdvigatel", r"\bagregat",
                   r"\bkompressor", r"\bmanometr", r"\bpribor", r"\basbob", r"\binstrument", r"\bmehanizm", r"\bmashina",
                   r"\bkontroller", r"\bdatchik", r"\bklapan", r"\bzadvizh", r"\bpodshipnik", r"\bmoslama", r"\bkurilma", r"\btehnika"]),
    ("office_print", [r"kanstovar", r"kantsel", r"\bkogoz", r"\bbumag", r"poligraf", r"\bbosma", r"chop etish",
                      r"\bpechat", r"\bblank", r"\bjurnal", r"\bkitob", r"\bknig", r"\bdaftar", r"\bruchk", r"\bkalam"]),
    ("clothing_textile", [r"\bkiyim", r"\bforma\b", r"odejd", r"\bodezhd", r"tekstil", r"poyabzal", r"\bobuv",
                          r"gazlama", r"\btkan", r"\bspetsodezh", r"\bhalat", r"\bkurtka", r"\bmato\b", r"\bchoyshab",
                          r"\bpostel"]),
    ("household_chemicals", [r"h[ou]jalik", r"hozjalik", r"hozyaystv", r"gigien", r"\bmoyuvchi", r"\bmylo", r"\bsovun", r"kimyo",
                             r"\bhimi", r"\budobren", r"\bpestitsid", r"\bposuda", r"\bidish", r"insekt", r"\bsoda\b", r"\bkaustik"]),
    ("agriculture_greening", [r"\bk[ou]chat", r"\bsazhen", r"\burug", r"\bsemen", r"\bugit", r"\bdehkon", r"irrigats",
                              r"\bsugorish", r"\bpolivn", r"\bozelen", r"\bkukalamzor", r"\bobodonlashtir",
                              r"\bblagoustr", r"\bgul\b", r"\bgullar", r"\bdarah", r"\bbog\b", r"\bpark\b", r"\bem\b",
                              r"\bkorm", r"\bveterinar"]),
    ("services_consulting", [r"\baudit", r"konsalt", r"konsult", r"\bbaholash", r"\botsenk", r"\bukitish", r"\boqitish",
                             r"\bobuchen", r"\bmalaka", r"\btrening", r"\bseminar", r"\bmarketing", r"\breklam",
                             r"\bsugurta", r"\bstrahov", r"\byuridik", r"\bnotarial", r"\btarjima", r"\bperevod",
                             r"\bsertifik", r"\bmetrolog", r"\bkalibr", r"\bpoverk", r"\btadbir", r"\bbayram",
                             r"\bkontsert", r"autsors", r"aussors", r"\bbrendl", r"\bmoliyaviy tekshir", r"\byolka", r"\bsovga", r"\bpodar", r"\bmehmonhona", r"\bgostinits", r"\bhizmat k[ou]rsat", r"\busluga"]),
]
_COMPILED = [(g, re.compile("|".join(stems))) for g, stems in RULES]
GROUPS = [g for g, _ in RULES] + ["other"]


def fold(text) -> str:
    if text is None or (isinstance(text, float) and pd.isna(text)):
        return ""
    s = "".join(_CYR.get(ch, ch) for ch in str(text).lower())
    s = re.sub(r"[\"'`‘’ʻʼ‛″“”„«»]", "", s)
    s = re.sub(r"[^0-9a-z]+", " ", s)
    return " " + s.replace("x", "h").replace("q", "k").strip() + " "


def group_of(text) -> str:
    s = fold(text)
    for g, rx in _COMPILED:
        if rx.search(s):
            return g
    return "other"


def main():
    proc = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO / "data" / "processed"
    d = pd.read_parquet(proc / "deals.parquet", columns=["lot_id", "raw_category", "deal_date"])
    d = d.sort_values("deal_date", ascending=False).drop_duplicates("lot_id")
    out = pd.DataFrame({"lot_id": d.lot_id.values, "category_group": [group_of(x) for x in d.raw_category]})
    out.to_parquet(proc / "category_groups.parquet", index=False)
    vc = out.category_group.value_counts()
    print(f"{len(out)} lots -> {proc / 'category_groups.parquet'}; 'other': {vc.get('other', 0) / len(out):.1%}")
    print(vc.to_string())


if __name__ == "__main__":
    main()
