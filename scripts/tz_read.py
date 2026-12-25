# -*- coding: utf-8 -*-
"""Читает заполненный заказчиком документ ТЗ (.docx) в компактный Markdown.

Запуск:
    python scripts\\tz_read.py "путь\\к\\заполненному ТЗ.docx"
    python scripts\\tz_read.py "ТЗ.docx" --out brief.md

По этому файлу собирается черновик в Мастерской (или передаётся агенту).
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

from docx import Document
from docx.oxml.ns import qn
from docx.table import Table
from docx.text.paragraph import Paragraph

QUESTION_RE = re.compile(r"^\d+\.\d+\.")
UNCHECKED = "□☐"
CHECKED = "■☑▣"


def _clean(text: str) -> str:
    return " ".join((text or "").split())


def _cell_text(cell) -> str:
    lines = [_clean(p.text) for p in cell.paragraphs]
    return "\n".join(line for line in lines if line)


def _iter_blocks(doc):
    for child in doc.element.body.iterchildren():
        if child.tag == qn("w:p"):
            yield Paragraph(child, doc)
        elif child.tag == qn("w:tbl"):
            yield Table(child, doc)


def _checkbox_line(text: str) -> str | None:
    clean = _clean(text)
    if not clean:
        return None
    if clean[0] in UNCHECKED:
        return "[ ] " + clean[1:].strip()
    if clean[0] in CHECKED:
        return "[x] " + clean[1:].strip()
    return None


def _handle_table(table: Table, out: list[str]) -> None:
    rows = list(table.rows)
    if not rows:
        return
    columns = max(len(row.cells) for row in rows)

    if columns >= 3:
        title = []
        body = []
        for index, row in enumerate(rows):
            cells = [_cell_text(cell).replace("\n", " / ") for cell in row.cells]
            if index == 0:
                title = cells
                continue
            if any(cells):
                body.append("| " + " | ".join(cells) + " |")
        out.append("#### Экраны и функции")
        if body:
            out.extend(body)
        else:
            out.append("(таблица экранов не заполнена)")
        return

    if columns == 2:
        qa = any(QUESTION_RE.match(_cell_text(row.cells[0])) for row in rows)
        if qa:
            for row in rows:
                question = _cell_text(row.cells[0]).split("\n")[0].strip()
                answer = _cell_text(row.cells[1]).strip()
                out.append(f"- **{question}** — {answer if answer else '—'}")
            return
        for row in rows:
            for cell in row.cells:
                for paragraph in cell.paragraphs:
                    line = _checkbox_line(paragraph.text)
                    if line:
                        out.append(line)
        return

    # таблица-плашка на одну колонку: чекбоксы и пояснения
    for cell in rows[0].cells:
        for paragraph in cell.paragraphs:
            text = _clean(paragraph.text)
            if not text:
                continue
            marked = _checkbox_line(text)
            if marked:
                out.append(marked)
            elif text.startswith("•"):
                out.append("- " + text.lstrip("•").strip())
            elif text not in ("Как заполнять",):
                out.append(text)


def extract(path: Path) -> str:
    doc = Document(str(path))
    out: list[str] = ["# Ответы из ТЗ", ""]
    for block in _iter_blocks(doc):
        if isinstance(block, Paragraph):
            text = _clean(block.text)
            if text and not re.fullmatch(r"[\d\s/]+", text):
                out.append(text)
        else:
            _handle_table(block, out)
            out.append("")
    lines = [line.rstrip() for line in out]
    return "\n".join(line for line in lines if line is not None).strip() + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description="Заполненное ТЗ (.docx) → Markdown")
    parser.add_argument("docx", help="путь к заполненному .docx")
    parser.add_argument("--out", help="куда сохранить результат (по умолчанию в консоль)")
    args = parser.parse_args()
    source = Path(args.docx)
    if not source.is_file():
        print(f"Файл не найден: {source}", file=sys.stderr)
        return 1
    try:
        text = extract(source)
    except Exception as exc:  # noqa: BLE001 — сообщение для человека, без стека
        print(f"Не удалось прочитать документ: {exc}", file=sys.stderr)
        return 1
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")
        print(f"Сохранено: {args.out} ({len(text)} знаков)")
    else:
        sys.stdout.reconfigure(encoding="utf-8")
        print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
