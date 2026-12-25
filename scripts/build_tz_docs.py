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


def _bullet_line(cell, text, first=False, color=INK, size=9.8):
    paragraph = cell.paragraphs[0] if first else cell.add_paragraph()
    fmt = paragraph.paragraph_format
    fmt.space_before = Pt(0)
    fmt.space_after = Pt(2)
    fmt.line_spacing = 1.18
    fmt.left_indent = Cm(0.42)
    fmt.first_line_indent = Cm(-0.42)
    _add_run(paragraph, "•  ", size=size, bold=True, color=ACCENT)
    _add_run(paragraph, text, size=size, color=color)


def _check_line(cell, text, first=False, size=9.8):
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
        _add_run(p, title, size=10.5, bold=True, color=border_color)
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
            fmt.line_spacing = 1.2
            _add_run(paragraph, line, size=9.8)
            first = False
    return table


def _qa_table(doc, rows):
    table = doc.add_table(rows=len(rows), cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    _table_borders(table, {
        "top": (4, BORDER), "left": None, "bottom": (4, BORDER), "right": None,
        "insideH": (4, BORDER), "insideV": None,
    })
    _col_widths(table, [Cm(7.0), Cm(10.0)])
    for index, (label, hint) in enumerate(rows):
        row = table.rows[index]
        _row_height(row, 0.92)
        qcell, acell = row.cells
        for cell in (qcell, acell):
            _cell_margins(cell, top=70, start=110, bottom=70, end=110)
        _shade(qcell, ROW_ALT)
        p = _cell_para(qcell, 0, before=1, after=1 if hint else 2)
        _add_run(p, label, size=9.7, bold=True)
        if hint:
            hp = _cell_para(qcell, 1, before=0, after=2, line=1.08)
            _add_run(hp, hint, size=8.2, italic=True, color=HINT_COLOR)
    _gap(doc, 2)


def _screens_table(doc):
    headers = ["№", "Экран", "Что на нём должно быть", "Что нажимается и куда ведёт"]
    widths = [Cm(1.0), Cm(3.3), Cm(6.3), Cm(6.4)]
    rows = 5
    table = doc.add_table(rows=rows, cols=4)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    _table_borders(table, {
        "top": (4, BORDER), "left": (4, BORDER), "bottom": (4, BORDER), "right": (4, BORDER),
        "insideH": (4, BORDER), "insideV": (4, BORDER),
    })
    _col_widths(table, widths)
    header = table.rows[0]
    _row_height(header, 0.75, header=True)
    for index, title in enumerate(headers):
        cell = header.cells[index]
        _shade(cell, ACCENT)
        _cell_margins(cell, top=70, start=80, bottom=70, end=80)
        p = _cell_para(cell, 0, before=0, after=0, line=1.05)
        if index == 0:
            p.alignment = 1
        _add_run(p, title, size=9.2, bold=True, color=WHITE)
    for number in range(1, rows):
        row = table.rows[number]
        _row_height(row, 1.05)
        for index in range(4):
            cell = row.cells[index]
            _cell_margins(cell, top=60, start=80, bottom=60, end=80)
            p = _cell_para(cell, 0, before=0, after=0)
            if index == 0:
                p.alignment = 1
                _add_run(p, str(number), size=9.5, color=MUTED, bold=True)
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
            _row_height(row, 0.62)
        cell = row.cells[index % columns]
        _shade(cell, BOX_BG)
        _cell_margins(cell, top=55, start=100, bottom=55, end=80)
        p = _cell_para(cell, 0, before=0, after=0, line=1.12)
        _checkbox_run(p)
        _add_run(p, "  " + option, size=9.7)
    _gap(doc, 2)


def _title_block(doc, eyebrow, line1, line2, subtitle):
    p = _para(doc, before=0, after=6, line=1.0)
    _add_run(p, eyebrow, size=8.5, bold=True, color=ACCENT, spacing=32)
    p = _para(doc, before=0, after=0, line=0.96)
    _add_run(p, line1, size=22, bold=True, color=INK)
    p = _para(doc, before=0, after=6, line=0.96)
    _add_run(p, line2, size=22, bold=True, color=ACCENT)
    p = _para(doc, before=0, after=10, line=1.3)
    _add_run(p, subtitle, size=10.5, color=MUTED)
    _bottom_border(p, ACCENT, sz=12, space=8)
    _gap(doc, 10)


def _section(doc, title):
    p = _para(doc, before=14, after=7, line=1.1, keep=True)
    _add_run(p, title, size=13.5, bold=True, color=ACCENT)
    _bottom_border(p, BORDER, sz=4, space=3)


def _text(doc, text, *, size=10.5, color=INK, italic=False, before=0, after=5, line=1.3):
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
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = _rgb(INK)
    normal.paragraph_format.space_after = Pt(4)
    normal.paragraph_format.line_spacing = 1.18
    rpr = normal.element.get_or_add_rPr()
    rfonts = rpr.get_or_add_rFonts()
    rfonts.set(qn("w:eastAsia"), FONT)
    rfonts.set(qn("w:cs"), FONT)
    return doc


def _add_footer(doc, label):
    footer = doc.sections[0].footer
    paragraph = footer.paragraphs[0]
    paragraph.alignment = 1
    _add_run(paragraph, f"{label}  ·  стр. ", size=8, color=MUTED)
    for field in ("PAGE", "NUMPAGES"):
        if field == "NUMPAGES":
            _add_run(paragraph, " из ", size=8, color=MUTED)
        run = paragraph.add_run()
        run.font.size = Pt(8)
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
# Документ 1. Общая анкета

def build_main():
    doc = _setup_document()
    _add_footer(doc, "ТЗ на сайт или приложение · анкета для заказчика")
    _title_block(
        doc,
        "АНКЕТА ДЛЯ ЗАКАЗЧИКА",
        "Техническое задание",
        "на сайт или приложение",
        "Заполните анкету своими словами — по ответам мы соберём черновик, покажем его вам и поправим. Заполнение занимает 10–15 минут.",
    )

    _callout(doc, "Как заполнять", kind="bullets", bullets=[
        "Пишите своими словами — технические термины не нужны.",
        "Не знаете ответ — напишите «не знаю», разберёмся вместе.",
        "В таблицах пишите ответ в правой колонке; серые подсказки под вопросом можно не трогать.",
        "Отмечайте нужное: замените □ на ■ или напишите рядом «да».",
        "Заполнили — сохраните файл и пришлите обратно тем же способом, каким получили. Фото, примеры и ссылки можно отправить отдельно.",
    ])
    _gap(doc, 4)

    _section(doc, "1. О проекте и заказчике")
    _qa_table(doc, [
        ("1.1. Название дела или проекта", "как вас представить клиентам"),
        ("1.2. Ваше имя и контакт", "телефон, Telegram, почта"),
        ("1.3. Город", "где вы работаете"),
        ("1.4. Ссылки на вас", "сайт, соцсети, карточка на карте — если есть"),
        ("1.5. Чем вы занимаетесь", "2–3 предложения"),
        ("1.6. Кто ваши клиенты", "возраст, город, как вас находят"),
    ])

    _section(doc, "2. Задача")
    _qa_table(doc, [
        ("2.1. Главная задача — одна строка", "что должно измениться после запуска"),
        ("2.2. Что человек должен сделать", "записаться, написать, оставить заявку, посмотреть цены, купить…"),
        ("2.3. Что уже есть по проекту", "тексты, фото, логотип, прайс, идеи"),
        ("2.4. Примеры, которые нравятся", "2–3 ссылки и что именно нравится"),
    ])

    _section(doc, "3. Что это будет")
    _text(doc, "Отметьте подходящее (можно несколько вариантов):", after=5)
    _callout(doc, None, kind="check", lines=[
        "Сайт — лендинг, визитка или каталог",
        "Программа для телефона — открывается как приложение; веб-версия, установочный файл для Android (APK) — по договорённости",
        "Мини-приложение Telegram",
        "Программа для себя или сотрудников — учёт (склад, заказы, клиенты)",
        "Пока не знаю — подскажите",
    ])
    _gap(doc, 3)
    _qa_table(doc, [
        ("3.1. Где человек откроет", "ссылка, QR-код, Android-приложение, Telegram, другое"),
        ("3.2. Нужны ли App Store или Google Play", "это отдельный этап и условия; напишите, если да"),
        ("3.3. Нужен ли вход для пользователей", "логин, номер телефона; зачем"),
    ])

    _section(doc, "4. Экраны и функции")
    _text(doc, "Перечислите экраны по порядку — как их увидит человек. Не получается — опишите словами.", after=3)
    _text(doc, "Пример: 1. Главная — услуги, кнопка «Записаться» → «Запись». 2. Запись — форма: имя, телефон.", size=9, color=HINT_COLOR, italic=True, after=6)
    _screens_table(doc)
    _text(doc, "Отметьте, какие функции нужны:", before=4, after=5)
    _check_grid(doc, [
        "Каталог товаров или услуг",
        "Карточка товара или услуги",
        "Фото и галерея",
        "Форма заявки",
        "Запись на услугу с выбором даты",
        "Ответы на частые вопросы",
        "Карта и адрес",
        "Личный кабинет клиента",
        "Онлайн-оплата",
        "Отзывы",
        "Блог или новости",
        "Другое",
    ])

    _section(doc, "5. Содержимое")
    _qa_table(doc, [
        ("5.1. Тексты", "готовы / нужно написать / нужно переписать — что именно"),
        ("5.2. Фото и логотип", "что есть и в каком виде"),
        ("5.3. Услуги и цены", "список; если цен пока нет — напишите «обсудим»"),
        ("5.4. Контакты для публикации", "телефон, Telegram, почта, адрес"),
        ("5.5. Чего нельзя писать и показывать", "если есть ограничения"),
    ])

    _section(doc, "6. Заявки, данные, оплата")
    _qa_table(doc, [
        ("6.1. Куда должны приходить заявки", "Telegram, почта, звонок, другое"),
        ("6.2. Что должно сохраняться внутри", "заявки, заказы, клиенты, склад; если ничего — напишите «ничего»"),
        ("6.3. Какие данные собираем у пользователей", "имя, телефон, что ещё"),
        ("6.4. Нужна ли онлайн-оплата", "и кто принимает платежи: вы, ИП, касса"),
        ("6.5. Персональные данные и данные о здоровье", "что собираем; кто даёт текст согласия"),
    ])

    _section(doc, "7. Дизайн")
    _qa_table(doc, [
        ("7.1. Фирменные цвета и стиль", "если есть; логотип или файлы пришлите отдельно"),
        ("7.2. 2–3 примера, которые нравятся", "ссылки и что именно нравится"),
        ("7.3. Настроение", "строгое / тёплое / минимализм / яркое / другое"),
        ("7.4. Шрифт", "без засечек / с засечками / не важно"),
    ])

    doc.add_page_break()
    _section(doc, "8. Сроки и работа")
    _qa_table(doc, [
        ("8.1. К какой дате должно быть готово", ""),
        ("8.2. Кто с вашей стороны согласует правки", "имя и как быстро отвечает"),
        ("8.3. Сколько кругов правок после черновика", "обычно два"),
        ("8.4. Удобный способ связи и время", "когда удобно звонить или писать"),
    ])

    _section(doc, "9. Критерий готовности")
    _text(doc, "Считаем готовым, когда выполнено всё ниже. Допишите своё, если нужно:", after=5)
    _callout(doc, None, kind="check", lines=[
        "все экраны из раздела 4 открываются на телефоне и на компьютере",
        "все кнопки и ссылки работают",
        "контакты и заявки приходят туда, куда договорились",
        "свой пункт: __________________________________________________",
        "свой пункт: __________________________________________________",
    ])

    _section(doc, "10. Что дальше")
    for number, line in enumerate([
        "Мы читаем анкету и присылаем черновик.",
        "Вы смотрите и вносите правки; после согласования — запуск.",
        "Сроки и стоимость зависят от числа экранов, форм и личных кабинетов. Назовём их после ответов на анкету.",
        "Заполнили? Сохраните файл и пришлите обратно тем же способом, каким получили.",
    ], start=1):
        _text(doc, f"{number}. {line}", after=3)

    path = OUT_DIR / "ТЗ-для-заказчика.docx"
    doc.save(str(path))
    return path


# --------------------------------------------------------------------------- #
# Документ 2. Дополнение для программы специалиста

def build_specialist():
    doc = _setup_document()
    _add_footer(doc, "Приложение для специалиста и его клиентов · дополнение к анкете")
    _title_block(
        doc,
        "ДОПОЛНЕНИЕ К АНКЕТЕ",
        "Приложение для специалиста",
        "и его клиентов",
        "Заполните, если заказ — программа для специалиста: нутрициолога, тренера, психолога, мастера. Если нужен только сайт-визитка, это дополнение можно не заполнять.",
    )

    _callout(doc, "Как заполнять", kind="bullets", bullets=[
        "Пишите своими словами; не знаете ответ — напишите «не знаю».",
        "В таблицах пишите ответ в правой колонке.",
        "Отмечайте нужное: замените □ на ■ или напишите рядом «да».",
        "Пришлите файл обратно вместе с основной анкетой.",
    ])
    _gap(doc, 4)

    _section(doc, "1. Пользователи")
    _qa_table(doc, [
        ("1.1. Кто откроет приложение", "ваши клиенты, новые люди с рекламы, вы сами"),
        ("1.2. Что человек делает первым делом", "записывается, смотрит цены, пишет вам, заходит в личный кабинет"),
        ("1.3. Откуда приходят люди", "Instagram, Telegram, рекомендации, реклама"),
        ("1.4. Нужна ли запись с выбором даты и времени", "да / нет; если нет — достаточно кнопки «написать»"),
        ("1.5. Если запись нужна: подробности", "сколько консультаций в неделю, длительность, перенос, предоплата"),
    ])

    _section(doc, "2. Что внутри")
    _text(doc, "Отметьте нужное:", after=5)
    _check_grid(doc, [
        "Услуги и цены",
        "Запись на консультацию",
        "Анкета до консультации",
        "Личный кабинет клиента",
        "План на неделю или день",
        "Меню и рецепты",
        "Список покупок",
        "Дневник: вода, вес, шаги, фото",
        "Чек-листы и привычки",
        "Напоминания",
        "Материалы для клиентов",
        "Переписка с вами",
        "Онлайн-оплата",
        "Другое",
    ])
    _qa_table(doc, [
        ("2.1. Если выбрали «Другое» или «Напоминания»", "напишите, что именно"),
        ("2.2. Какие напоминания нужны и где", "push, Telegram, письмо; о чём напоминать"),
        ("2.3. Кто заполняет меню, рецепты и материалы", "вы или помощник; сколько примерно блюд и программ"),
        ("2.4. Где общение с клиентом", "остаётся в Telegram / WhatsApp или переносится в приложение"),
    ])

    _section(doc, "3. Данные и оплата")
    _qa_table(doc, [
        ("3.1. Какие данные собираем", "имя, телефон, почта, возраст; вес, здоровье, аллергии"),
        ("3.2. Где могут храниться данные", "на вашем устройстве, на сайте, в Telegram; есть ли требования врача или юриста"),
        ("3.3. Кто даёт текст согласия на обработку данных", ""),
        ("3.4. Онлайн-оплата: что оплачиваем", "и кто принимает платежи"),
    ])

    _section(doc, "4. Материалы и дизайн")
    _qa_table(doc, [
        ("4.1. Фото, логотип, тексты", "ваши и готовые или нужно подобрать / написать"),
        ("4.2. 2–3 примера, которые нравятся", "приложения или сайты и что именно нравится"),
        ("4.3. Тон общения с клиентом", "спокойный и экспертный, тёплый и поддерживающий, строгий"),
    ])

    doc.add_page_break()
    _section(doc, "5. Платформа и запуск")
    _qa_table(doc, [
        ("5.1. Как удобнее открывать", "ссылка или QR-код в браузере телефона, Android-приложение (APK), Telegram, нужен ли iPhone"),
        ("5.2. Нужна ли публикация в Google Play и App Store", "это отдельные сроки и аккаунт"),
        ("5.3. К какой дате нужно", ""),
        ("5.4. Что уже есть", "тексты, фото, программы, цены"),
    ])

    _section(doc, "6. Что дальше")
    for number, line in enumerate([
        "Мы читаем анкету и дополнение и присылаем черновик.",
        "Вы смотрите и вносите правки; после согласования — запуск.",
        "Если в приложении нужен личный кабинет, дневник или напоминания — обсудим отдельный этап и сроки после ответов.",
    ], start=1):
        _text(doc, f"{number}. {line}", after=3)

    path = OUT_DIR / "ТЗ-приложение-для-специалиста.docx"
    doc.save(str(path))
    return path


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for path in (build_main(), build_specialist()):
        print("saved", path.relative_to(ROOT), path.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
