# -*- coding: utf-8 -*-
"""Собирает документы ТЗ для заказчиков в формате DOCX: docs/ТЗ-*.docx.

Запуск:  python scripts\\build_tz_docs.py
После правок текста документ пересобирается. PDF-копии делает Word (см. README).
"""
from __future__ import annotations

import math
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "docs"

CONTENT_WIDTH_CM = 17.0
FONT = "Calibri"
SYMBOL_FONT = "Segoe UI Symbol"

INK = "1F211E"
MUTED = "6E716B"
ACCENT = "1F5E4B"
ACCENT_LIGHT = "EDF4F0"
BOX_BG = "F4F3EF"
ROW_ALT = "F9F8F4"
BORDER = "DAD6CD"
HINT_COLOR = "8B8D87"
WHITE = "FFFFFF"


def _rgb(value: str) -> RGBColor:
    return RGBColor.from_string(value)


def _add_run(paragraph, text, *, size=10.5, bold=False, italic=False, color=INK, font=FONT, spacing=None):
    run = paragraph.add_run(text)
    run.font.name = font
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = _rgb(color)
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.get_or_add_rFonts()
    rfonts.set(qn("w:eastAsia"), font)
    rfonts.set(qn("w:cs"), font)
    if spacing:
        gap = OxmlElement("w:spacing")
        gap.set(qn("w:val"), str(int(spacing)))
        rpr.append(gap)
    return run


def _para(doc, *, before=0, after=4, line=1.18, keep=False, align=None, left_indent=None, first_line_indent=None):
    p = doc.add_paragraph()
    fmt = p.paragraph_format
    fmt.space_before = Pt(before)
    fmt.space_after = Pt(after)
    fmt.line_spacing = line
    fmt.keep_with_next = keep
    fmt.widow_control = True
    if align is not None:
        p.alignment = align
    if left_indent is not None:
        fmt.left_indent = left_indent
    if first_line_indent is not None:
        fmt.first_line_indent = first_line_indent
    return p


def _bottom_border(paragraph, color=ACCENT, sz=12, space=6):
    ppr = paragraph._p.get_or_add_pPr()
    pbdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), str(sz))
    bottom.set(qn("w:space"), str(space))
    bottom.set(qn("w:color"), color)
    pbdr.append(bottom)
    ppr.append(pbdr)


def _shade(cell, fill):
    tcpr = cell._tc.get_or_add_tcPr()
    for old in tcpr.findall(qn("w:shd")):
        tcpr.remove(old)
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tcpr.append(shd)


def _cell_margins(cell, top=60, start=110, bottom=60, end=110):
    tcpr = cell._tc.get_or_add_tcPr()
    mart = OxmlElement("w:tcMar")
    for side, value in (("top", top), ("left", start), ("bottom", bottom), ("right", end)):
        el = OxmlElement(f"w:{side}")
        el.set(qn("w:w"), str(value))
        el.set(qn("w:type"), "dxa")
        mart.append(el)
    tcpr.append(mart)


def _cell_border(cell, edge, sz, color):
    tcpr = cell._tc.get_or_add_tcPr()
    borders = tcpr.find(qn("w:tcBorders"))
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        tcpr.append(borders)
    el = OxmlElement(f"w:{edge}")
    el.set(qn("w:val"), "single")
    el.set(qn("w:sz"), str(sz))
    el.set(qn("w:space"), "0")
    el.set(qn("w:color"), color)
    borders.append(el)


def _table_borders(table, spec):
    tblpr = table._tbl.tblPr
    old = tblpr.find(qn("w:tblBorders"))
    if old is not None:
        tblpr.remove(old)
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        if edge not in spec:
            continue
        item = spec[edge]
        el = OxmlElement(f"w:{edge}")
        if item is None:
            el.set(qn("w:val"), "nil")
        else:
            sz, color = item
            el.set(qn("w:val"), "single")
            el.set(qn("w:sz"), str(sz))
            el.set(qn("w:space"), "0")
            el.set(qn("w:color"), color)
        borders.append(el)
    tblpr.append(borders)


def _col_widths(table, widths):
    table.autofit = False
    tblpr = table._tbl.tblPr
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    tblpr.append(layout)
    grid = table._tbl.tblGrid
    for index, col in enumerate(grid.findall(qn("w:gridCol"))):
        if index < len(widths):
            col.set(qn("w:w"), str(int(widths[index].twips)))
    for row in table.rows:
        for index, cell in enumerate(row.cells):
            if index < len(widths):
                cell.width = widths[index]


def _row_height(row, cm, header=False):
    trpr = row._tr.get_or_add_trPr()
    trpr.append(OxmlElement("w:cantSplit"))
    height = OxmlElement("w:trHeight")
    height.set(qn("w:val"), str(int(Cm(cm).twips)))
    height.set(qn("w:hRule"), "atLeast")
    trpr.append(height)
    if header:
        trpr.append(OxmlElement("w:tblHeader"))


def _cell_para(cell, index=0, *, before=2, after=2, line=1.12):
    paragraph = cell.paragraphs[0] if index == 0 else cell.add_paragraph()
    fmt = paragraph.paragraph_format
    fmt.space_before = Pt(before)
    fmt.space_after = Pt(after)
    fmt.line_spacing = line
    return paragraph


def _gap(doc, pts=4):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = Pt(1)
    run = p.add_run(" ")
    run.font.size = Pt(1)
    if pts:
        p.paragraph_format.space_after = Pt(pts)
    return p


def _checkbox_run(paragraph, checked=False):
    mark = "■" if checked else "□"
    _add_run(paragraph, mark, size=11.5, color=ACCENT, font=SYMBOL_FONT)


def _bullet_line(cell, text, first=False, color=INK, size=10.2):
    paragraph = cell.paragraphs[0] if first else cell.add_paragraph()
    fmt = paragraph.paragraph_format
    fmt.space_before = Pt(0)
    fmt.space_after = Pt(2)
    fmt.line_spacing = 1.18
    fmt.left_indent = Cm(0.42)
    fmt.first_line_indent = Cm(-0.42)
    _add_run(paragraph, "•  ", size=size, bold=True, color=ACCENT)
    _add_run(paragraph, text, size=size, color=color)


def _check_line(cell, text, first=False, size=10.2):
    paragraph = cell.paragraphs[0] if first else cell.add_paragraph()
    fmt = paragraph.paragraph_format
    fmt.space_before = Pt(0)
    fmt.space_after = Pt(3)
    fmt.line_spacing = 1.18
    fmt.left_indent = Cm(0.52)
    fmt.first_line_indent = Cm(-0.52)
    _checkbox_run(paragraph)
    _add_run(paragraph, "  " + text, size=size, color=INK)


def _callout(doc, title, lines=None, *, kind="check", fill=ACCENT_LIGHT, border_color=ACCENT, bullets=None):
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    _table_borders(table, {e: None for e in ("top", "left", "bottom", "right", "insideH", "insideV")})
    _col_widths(table, [Cm(CONTENT_WIDTH_CM)])
    cell = table.cell(0, 0)
    _shade(cell, fill)
    _cell_margins(cell, top=130, start=170, bottom=120, end=170)
    _cell_border(cell, "left", 24, border_color)
    first = True
    if title:
        p = _cell_para(cell, 0, before=0, after=4, line=1.1)
        _add_run(p, title, size=11, bold=True, color=border_color)
        first = False
    items = bullets if bullets is not None else (lines or [])
    if kind == "check":
        for option in items:
            _check_line(cell, option, first=first)
            first = False
    elif kind == "bullets":
        for line in items:
            _bullet_line(cell, line, first=first)
            first = False
    elif kind == "text":
        for line in items:
            paragraph = cell.paragraphs[0] if first else cell.add_paragraph()
            fmt = paragraph.paragraph_format
            fmt.space_before = Pt(0)
            fmt.space_after = Pt(2)
            fmt.line_spacing = 1.3
            _add_run(paragraph, line, size=10.5)
            first = False
    return table


def _qa_table(doc, rows):
    table = doc.add_table(rows=len(rows), cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    _table_borders(table, {
        "top": (4, BORDER), "left": None, "bottom": (4, BORDER), "right": None,
        "insideH": (4, BORDER), "insideV": None,
    })
    _col_widths(table, [Cm(7.2), Cm(9.8)])
    for index, (label, hint) in enumerate(rows):
        row = table.rows[index]
        _row_height(row, 1.05)
        qcell, acell = row.cells
        for cell in (qcell, acell):
            _cell_margins(cell, top=80, start=120, bottom=80, end=120)
        _shade(qcell, ROW_ALT)
        p = _cell_para(qcell, 0, before=1, after=1 if hint else 2, line=1.15)
        _add_run(p, label, size=10.5, bold=True)
        if hint:
            hp = _cell_para(qcell, 1, before=0, after=2, line=1.2)
            _add_run(hp, hint, size=9.2, italic=True, color=HINT_COLOR)
    _gap(doc, 2)


def _screens_table(doc):
    headers = ["№", "Экран", "Что на нём должно быть", "Что нажимается и куда ведёт"]
    widths = [Cm(1.0), Cm(3.2), Cm(6.2), Cm(6.6)]
    rows = 5
    table = doc.add_table(rows=rows, cols=4)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    _table_borders(table, {
        "top": (4, BORDER), "left": (4, BORDER), "bottom": (4, BORDER), "right": (4, BORDER),
        "insideH": (4, BORDER), "insideV": (4, BORDER),
    })
    _col_widths(table, widths)
    header = table.rows[0]
    _row_height(header, 0.85, header=True)
    for index, title in enumerate(headers):
        cell = header.cells[index]
        _shade(cell, ACCENT)
        _cell_margins(cell, top=70, start=80, bottom=70, end=80)
        p = _cell_para(cell, 0, before=0, after=0, line=1.05)
        if index == 0:
            p.alignment = 1
        _add_run(p, title, size=9.8, bold=True, color=WHITE)
    for number in range(1, rows):
        row = table.rows[number]
        _row_height(row, 1.25)
        for index in range(4):
            cell = row.cells[index]
            _cell_margins(cell, top=60, start=80, bottom=60, end=80)
            p = _cell_para(cell, 0, before=0, after=0)
            if index == 0:
                p.alignment = 1
                _add_run(p, str(number), size=10, color=MUTED, bold=True)
    _gap(doc, 2)
    return table


def _check_grid(doc, options, columns=2):
    rows = math.ceil(len(options) / columns)
    table = doc.add_table(rows=rows, cols=columns)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    _table_borders(table, {e: None for e in ("top", "left", "bottom", "right", "insideH", "insideV")})
    _col_widths(table, [Cm(CONTENT_WIDTH_CM / columns)] * columns)
    for index, option in enumerate(options):
        row = table.rows[index // columns]
        if index % columns == 0:
            _row_height(row, 0.72)
        cell = row.cells[index % columns]
        _shade(cell, BOX_BG)
        _cell_margins(cell, top=65, start=100, bottom=65, end=80)
        p = _cell_para(cell, 0, before=0, after=0, line=1.18)
        _checkbox_run(p)
        _add_run(p, "  " + option, size=10.2)
    _gap(doc, 2)


def _title_block(doc, eyebrow, line1, line2, subtitle):
    p = _para(doc, before=0, after=6, line=1.0)
    _add_run(p, eyebrow, size=9, bold=True, color=ACCENT, spacing=26)
    p = _para(doc, before=0, after=0, line=0.96)
    _add_run(p, line1, size=22, bold=True, color=INK)
    p = _para(doc, before=0, after=6, line=0.96)
    _add_run(p, line2, size=22, bold=True, color=ACCENT)
    p = _para(doc, before=0, after=10, line=1.3)
    _add_run(p, subtitle, size=11, color=MUTED)
    _bottom_border(p, ACCENT, sz=12, space=8)
    _gap(doc, 10)


def _section(doc, title):
    p = _para(doc, before=14, after=7, line=1.1, keep=True)
    _add_run(p, title, size=15.5, bold=True, color=ACCENT)
    _bottom_border(p, BORDER, sz=4, space=3)


def _text(doc, text, *, size=11, color=INK, italic=False, before=0, after=6, line=1.35):
    p = _para(doc, before=before, after=after, line=line)
    _add_run(p, text, size=size, color=color, italic=italic)
    return p


def _setup_document():
    doc = Document()
    section = doc.sections[0]
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(1.7)
    section.bottom_margin = Cm(1.6)
    section.left_margin = Cm(2.0)
    section.right_margin = Cm(2.0)
    section.footer_distance = Cm(0.9)
    section.header_distance = Cm(0.8)
    normal = doc.styles["Normal"]
    normal.font.name = FONT
    normal.font.size = Pt(11)
    normal.font.color.rgb = _rgb(INK)
    normal.paragraph_format.space_after = Pt(4)
    normal.paragraph_format.line_spacing = 1.25
    rpr = normal.element.get_or_add_rPr()
    rfonts = rpr.get_or_add_rFonts()
    rfonts.set(qn("w:eastAsia"), FONT)
    rfonts.set(qn("w:cs"), FONT)
    return doc


def _add_footer(doc, label):
    footer = doc.sections[0].footer
    paragraph = footer.paragraphs[0]
    paragraph.alignment = 1
    _add_run(paragraph, f"{label}  ·  стр. ", size=8.5, color=MUTED)
    for field in ("PAGE", "NUMPAGES"):
        if field == "NUMPAGES":
            _add_run(paragraph, " из ", size=8.5, color=MUTED)
        run = paragraph.add_run()
        run.font.size = Pt(8.5)
        run.font.color.rgb = _rgb(MUTED)
        begin = OxmlElement("w:fldChar")
        begin.set(qn("w:fldCharType"), "begin")
        instr = OxmlElement("w:instrText")
        instr.set(qn("xml:space"), "preserve")
        instr.text = f" {field} "
        end = OxmlElement("w:fldChar")
        end.set(qn("w:fldCharType"), "end")
        run._r.append(begin)
        run._r.append(instr)
        run._r.append(end)


# --------------------------------------------------------------------------- #
# Документ 1. Общая анкета простыми словами

def build_main():
    doc = _setup_document()
    _add_footer(doc, "Анкета для заказчика · сайт или программа")
    _title_block(
        doc,
        "АНКЕТА ДЛЯ ЗАКАЗЧИКА · ТЗ",
        "Расскажите, что вам нужно",
        "сайт или программа",
        "Ответьте на вопросы простыми словами. По вашим ответам мы соберём черновик и покажем вам. Заполнение занимает 10–15 минут.",
    )

    _callout(doc, "Как отвечать", kind="bullets", bullets=[
        "Пишите как вам удобно. Технические слова не нужны.",
        "Не знаете ответ — пропустите вопрос. Это нормально.",
        "В таблицах пишите ответ в правой колонке. Серые подсказки — это примеры, их можно не трогать.",
        "Где есть квадратик □ — поставьте в нём крестик или напишите рядом «да».",
        "Заполнили — сохраните файл и пришлите нам обратно. Так же, как получили.",
    ])
    _gap(doc, 4)
    _callout(
        doc,
        "Зачем эта анкета",
        kind="text",
        lines=[
            "Мы хотим сделать именно то, что нужно вам.",
            "Ваши ответы помогут нам понять задачу и не переделывать работу потом.",
        ],
    )
    _gap(doc, 4)
    _callout(doc, "Если встретилось непонятное слово", kind="bullets", bullets=[
        "Сайт — страницы в интернете. Их открывают по ссылке.",
        "Программа (приложение) — то, что открывается на телефоне или компьютере.",
        "Экран — одна страница или одно окно в программе.",
        "Заявка — сообщение от клиента. Обычно там имя и телефон.",
        "Личный кабинет — место, куда человек входит под своим именем и видит свои данные.",
    ])
    _gap(doc, 4)

    _section(doc, "1. Кто вы")
    _text(doc, "Напишите о себе и о своём деле. Это нужно, чтобы мы понимали, для кого делаем сайт или программу.", after=5)
    _qa_table(doc, [
        ("1.1. Как вас зовут?", "Имя и фамилия. Можно так, как вы представляетесь клиентам."),
        ("1.2. Как называется ваше дело?", "Например: «Кофейня у площади», «Студия маникюра Ани»."),
        ("1.3. В каком городе вы работаете?", "Например: Гомель."),
        ("1.4. Чем вы занимаетесь?", "2–3 простых предложения. Например: «Делаю маникюр. Работаю одна, записываю клиентов по телефону»."),
        ("1.5. Кто ваши клиенты?", "Например: женщины 25–45 лет из Гомеля. Приходят по рекомендациям."),
        ("1.6. Как с вами связаться?", "Телефон, Telegram или почта. Можно написать все варианты."),
        ("1.7. Где можно посмотреть на вас или вашу работу?", "Ссылки на сайт, соцсети, карту. Если ссылок нет — пропустите."),
    ])

    _section(doc, "2. Зачем вам сайт или программа")
    _text(doc, "Ответьте на два главных вопроса. Если ответов несколько — напишите их по порядку.", after=5)
    _qa_table(doc, [
        ("2.1. Какая главная задача?", "Одной фразой. Например: «Чтобы люди записывались ко мне на консультацию» или «Чтобы клиенты видели меню и цены»."),
        ("2.2. Что человек должен сделать?", "Например: позвонить, написать в Telegram, записаться, оставить заявку, посмотреть цены, купить."),
        ("2.3. Что уже готово?", "Тексты, фотографии, логотип, цены, список услуг. Напишите, что есть. Можно «ничего»."),
    ])

    _section(doc, "3. Что это будет")
    _text(doc, "Отметьте квадратики. Можно выбрать несколько вариантов.", after=5)
    _callout(doc, None, kind="check", lines=[
        "Сайт. Открывается в браузере по ссылке.",
        "Программа для телефона. Открывается как приложение на телефоне.",
        "Программа внутри Telegram.",
        "Программа для вас или сотрудников. Например, учёт заказов или склада.",
        "Пока не знаю. Нужна ваша подсказка.",
    ])
    _gap(doc, 3)
    _qa_table(doc, [
        ("3.1. Где человек будет открывать?", "Например: по ссылке в Instagram, по QR-коду, в Telegram, на телефоне Android или iPhone."),
        ("3.2. Нужно ли скачивать из App Store или Google Play?", "Напишите «да», «нет» или «не знаю». Это отдельная работа и сроки."),
        ("3.3. Нужно ли человеку входить в аккаунт?", "Например: по номеру телефона. Напишите, зачем нужен вход. Если не нужен — «нет»."),
    ])

    _section(doc, "4. Что человек увидит")
    _text(doc, "Опишите экраны по порядку. Экран — это одна страница или одно окно.", after=4)
    _callout(doc, "Пример", kind="text", lines=[
        "1. Главная — название, список услуг, кнопка «Записаться».",
        "2. Запись — поля «Имя» и «Телефон», кнопка «Отправить».",
    ])
    _gap(doc, 3)
    _screens_table(doc)
    _text(doc, "Не знаете, как назвать экран — напишите, что человек там делает.", size=10, color=HINT_COLOR, italic=True, after=6)
    _text(doc, "Отметьте, что должно быть внутри. Можно выбрать несколько пунктов.", after=5)
    _check_grid(doc, [
        "Список услуг или товаров",
        "Цены",
        "Фотографии работ или товаров",
        "Кнопка «Написать вам» или «Позвонить»",
        "Форма заявки: имя и телефон",
        "Запись на дату и время",
        "Ответы на частые вопросы",
        "Адрес и карта",
        "Личный кабинет",
        "Оплата онлайн",
        "Отзывы",
        "Другое — напишу в ответе",
    ])

    _section(doc, "5. Тексты, фото и цены")
    _qa_table(doc, [
        ("5.1. Тексты для сайта или программы", "Готовы? Нужно написать? Нужно исправить? Напишите, что именно."),
        ("5.2. Фотографии и логотип", "Что уже есть? Пришлите файлы или ссылки отдельным сообщением."),
        ("5.3. Услуги и цены", "Напишите список. Если цены ещё не решили — напишите «обсудим»."),
        ("5.4. Контакты для публикации", "Телефон, Telegram, почта, адрес. Что можно показывать всем?"),
        ("5.5. Чего нельзя писать или показывать?", "Например: нельзя фото детей, нельзя обещать лечение. Если ограничений нет — «нет»."),
    ])

    _section(doc, "6. Заявки, оплата и личные данные")
    _qa_table(doc, [
        ("6.1. Куда должны приходить заявки?", "Например: в Telegram, на почту, звонком."),
        ("6.2. Что нужно сохранять внутри?", "Например: заявки, заказы, клиентов. Если ничего не нужно — «ничего»."),
        ("6.3. Какие данные людей вы будете собирать?", "Например: имя, телефон, адрес. Если только имя и телефон — так и напишите."),
        ("6.4. Нужна ли онлайн-оплата?", "Например: оплата картой на сайте. Если не нужна — «нет». Напишите, кто принимает деньги."),
        ("6.5. Будут ли данные о здоровье или другие личные данные?", "Например: вес, диагноз, аллергия. Напишите, кто даёт текст согласия. Если не уверены — «не знаю»."),
    ])

    doc.add_page_break()
    _section(doc, "7. Внешний вид")
    _qa_table(doc, [
        ("7.1. Какой цвет и стиль вам нравятся?", "Например: зелёный и белый, строго. Логотип пришлите файлом."),
        ("7.2. Пришлите 2–3 примера сайтов или программ", "Ссылки. Что именно нравится: цвет, тексты, кнопки."),
        ("7.3. Какое настроение нужно?", "Например: строгое, тёплое, спокойное, яркое."),
    ])

    _section(doc, "8. Сроки и связь")
    _qa_table(doc, [
        ("8.1. К какой дате нужно сделать?", "Если даты нет — напишите «не срочно»."),
        ("8.2. Кто с вашей стороны проверяет работу?", "Имя человека. Как быстро он отвечает?"),
        ("8.3. Сколько правок после первого черновика?", "Обычно два круга. Напишите, если больше."),
        ("8.4. Как с вами удобно связаться?", "Telegram, телефон, почта. Когда удобно?"),
    ])

    _section(doc, "9. Когда всё готово")
    _text(doc, "Мы считаем работу готовой, когда выполнено всё, что ниже. Допишите своё, если нужно:", after=5)
    _callout(doc, None, kind="check", lines=[
        "Все экраны открываются на телефоне и на компьютере.",
        "Все кнопки и ссылки работают.",
        "Заявки и сообщения приходят туда, куда договорились.",
        "Ваш пункт: __________________________________________________",
    ])

    _section(doc, "10. Что будет дальше")
    for number, line in enumerate([
        "Вы присылаете анкету. Мы читаем её и присылаем черновик.",
        "Вы смотрите и пишете правки. Мы исправляем.",
        "После согласования запускаем.",
        "Цену и срок называем после ответов. Они зависят от количества экранов и функций.",
    ], start=1):
        _text(doc, f"{number}. {line}", after=4)

    path = OUT_DIR / "ТЗ-для-заказчика.docx"
    doc.save(str(path))
    return path


# --------------------------------------------------------------------------- #
# Документ 2. Дополнение для программы специалиста — простыми словами

def build_specialist():
    doc = _setup_document()
    _add_footer(doc, "Программа для специалиста и его клиентов · дополнение к анкете")
    _title_block(
        doc,
        "ЕСЛИ НУЖНА ПРОГРАММА ДЛЯ СПЕЦИАЛИСТА",
        "Программа для вас",
        "и ваших клиентов",
        "Заполните, если вы специалист: нутрициолог, тренер, психолог, мастер. Если нужен только сайт-визитка, этот файл можно не заполнять.",
    )

    _callout(doc, "Как отвечать", kind="bullets", bullets=[
        "Пишите простыми словами. Технические слова не нужны.",
        "Не знаете ответ — пропустите вопрос. Это нормально.",
        "В таблицах пишите ответ в правой колонке. Серые подсказки — это примеры.",
        "Где есть квадратик □ — поставьте в нём крестик или напишите рядом «да».",
        "Пришлите этот файл вместе с основной анкетой.",
    ])
    _gap(doc, 4)

    _section(doc, "1. Кто будет пользоваться")
    _qa_table(doc, [
        ("1.1. Кто откроет программу?", "Ваши клиенты, новые люди или вы сами."),
        ("1.2. Что человек делает первым делом?", "Например: записывается, смотрит цены, пишет вам, открывает план."),
        ("1.3. Откуда придут люди?", "Например: Instagram, Telegram, рекомендации, реклама."),
        ("1.4. Нужна ли запись на консультацию с выбором даты и времени?", "Напишите «да» или «нет». Если «нет» — достаточно кнопки «Написать вам»?"),
        ("1.5. Если запись нужна, расскажите подробнее", "Сколько консультаций в неделю? Сколько длится? Можно перенести? Нужна предоплата?"),
    ])

    _section(doc, "2. Что будет внутри")
    _text(doc, "Отметьте нужное. Можно выбрать несколько пунктов.", after=5)
    _check_grid(doc, [
        "Услуги и цены",
        "Запись на консультацию",
        "Анкета до консультации",
        "Личный кабинет клиента",
        "План на неделю или день",
        "Меню и рецепты",
        "Список покупок",
        "Дневник: вода, вес, шаги",
        "Чек-листы и привычки",
        "Напоминания",
        "Материалы для клиентов",
        "Переписка с вами",
        "Оплата онлайн",
        "Другое",
    ])
    _qa_table(doc, [
        ("2.1. Что написать в пункте «Другое»?", "Опишите своими словами. Если не выбрали «Другое» — пропустите."),
        ("2.2. Какие напоминания нужны?", "О чём напоминать? Например: «выпить воды», «приём пищи». Где напоминать: в программе, Telegram или письмом?"),
        ("2.3. Кто заполняет меню, рецепты и материалы?", "Вы сами или помощник? Сколько примерно блюд и программ?"),
        ("2.4. Где вы общаетесь с клиентом?", "Например: в Telegram или WhatsApp. Или хотите перенести переписку в программу?"),
    ])

    _section(doc, "3. Данные и оплата")
    _qa_table(doc, [
        ("3.1. Какие данные клиента собираем?", "Например: имя, телефон, почта. Или ещё возраст, вес, здоровье, аллергии."),
        ("3.2. Где можно хранить эти данные?", "Например: на вашем телефоне или компьютере, на сайте. Есть ли требования врача или юриста?"),
        ("3.3. Кто даёт текст согласия на обработку данных?", "Например: вы или юрист. Если не знаете — «не знаю»."),
        ("3.4. За что люди будут платить внутри программы?", "Например: консультация, подписка. Напишите, кто принимает деньги. Если оплата не нужна — «нет»."),
    ])

    _section(doc, "4. Материалы и внешний вид")
    _qa_table(doc, [
        ("4.1. Что уже готово?", "Фото, логотип, тексты, меню, программы. Напишите, что есть. Можно «ничего»."),
        ("4.2. Пришлите 2–3 примера программ или сайтов", "Ссылки. Напишите, что именно нравится: цвет, тексты, кнопки."),
        ("4.3. Какой тон общения с клиентом?", "Например: спокойный и строгий, тёплый и поддерживающий. Или «не знаю»."),
    ])

    _section(doc, "5. Где открывать и когда запускать")
    _qa_table(doc, [
        ("5.1. Как удобнее открывать программу?", "Например: по ссылке в браузере телефона, отдельным приложением Android, в Telegram. Нужен ли iPhone?"),
        ("5.2. Нужно ли публиковать в Google Play и App Store?", "Напишите «да», «нет» или «не знаю». Это отдельная работа, сроки и аккаунт."),
        ("5.3. К какой дате нужно?", "Если точной даты нет — напишите «не срочно»."),
        ("5.4. Что уже есть по проекту?", "Тексты, фото, программы, цены. Напишите списком."),
    ])

    _section(doc, "6. Что будет дальше")
    for number, line in enumerate([
        "Вы присылаете основную анкету и этот файл.",
        "Мы читаем ответы и присылаем черновик.",
        "Вы смотрите и пишете правки. Мы исправляем.",
        "Если нужен личный кабинет, дневник или напоминания — обсудим отдельный этап, цену и сроки.",
    ], start=1):
        _text(doc, f"{number}. {line}", after=4)
    _gap(doc, 3)
    _callout(doc, "Заполнили?", kind="text", lines=[
        "Сохраните файл и пришлите обратно. Если что-то непонятно — напишите нам, поможем.",
    ])

    path = OUT_DIR / "ТЗ-приложение-для-специалиста.docx"
    doc.save(str(path))
    return path


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for path in (build_main(), build_specialist()):
        print("saved", path.relative_to(ROOT), path.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
