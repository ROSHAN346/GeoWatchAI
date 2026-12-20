"""
Render a markdown study guide -> styled PDF (ReportLab).

Usage:
    python scripts/md_to_pdf_prep.py
    python scripts/md_to_pdf_prep.py path/to/input.md path/to/output.pdf

Defaults to PEOPLESTRONG_INTERVIEW_PREP.md -> PEOPLESTRONG_INTERVIEW_PREP.pdf
Supports headings, paragraphs, bullets, numbered lists, blockquotes, code
fences, markdown pipe tables, inline bold/italic/code, and horizontal rules.
"""
import re
import sys
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    Preformatted,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SRC = ROOT / "PEOPLESTRONG_INTERVIEW_PREP.md"
DEFAULT_DST = ROOT / "PEOPLESTRONG_INTERVIEW_PREP.pdf"

PAGE_W, PAGE_H = A4
MARGIN_X = 1.7 * cm
MARGIN_TOP = 1.9 * cm
MARGIN_BOTTOM = 1.7 * cm
CONTENT_W = PAGE_W - 2 * MARGIN_X

# ---------------------------------------------------------------------------
# Fonts (Windows system fonts have good Unicode coverage for arrows/math)
# ---------------------------------------------------------------------------
FONT_DIR = Path("C:/Windows/Fonts")
FONT_FILES = {
    "SegoeUI": "segoeui.ttf",
    "SegoeUI-Bold": "segoeuib.ttf",
    "SegoeUI-Italic": "segoeuii.ttf",
    "Consolas": "consola.ttf",
    "Consolas-Bold": "consolab.ttf",
}
for name, filename in FONT_FILES.items():
    path = FONT_DIR / filename
    if path.exists():
        pdfmetrics.registerFont(TTFont(name, str(path)))
    else:
        raise FileNotFoundError(f"Required font not found: {path}")

pdfmetrics.registerFontFamily(
    "SegoeUI",
    normal="SegoeUI",
    bold="SegoeUI-Bold",
    italic="SegoeUI-Italic",
    boldItalic="SegoeUI-Bold",
)
pdfmetrics.registerFontFamily(
    "Consolas",
    normal="Consolas",
    bold="Consolas-Bold",
    italic="Consolas",
    boldItalic="Consolas-Bold",
)

# ---------------------------------------------------------------------------
# Palette
# ---------------------------------------------------------------------------
NAVY = colors.HexColor("#0B3D91")
BLUE = colors.HexColor("#1565C0")
LBLUE = colors.HexColor("#E3F2FD")
SLATE = colors.HexColor("#1F2937")
GREY = colors.HexColor("#374151")
LGREY = colors.HexColor("#F3F4F6")
BORDER = colors.HexColor("#CBD5E1")
CODE_BG = colors.HexColor("#F8FAFC")
CODE_FG = colors.HexColor("#0F172A")
INLINE_CODE = colors.HexColor("#0B3D91")
CREAM = colors.HexColor("#FFFBEB")
CREAM_BORDER = colors.HexColor("#FBBF24")
GREEN = colors.HexColor("#15803D")

# ---------------------------------------------------------------------------
# Styles
# ---------------------------------------------------------------------------
st_title = ParagraphStyle(
    "title", fontName="SegoeUI-Bold", fontSize=21, leading=26,
    textColor=colors.white, backColor=NAVY, borderPadding=(10, 12, 10, 12),
    alignment=TA_LEFT, spaceAfter=12, keepWithNext=True,
)
st_h2 = ParagraphStyle(
    "h2", fontName="SegoeUI-Bold", fontSize=14, leading=18,
    textColor=colors.white, backColor=BLUE, borderPadding=(6, 8, 6, 8),
    spaceBefore=14, spaceAfter=9, keepWithNext=True,
)
st_h3 = ParagraphStyle(
    "h3", fontName="SegoeUI-Bold", fontSize=11.5, leading=15,
    textColor=SLATE, backColor=LGREY, borderPadding=(4, 6, 4, 6),
    spaceBefore=10, spaceAfter=6, keepWithNext=True,
)
st_h4 = ParagraphStyle(
    "h4", fontName="SegoeUI-Bold", fontSize=10.5, leading=14,
    textColor=NAVY, spaceBefore=8, spaceAfter=4, keepWithNext=True,
)
st_body = ParagraphStyle(
    "body", fontName="SegoeUI", fontSize=9.6, leading=13.8,
    textColor=SLATE, alignment=TA_JUSTIFY, spaceAfter=5,
)
st_bullet = ParagraphStyle(
    "bullet", parent=st_body, leftIndent=16, bulletIndent=3,
    spaceAfter=3, alignment=TA_LEFT,
)
st_num = ParagraphStyle(
    "num", parent=st_body, leftIndent=18, bulletIndent=2,
    spaceAfter=3, alignment=TA_LEFT,
)
st_quote = ParagraphStyle(
    "quote", parent=st_body, fontName="SegoeUI-Italic",
    textColor=GREY, backColor=CREAM, borderColor=CREAM_BORDER,
    borderWidth=0.5, borderPadding=(6, 8, 6, 8),
    leftIndent=2, rightIndent=2, spaceBefore=4, spaceAfter=8,
    alignment=TA_LEFT,
)
st_code = ParagraphStyle(
    "code", fontName="Consolas", fontSize=7.0, leading=9.4,
    textColor=CODE_FG,
)
st_cell = ParagraphStyle(
    "cell", fontName="SegoeUI", fontSize=8.2, leading=10.6,
    textColor=SLATE, alignment=TA_LEFT,
)
st_cell_head = ParagraphStyle(
    "cellhead", fontName="SegoeUI-Bold", fontSize=8.2, leading=10.6,
    textColor=colors.white, alignment=TA_LEFT,
)

# ---------------------------------------------------------------------------
# Inline markdown -> ReportLab mini-HTML
# ---------------------------------------------------------------------------
def inline(text: str) -> str:
    text = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    code_spans = []

    def stash_code(m):
        code_spans.append(m.group(1))
        return f"\x00CODE{len(code_spans) - 1}\x00"

    text = re.sub(r"`([^`]+)`", stash_code, text)
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1", text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", text)
    text = re.sub(r"(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)", r"<i>\1</i>", text)

    for idx, code in enumerate(code_spans):
        token = f"\x00CODE{idx}\x00"
        html = (
            f"<font face='Consolas' size='8.2' color='#0B3D91'>"
            f"{code}</font>"
        )
        text = text.replace(token, html)
    return text


# ---------------------------------------------------------------------------
# Block parsing
# ---------------------------------------------------------------------------
SEP_RE = re.compile(r"^\s*\|?[\s:\-|]+\|?\s*$")


def split_row(row: str):
    row = row.strip()
    if row.startswith("|"):
        row = row[1:]
    if row.endswith("|"):
        row = row[:-1]
    return [c.strip() for c in row.split("|")]


def parse_table(lines):
    rows = []
    for idx, line in enumerate(lines):
        if idx == 1 and SEP_RE.match(line):
            continue
        rows.append(split_row(line))
    return rows


def parse_blocks(md_text: str):
    lines = md_text.splitlines()
    blocks = []
    para = []
    i = 0

    def flush_para():
        if para:
            blocks.append(("para", " ".join(para)))
            para.clear()

    while i < len(lines):
        line = lines[i].rstrip()

        if line.lstrip().startswith("```"):
            flush_para()
            code = []
            i += 1
            while i < len(lines) and not lines[i].lstrip().startswith("```"):
                code.append(lines[i].rstrip("\n"))
                i += 1
            i += 1
            while code and not code[-1].strip():
                code.pop()
            blocks.append(("code", code))
            continue

        if (
            line.lstrip().startswith("|")
            and i + 1 < len(lines)
            and SEP_RE.match(lines[i + 1])
        ):
            flush_para()
            table_lines = []
            while i < len(lines) and lines[i].lstrip().startswith("|"):
                table_lines.append(lines[i].strip())
                i += 1
            blocks.append(("table", parse_table(table_lines)))
            continue

        if re.match(r"^---+\s*$", line):
            flush_para()
            blocks.append(("hr", None))
            i += 1
            continue

        m = re.match(r"^(#{1,4})\s+(.*)$", line)
        if m:
            flush_para()
            blocks.append((f"h{len(m.group(1))}", m.group(2).strip()))
            i += 1
            continue

        m = re.match(r"^\s*[-*]\s+(.*)$", line)
        if m:
            flush_para()
            blocks.append(("bullet", m.group(1)))
            i += 1
            continue

        m = re.match(r"^\s*(\d+)\.\s+(.*)$", line)
        if m:
            flush_para()
            blocks.append(("num", (m.group(1), m.group(2))))
            i += 1
            continue

        if re.match(r"^>\s?", line):
            flush_para()
            quote = re.sub(r"^>\s?", "", line)
            i += 1
            while i < len(lines) and re.match(r"^>\s?", lines[i]):
                quote += " " + re.sub(r"^>\s?", "", lines[i]).strip()
                i += 1
            blocks.append(("quote", quote.strip()))
            continue

        if not line.strip():
            flush_para()
            i += 1
            continue

        para.append(line.strip())
        i += 1

    flush_para()
    return blocks


# ---------------------------------------------------------------------------
# Flowable builders
# ---------------------------------------------------------------------------
def column_widths(ncols: int):
    if ncols == 2:
        fracs = [0.40, 0.60]
    elif ncols == 3:
        fracs = [0.28, 0.54, 0.18]
    elif ncols == 4:
        fracs = [0.15, 0.30, 0.10, 0.45]
    else:
        fracs = [1.0 / ncols] * ncols
    return [CONTENT_W * f for f in fracs]


def build_table(rows):
    if not rows:
        return Spacer(1, 1)
    ncols = max(len(r) for r in rows)
    rows = [r + [""] * (ncols - len(r)) for r in rows]

    data = []
    for r_idx, row in enumerate(rows):
        style = st_cell_head if r_idx == 0 else st_cell
        data.append([Paragraph(inline(cell), style) for cell in row])

    t = Table(data, colWidths=column_widths(ncols), repeatRows=1)
    style_cmds = [
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]
    for r_idx in range(1, len(rows)):
        if r_idx % 2 == 0:
            style_cmds.append(("BACKGROUND", (0, r_idx), (-1, r_idx), LGREY))
    t.setStyle(TableStyle(style_cmds))
    return t


def build_code_block(code_lines):
    flow = []
    chunk_size = 28
    for start in range(0, len(code_lines), chunk_size):
        chunk = code_lines[start:start + chunk_size]
        pre = Preformatted("\n".join(chunk), st_code)
        t = Table([[pre]], colWidths=[CONTENT_W])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), CODE_BG),
            ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ]))
        flow.append(t)
        if start + chunk_size < len(code_lines):
            flow.append(Spacer(1, 3))
    flow.append(Spacer(1, 5))
    return flow


def build_flowables(blocks):
    flow = []
    for kind, value in blocks:
        if kind == "h1":
            flow.append(Paragraph(inline(value), st_title))
        elif kind == "h2":
            flow.append(Paragraph(inline(value), st_h2))
        elif kind == "h3":
            flow.append(Paragraph(inline(value), st_h3))
        elif kind == "h4":
            flow.append(Paragraph(inline(value), st_h4))
        elif kind == "para":
            flow.append(Paragraph(inline(value), st_body))
        elif kind == "bullet":
            flow.append(Paragraph(inline(value), st_bullet, bulletText="\u2022"))
        elif kind == "num":
            num, text = value
            flow.append(Paragraph(inline(text), st_num, bulletText=f"{num}."))
        elif kind == "quote":
            flow.append(Paragraph(inline(value), st_quote))
        elif kind == "code":
            flow.extend(build_code_block(value))
        elif kind == "table":
            flow.append(Spacer(1, 2))
            flow.append(build_table(value))
            flow.append(Spacer(1, 6))
        elif kind == "hr":
            flow.append(HRFlowable(
                width="100%", thickness=0.6, color=BORDER,
                spaceBefore=4, spaceAfter=6,
            ))
    return flow


# ---------------------------------------------------------------------------
# Page decorations
# ---------------------------------------------------------------------------
HEADER_TITLE = "GeoWatch \u2192 PeopleStrong SDE Interview Prep"
FOOTER_LEFT = "Prepared from GeoWatch repo analysis"


def page_decorator(canv, doc):
    canv.saveState()
    canv.setFont("SegoeUI-Bold", 8.3)
    canv.setFillColor(NAVY)
    canv.drawString(MARGIN_X, PAGE_H - 1.05 * cm, HEADER_TITLE)
    canv.setFont("SegoeUI", 8)
    canv.setFillColor(colors.HexColor("#6B7280"))
    canv.drawString(MARGIN_X, 0.95 * cm, FOOTER_LEFT)
    canv.drawRightString(PAGE_W - MARGIN_X, 0.95 * cm, f"Page {doc.page}")
    canv.setStrokeColor(colors.HexColor("#E5E7EB"))
    canv.setLineWidth(0.4)
    canv.line(MARGIN_X, 1.35 * cm, PAGE_W - MARGIN_X, 1.35 * cm)
    canv.line(MARGIN_X, PAGE_H - 1.4 * cm, PAGE_W - MARGIN_X, PAGE_H - 1.4 * cm)
    canv.restoreState()


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SRC
    dst = Path(sys.argv[2]) if len(sys.argv) > 2 else DEFAULT_DST

    raw = src.read_text(encoding="utf-8")
    blocks = parse_blocks(raw)
    flow = build_flowables(blocks)

    doc = SimpleDocTemplate(
        str(dst),
        pagesize=A4,
        leftMargin=MARGIN_X,
        rightMargin=MARGIN_X,
        topMargin=MARGIN_TOP,
        bottomMargin=MARGIN_BOTTOM,
        title="GeoWatch -> PeopleStrong SDE Interview Prep",
        author="opencode",
    )
    doc.build(flow, onFirstPage=page_decorator, onLaterPages=page_decorator)
    size_kb = dst.stat().st_size // 1024
    print(f"OK -> {dst}  ({size_kb} KB)")


if __name__ == "__main__":
    main()
