"""Numbers for the slides, generated from validation/metrics.json only (nothing typed by hand).

before = metrics.json as committed at --before (the first gen_b run, commit 1b9e3be);
after  = the current validation/metrics.json.
Prints markdown and, with --report, replaces section 4 of docs/STATUS_REPORT_backend.md.

Usage: python -m validation.slide_numbers [--before 1b9e3be] [--report]
"""
from __future__ import annotations

import argparse
import json
import subprocess

import config

REPORT = config.REPO / "docs" / "STATUS_REPORT_backend.md"
PATTERN_RU = {"cover_bids": "Прикрывающие ставки", "partial": "Частичное участие", "rotation": "Мягкая ротация",
              "single_customer": "Один заказчик"}


def f(x, d=3) -> str:
    return "—" if x is None else f"{x:.{d}f}".replace(".", ",")


def p(x, d: int = 0) -> str:
    return f"{x * 100:.{d}f}".replace(".", ",") + "%"


def n(x: int) -> str:
    """165139 -> '165 139'"""
    return f"{x:,}".replace(",", " ")


def load(before: str) -> tuple[dict, dict]:
    raw = subprocess.run(["git", "show", f"{before}:validation/metrics.json"], cwd=config.REPO,
                         capture_output=True, text=True, check=True).stdout
    return json.loads(raw), json.loads(config.METRICS.read_text())


def section4(b: dict, a: dict, before: str) -> str:
    sb, sa = b["synthetic_in_real"], a["synthetic_in_real"]
    assert sa["generator"] == "gen_b" and sb["generator"] == "gen_b"
    ob, oa, lb, la = sb["ours"], sa["ours"], sb["ours_levels"], sa["ours_levels"]
    out = [
        "## 4. Финальная проверка на gen_b (честная цифра)",
        "",
        f"Таблицы собраны скриптом `python -m validation.slide_numbers --report` из `validation/metrics.json`: "
        f"«до» — версия файла в коммите `{before}` (первый прогон gen_b, {b['generated_at'][:16]}), "
        f"«после» — текущая ({a['generated_at'][:16]}): ночные ставки, equal_scores, ротация с пропусками, "
        f"исправленная привязка лотов к группам, пороги high 55 / medium 35. gen_b после изменений запускался один раз; "
        f"пороги и веса подбирались только на gen_a и Mendeley.",
        "",
        f"| gen_b: {n(sa['n_lots'])} лота, {sa['n_injected']} подмешанных ({p(sa['n_injected'] / sa['n_lots'])}) | До | После |",
        "| --- | --- | --- |",
        f"| recall при FPR ≤ 5% | {f(ob['recall_at_fpr5'])} | {f(oa['recall_at_fpr5'])} |",
        f"| PR-AUC | {f(ob['pr_auc'])} | {f(oa['pr_auc'])} |",
        f"| Точность топ-100 | {f(ob['precision_at_top100'], 2)} | {f(oa['precision_at_top100'], 2)} |",
        f"| Точность high | {f(lb['precision_high'])} | {f(la['precision_high'])} |",
        f"| Полнота high | {f(lb['recall_high'])} | **{f(la['recall_high'])}** |",
        f"| Полнота medium+ | {f(lb['recall_medium_plus'])} | {f(la['recall_medium_plus'])} |",
        "",
        "| Сценарий gen_b (лотов) | Полнота high: до → после | Полнота medium+: до → после |",
        "| --- | --- | --- |",
    ]
    for k, v in sa["by_pattern"].items():
        w = sb["by_pattern"].get(k, {})
        out.append(f"| {PATTERN_RU.get(k, k)} ({v['lots']}) | {f(w.get('share_high'))} → {f(v['share_high'])} | "
                   f"{f(w.get('share_medium_plus'))} → {f(v['share_medium_plus'])} |")
    nr, sr = sa["baselines"]["near_start_rule"], sa["baselines"]["single_bidder_rule"]
    out += [
        "",
        "| Сравнение на gen_b (после) | Tracer | «≥ 98% стартовой» | «1 участник» |",
        "| --- | --- | --- | --- |",
        f"| recall при FPR ≤ 5% | {f(oa['recall_at_fpr5'])} | {f(nr['recall_at_fpr5'])} | {f(sr['recall_at_fpr5'])} |",
        f"| PR-AUC | {f(oa['pr_auc'])} | {f(nr['pr_auc'])} | {f(sr['pr_auc'])} |",
        f"| Точность топ-100 | {f(oa['precision_at_top100'], 2)} | {f(nr['precision_at_top100'], 2)} | "
        f"{f(sr['precision_at_top100'], 2)} |",
        f"| Точность / полнота правила | high: {f(la['precision_high'])} / {f(la['recall_high'])} | "
        f"{f(nr['rule_precision'])} / {f(nr['rule_recall'])} | {f(sr['rule_precision'])} / {f(sr['rule_recall'])} |",
        f"| Доля помеченных лотов: gen_b / реальные | — | {p(nr['share_lots_flagged'])} / "
        f"{p(nr['share_real_lots_flagged'])} | {p(sr['share_lots_flagged'])} / {p(sr['share_real_lots_flagged'])} |",
        "",
        f"Почему у правил recall@FPR5 = 0: «≥ 98%» срабатывает на {p(nr['share_lots_flagged'])} лотов "
        f"(FPR {f(nr['rule_fpr'], 2)}), поэтому уложиться в 5% ложных тревог не может; «1 участник» не ловит ни одного "
        f"картеля: у картеля всегда 2+ заявки.",
        "",
        mendeley(a),
        "",
        real(a),
        "",
    ]
    return "\n".join(out)


def mendeley(a: dict) -> str:
    l, c = a["labeled"], a["labeled"]["coalition_model"]
    it, cit = l["out_of_domain_italy"], c["out_of_domain_italy"]
    return "\n".join([
        f"**Mendeley** (отложенная часть Швейцария + Япония, {l['test_size']} строк; Италия в обучении не участвовала):",
        "",
        "| Модель | ROC-AUC | Точность | Полнота | Италия: ROC-AUC / точность / полнота |",
        "| --- | --- | --- | --- | --- |",
        f"| По одному тендеру | {f(l['roc_auc'])} | {f(l['precision'])} | {f(l['recall'])} | "
        f"{f(it['roc_auc'])} / {f(it['precision'])} / {f(it['recall'])} |",
        f"| По тройкам фирм | {f(c['roc_auc'])} | {f(c['precision'])} | {f(c['recall'])} | "
        f"{f(cit['roc_auc'])} / {f(cit['precision'])} / {f(cit['recall'])} |",
    ])


def real(a: dict) -> str:
    r = a["real_data"]
    return "\n".join([
        "**Реальные данные (etender):**",
        "",
        "| Сделок всего / за 12 мес. | Протоколов | Доля нераспознанных | Алертов high / medium | "
        "Доля ≥ 98% стартовой | Доля с 1–2 участниками |",
        "| --- | --- | --- | --- | --- | --- |",
        f"| {n(r['deals'])} / {n(r['deals_last_12m'])} | {n(r['protocols_parsed'])} | {p(r['parse_fail_rate'], 1)} | "
        f"{r['alerts']['high']} / {r['alerts']['medium']} | {p(r['share_near_start'], 1)} | {p(r['share_1_2_bidders'], 1)} |",
    ])


def slide_lines(b: dict, a: dict) -> list[str]:
    sa, sb = a["synthetic_in_real"], b["synthetic_in_real"]
    o, lv, lvb = sa["ours"], sa["ours_levels"], sb["ours_levels"]
    nr, sr = sa["baselines"]["near_start_rule"], sa["baselines"]["single_bidder_rule"]
    c, r = a["labeled"]["coalition_model"], a["real_data"]
    share = sa["n_injected"] / sa["n_lots"]
    return [
        f"На независимой проверке ({sa['n_injected']} подмешанных картельных лотов среди {n(sa['n_lots'])} реальных) "
        f"Tracer находит {p(o['recall_at_fpr5'])} картелей при ≤ 5% ложных тревог; простые правила «≥ 98% стартовой» "
        f"и «1 участник» — {p(nr['recall_at_fpr5'])} и {p(sr['recall_at_fpr5'])}.",
        f"Из 100 самых подозрительных лотов {round(o['precision_at_top100'] * 100)} — картели, хотя их всего "
        f"{p(share)} выборки.",
        f"Высокий риск ловит {p(lv['recall_high'])} картелей (было {p(lvb['recall_high'])}) при точности "
        f"{p(lv['precision_high'])}; вместе со средним — {p(lv['recall_medium_plus'])}.",
        f"Модель обучена на раскрытых картелях Швейцарии и Японии: ROC-AUC {f(c['roc_auc'])} на отложенной выборке "
        f"и {f(c['out_of_domain_italy']['roc_auc'])} на итальянских картелях, которых она не видела.",
        f"На реальных торгах за год оценено лотов: {n(sum(r['alerts'].values()))} (без лотов ИП); высокий риск у "
        f"{r['alerts']['high']} ({p(r['alerts']['high'] / sum(r['alerts'].values()), 1)}) — это повод для проверки, "
        f"а не обвинение.",
    ]


README = config.REPO / "README.md"
MARK_START, MARK_END = "<!-- metrics:start -->", "<!-- metrics:end -->"


def readme_block(a: dict) -> str:
    """Final metrics for README.md: gen_b vs simple rules, Mendeley, real data."""
    sa = a["synthetic_in_real"]
    o, lv = sa["ours"], sa["ours_levels"]
    nr, sr = sa["baselines"]["near_start_rule"], sa["baselines"]["single_bidder_rule"]
    rows = [
        f"_Сгенерировано `python -m validation.slide_numbers --readme` из `validation/metrics.json` "
        f"({a['generated_at'][:16]}). Руками не правится._",
        "",
        f"**Независимая проверка (gen_b):** {sa['n_injected']} синтетических картельных лотов, подмешанных в "
        f"{n(sa['n_lots'])} реальных; генератор писал не автор модели, пороги подбирались только на нашем gen_a.",
        "",
        "| | Tracer | «≥ 98% стартовой» | «1 участник» |",
        "| --- | --- | --- | --- |",
        f"| Полнота при ≤ 5% ложных тревог | **{p(o['recall_at_fpr5'])}** | {p(nr['recall_at_fpr5'])} | "
        f"{p(sr['recall_at_fpr5'])} |",
        f"| PR-AUC | **{f(o['pr_auc'])}** | {f(nr['pr_auc'])} | {f(sr['pr_auc'])} |",
        f"| Картелей среди 100 самых подозрительных | **{round(o['precision_at_top100'] * 100)}** | "
        f"{round(nr['precision_at_top100'] * 100)} | {round(sr['precision_at_top100'] * 100)} |",
        f"| Уровень «высокий»: точность / полнота | {p(lv['precision_high'])} / {p(lv['recall_high'])} | "
        f"{p(nr['rule_precision'])} / {p(nr['rule_recall'])} | {p(sr['rule_precision'])} / {p(sr['rule_recall'])} |",
        f"| Полнота «высокий» + «средний» | {p(lv['recall_medium_plus'])} | — | — |",
        "",
        "| Сценарий картеля (gen_b) | Лотов | Доля «высокий» | Доля «высокий» + «средний» |",
        "| --- | --- | --- | --- |",
    ]
    for k, v in sa["by_pattern"].items():
        rows.append(f"| {PATTERN_RU.get(k, k)} | {v['lots']} | {p(v['share_high'])} | {p(v['share_medium_plus'])} |")
    r = a["real_data"]
    scored = sum(r["alerts"].values())
    rows += ["", mendeley(a), "", real(a), "",
             f"Оценено лотов за 12 месяцев: {n(scored)} (по одному на лот, без лотов, выигранных ИП); высокий риск — "
             f"у {r['alerts']['high']} ({p(r['alerts']['high'] / scored, 1)}), средний — у {r['alerts']['medium']}."]
    return "\n".join(rows)


def write_readme(a: dict) -> None:
    s = README.read_text()
    i, j = s.index(MARK_START) + len(MARK_START), s.index(MARK_END)
    README.write_text(s[:i] + "\n" + readme_block(a) + "\n" + s[j:])


def write_report(text: str) -> None:
    s = REPORT.read_text()
    start, end = s.index("## 4. Финальная проверка"), s.index("## 5. ")
    REPORT.write_text(s[:start] + text + s[end:])


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--before", default="1b9e3be")
    ap.add_argument("--report", action="store_true")
    ap.add_argument("--readme", action="store_true", help="refresh the metrics block of README.md")
    args = ap.parse_args()
    if args.readme:
        write_readme(json.loads(config.METRICS.read_text()))
        raise SystemExit(0)
    b, a = load(args.before)
    sec = section4(b, a, args.before)
    if args.report:
        write_report(sec)
    print(sec)
    print("**Строки для слайдов:**\n")
    for i, line in enumerate(slide_lines(b, a), 1):
        print(f"{i}. {line}")
