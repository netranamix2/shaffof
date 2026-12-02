"""Generate the DEMO bid documents for the document-check screen (layer D). Deterministic: re-running
produces the same files.

All companies ("Kompaniya 1..9"), people, INNs and the lot (DEMO-2026-0001) are fictional; every page says DEMO.
Metadata is written into the files themselves:
  .docx  docProps/core.xml (author, lastModifiedBy, created, modified, revision) + docProps/app.xml (Application)
  .pdf   /Author /Creator /Producer /CreationDate /ModDate (set with pypdf after reportlab draws the page)
PDF text needs a Cyrillic TTF: DejaVuSans if installed, else Windows Arial.

Usage (from repo root): python -X utf8 data/demo_docs/make_demo_docs.py
"""
import datetime as dt
import io
import re
import textwrap
import zipfile
from pathlib import Path

from docx import Document
from docx.shared import Pt
from pypdf import PdfReader, PdfWriter
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

HERE = Path(__file__).resolve().parent
TZ = dt.timezone(dt.timedelta(hours=5))
LOT = "DEMO-2026-0001"
LOT_NAME_RU = "Текущий ремонт здания общеобразовательной школы № 0 (DEMO)"
LOT_NAME_UZ = "0-sonli umumta'lim maktabi binosini joriy ta'mirlash (DEMO)"
CUSTOMER = "DEMO-заказчик: отдел народного образования района (вымышленный)"
BANNER = "DEMO — демонстрационный документ / namunaviy hujjat. Все данные вымышлены."
FIXED_ZIP_TIME = (2026, 11, 1, 0, 0, 0)


def t(day, hh, mm):
    return dt.datetime(2026, 11, day, hh, mm, tzinfo=TZ)


def money(x):
    return f"{x:,.0f}".replace(",", " ")


# ---------- texts ----------
def collusion_text(n, price):
    # Same structure in all four; "соответсвии" (missing "т") is the shared deliberate typo in files 1-3.
    typo = "соответсвии" if n in (1, 2, 3) else "соответствии"
    return [
        BANNER,
        f"Кому: {CUSTOMER}",
        "ТЕНДЕРНОЕ ПРЕДЛОЖЕНИЕ",
        f"Лот № {LOT} «{LOT_NAME_RU}»",
        f"Мы, ООО «Kompaniya {n}» (ИНН DEMO-00000000{n}), изучив тендерную документацию, предлагаем выполнить "
        f"работы в {typo} с техническим заданием по цене {money(price)} сум без НДС "
        f"({money(price * 1.12)} сум с НДС).",
        "Срок выполнения работ: 45 календарных дней с даты подписания договора.",
        "Гарантийный срок: 24 месяца. Предложение действительно в течение 90 дней.",
        "Приложения: 1) локальная смета; 2) график выполнения работ; 3) копия лицензии.",
        f"Директор ООО «Kompaniya {n}» ____________ (DEMO)",
    ]


HONEST = {
    5: ["DEMO — namunaviy hujjat. Barcha ma'lumotlar o'ylab topilgan.",
        "Buyurtmachi: tuman xalq ta'limi bo'limi (DEMO)",
        f"Lot: {LOT} — {LOT_NAME_UZ}",
        "Hurmatli buyurtmachi! \"Kompaniya 5\" MCHJ (STIR DEMO-000000005) ushbu tanlovda ishtirok etish "
        f"istagini bildiradi. Ishlarni {money(941_500_000)} so'mga (QQS siz) bajarishni taklif qilamiz.",
        "Ishlar 40 kun ichida bajariladi. Kafolat muddati 36 oy. Brigadamizda 14 nafar malakali ishchi bor.",
        "Ilova: smeta, ish jadvali, litsenziya nusxasi.",
        "Rahbar: ____________ (DEMO)"],
    6: [BANNER,
        f"Исх. № 118/DEMO. В тендерную комиссию по лоту {LOT}.",
        "Коммерческое предложение",
        "Общество с ограниченной ответственностью «Kompaniya 6» сообщает о готовности выполнить "
        f"текущий ремонт объекта. Стоимость работ составляет {money(987_200_000)} сум без учёта НДС; "
        "в цену включены материалы, вывоз строительного мусора и пусконаладка систем отопления.",
        "Начало работ — в течение 5 дней после авансирования, окончание — не позднее 50 дней.",
        "Сведения об опыте: 9 аналогичных объектов за 2024–2026 гг. (перечень прилагается).",
        "С уважением, генеральный директор ____________ (DEMO)"],
    7: [BANNER,
        f"Kompaniya 7 XK. Lot {LOT}.",
        f"Narx: {money(912_000_000)} so'm (QQS siz). Muddat: 60 kun. Kafolat: 12 oy.",
        "Imzo ____________ (DEMO)"],
}


def borderline_text(n, price, days, warranty):
    # The customer's public form "Форма № 2" (identical boilerplate is expected and legitimate).
    return [
        BANNER,
        "Форма № 2 (типовая форма заказчика, опубликована вместе с тендерной документацией)",
        f"ТЕНДЕРНОЕ ПРЕДЛОЖЕНИЕ по лоту № {LOT}",
        f"Наименование лота: {LOT_NAME_RU}",
        "Изучив тендерную документацию, включая все изменения и разъяснения к ней, мы, нижеподписавшиеся, "
        "предлагаем выполнить работы в соответствии с условиями тендерной документации на следующих условиях:",
        f"Участник: Kompaniya {n} (ИНН DEMO-00000000{n})",
        f"Цена предложения без НДС: {money(price)} сум",
        f"Срок выполнения: {days} календарных дней",
        f"Гарантийный срок: {warranty} месяцев",
        "Мы подтверждаем, что не находимся в процессе банкротства и не включены в реестр недобросовестных "
        "исполнителей.",
        "Подпись уполномоченного лица ____________ (DEMO)",
    ]


# ---------- writers ----------
def write_docx(path, paras, meta):
    doc = Document()
    doc.styles["Normal"].font.name = meta.get("font", "Times New Roman")
    doc.styles["Normal"].font.size = Pt(meta.get("size", 12))
    for p in paras:
        doc.add_paragraph(p)
    cp = doc.core_properties
    cp.author, cp.last_modified_by = meta["author"], meta["last_modified_by"]
    cp.created, cp.modified = meta["created"].astimezone(dt.timezone.utc).replace(tzinfo=None), \
        meta["modified"].astimezone(dt.timezone.utc).replace(tzinfo=None)
    cp.revision, cp.title, cp.comments = meta.get("revision", 1), f"Tender offer {LOT} (DEMO)", "DEMO document"
    buf = io.BytesIO()
    doc.save(buf)
    # rewrite app.xml (Application) and fix zip timestamps so the output is deterministic
    zin = zipfile.ZipFile(io.BytesIO(buf.getvalue()))
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename == "docProps/app.xml":
                s = data.decode("utf-8")
                s = re.sub(r"<Application>.*?</Application>", f"<Application>{meta['app']}</Application>", s)
                s = re.sub(r"<AppVersion>.*?</AppVersion>", f"<AppVersion>{meta['app_version']}</AppVersion>", s)
                data = s.encode("utf-8")
            zi = zipfile.ZipInfo(item.filename, FIXED_ZIP_TIME)
            zi.compress_type = zipfile.ZIP_DEFLATED
            zout.writestr(zi, data)
    path.write_bytes(out.getvalue())


def _font():
    for name, f in (("DejaVuSans", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
                    ("Arial", "C:/Windows/Fonts/arial.ttf")):
        if Path(f).exists():
            pdfmetrics.registerFont(TTFont(name, f))
            return name
    raise SystemExit("no Cyrillic TTF font found (DejaVuSans or Arial)")


def _pdfdate(d):
    return d.strftime("D:%Y%m%d%H%M%S+05'00'")


def write_pdf(path, paras, meta, font):
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4, invariant=1)
    w, h = A4
    y = h - 60
    size = meta.get("size", 11)
    c.setFont(font, size)
    for p in paras:
        for line in textwrap.wrap(p, meta.get("wrap", 92)) or [""]:
            c.drawString(50, y, line)
            y -= size * 1.5
        y -= size * 0.6
    c.save()
    wr = PdfWriter(clone_from=PdfReader(io.BytesIO(buf.getvalue())))
    wr.add_metadata({"/Author": meta["author"], "/Creator": meta["app"], "/Producer": meta["producer"],
                     "/CreationDate": _pdfdate(meta["created"]), "/ModDate": _pdfdate(meta["modified"]),
                     "/Title": f"Tender offer {LOT} (DEMO)"})
    with path.open("wb") as f:
        wr.write(f)


def main():
    font = _font()
    word16 = {"app": "Microsoft Office Word", "app_version": "16.0000"}
    word16_pdf = {"app": "Microsoft® Word 2016", "producer": "Microsoft® Word 2016"}

    # set_collusion: one author/editor, one app, created 2026-11-18 10:02 / 10:07 / 10:16 / 10:28 (5, 9, 12 min apart)
    d = HERE / "set_collusion"
    d.mkdir(exist_ok=True)
    common = {"author": "user", "last_modified_by": "Admin"}
    plan = [(1, 978_400_000, t(18, 10, 2), "docx"), (2, 1_017_500_000, t(18, 10, 7), "pdf"),
            (3, 1_046_900_000, t(18, 10, 16), "docx"), (4, 1_085_000_000, t(18, 10, 28), "pdf")]
    for n, price, created, ext in plan:
        meta = {**common, "created": created, "modified": created + dt.timedelta(minutes=3), "revision": 2}
        p = d / f"Kompaniya_{n}_taklif.{ext}"
        if ext == "docx":
            write_docx(p, collusion_text(n, price), {**meta, **word16})
        else:
            write_pdf(p, collusion_text(n, price), {**meta, **word16_pdf}, font)

    # set_honest: different authors, apps, days, wording
    d = HERE / "set_honest"
    d.mkdir(exist_ok=True)
    write_docx(d / "Kompaniya_5_taklif.docx", HONEST[5],
               {"author": "Dilnoza R. (DEMO)", "last_modified_by": "Dilnoza R. (DEMO)", "created": t(11, 15, 40),
                "modified": t(12, 9, 5), "revision": 6, "app": "LibreOffice/7.6.4.1$Windows_X86_64",
                "app_version": "", "font": "Arial", "size": 11})
    write_pdf(d / "Kompaniya_6_kommercheskoe_predlozhenie.pdf", HONEST[6],
              {"author": "Buhgalteriya (DEMO)", "app": "Microsoft® Word для Microsoft 365",
               "producer": "Microsoft® Word для Microsoft 365", "created": t(14, 9, 12), "modified": t(14, 11, 47),
               "size": 11}, font)
    write_pdf(d / "Kompaniya_7_scan.pdf", HONEST[7],
              {"author": "", "app": "Document Scanner (DEMO)", "producer": "Scan to PDF 3.2",
               "created": t(16, 17, 55), "modified": t(16, 17, 55), "size": 13, "wrap": 70}, font)

    # set_borderline: the customer's public template, different authors/apps/days
    d = HERE / "set_borderline"
    d.mkdir(exist_ok=True)
    write_docx(d / "Kompaniya_8_forma2.docx", borderline_text(8, 958_000_000, 45, 24),
               {"author": "Aziz K. (DEMO)", "last_modified_by": "Aziz K. (DEMO)", "created": t(12, 11, 20),
                "modified": t(13, 16, 2), "revision": 4, "app": "Microsoft Office Word", "app_version": "16.0000"})
    write_docx(d / "Kompaniya_9_forma2.docx", borderline_text(9, 1_002_300_000, 55, 18),
               {"author": "Marina S. (DEMO)", "last_modified_by": "Office (DEMO)", "created": t(15, 10, 41),
                "modified": t(15, 14, 18), "revision": 3, "app": "WPS Office", "app_version": "12.2"})
    write_pdf(d / "Kompaniya_1_forma2.pdf", borderline_text(1, 931_700_000, 50, 36),
              {"author": "Bekzod T. (DEMO)", "app": "Writer", "producer": "LibreOffice 7.5",
               "created": t(17, 18, 3), "modified": t(17, 18, 9)}, font)
    for f in sorted(HERE.glob("set_*/*")):
        print(f.relative_to(HERE), f.stat().st_size)


if __name__ == "__main__":
    main()
