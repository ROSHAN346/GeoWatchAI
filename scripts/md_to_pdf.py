"""
Render INTERVIEW_QUESTIONS.md -> INTERVIEW_QUESTIONS.pdf
Custom ReportLab platypus build with a polished, boxed Q/A layout.
"""
import re
from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak,
    Preformatted, Table, TableStyle, KeepTogether, Flowable,
)
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "INTERVIEW_QUESTIONS.md"
DST = ROOT / "INTERVIEW_QUESTIONS.pdf"


# ---------------------------------------------------------------------------
# Palette
# ---------------------------------------------------------------------------
NAVY = colors.HexColor("#0B3D91")
BLUE = colors.HexColor("#1565C0")
LBLUE = colors.HexColor("#E3F2FD")
AZURE = colors.HexColor("#0EA5E9")
ORANGE = colors.HexColor("#EA580C")
GREEN = colors.HexColor("#15803D")
LGREEN = colors.HexColor("#DCFCE7")
GREY = colors.HexColor("#374151")
LGREY = colors.HexColor("#F3F4F6")
MGREY = colors.HexColor("#9CA3AF")
SLATE = colors.HexColor("#1F2937")
CREAM = colors.HexColor("#FFFBEB")


# ---------------------------------------------------------------------------
# Styles
# ---------------------------------------------------------------------------
BASE = getSampleStyleSheet()

st_title = ParagraphStyle("title", parent=BASE["Title"], fontSize=22, leading=26,
                          textColor=NAVY, alignment=TA_CENTER, spaceAfter=14)
st_subtitle = ParagraphStyle("st", parent=BASE["BodyText"], fontSize=10.5, leading=14,
                             textColor=GREY, alignment=TA_CENTER, spaceAfter=18)
st_h1 = ParagraphStyle("h1", parent=BASE["Heading1"], fontSize=16, leading=20,
                       textColor=colors.white,
                       backColor=NAVY, borderPadding=(6, 8, 6, 8),
                       spaceBefore=14, spaceAfter=10, leftIndent=0,
                       keepWithNext=True)
st_h2 = ParagraphStyle("h2", parent=BASE["Heading2"], fontSize=12.5, leading=16,
                       textColor=colors.white, backColor=BLUE,
                       borderPadding=(5, 7, 5, 7),
                       spaceBefore=10, spaceAfter=8, leftIndent=0,
                       keepWithNext=True)
st_h3 = ParagraphStyle("h3", parent=BASE["Heading3"], fontSize=11, leading=14,
                       textColor=SLATE, backColor=LGREY,
                       borderPadding=(4, 6, 4, 6),
                       leftIndent=2, spaceBefore=8, spaceAfter=6,
                       keepWithNext=True)
st_body = ParagraphStyle("body", parent=BASE["BodyText"], fontSize=9.5, leading=13,
                         textColor=SLATE, alignment=TA_JUSTIFY, spaceAfter=4)
st_bullet = ParagraphStyle("bul", parent=st_body, leftIndent=14, bulletIndent=2,
                           spaceAfter=2)
st_bq = ParagraphStyle("bq", parent=st_body, leftIndent=14, rightIndent=8,
                       textColor=GREY, fontName="Helvetica-Oblique")
st_code = ParagraphStyle("code", parent=BASE["Code"], fontName="Courier",
                         fontSize=7.8, leading=10.5, leftIndent=4,
                         textColor=colors.HexColor("#7C2D12"))


# ---------------------------------------------------------------------------
# Inline markdown
# ---------------------------------------------------------------------------
def md(text: str) -> str:
    text = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    text = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", text)
    text = re.sub(r"`([^`]+)`",
                  r"<font face='Courier' color='#0B3D91'>\1</font>", text)
    return text


# ---------------------------------------------------------------------------
# Flowables: question card, answer card, references card
# ---------------------------------------------------------------------------
class HR(Flowable):
    def __init__(self, w=15, h=0.6, color=NAVY):
        super().__init__()
        self.w, self.h, self.color = w, h, color

    def draw(self):
        self.canv.setStrokeColor(self.color)
        self.canv.setLineWidth(self.h)
        self.canv.line(0, 0, self.w, 0)


def question_card(qnum: str, qtext: str) -> list:
    """Render the question as a single boxed table with a blue badge column."""
    safe_num = qnum.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    badge_html = (
        f"<para alignment='center'>"
        f"<font color='white' size='12'><b>Q</b></font><br/>"
        f"<font color='white' size='14'><b>{safe_num}</b></font>"
        f"</para>"
    )
    badge_p = Paragraph(badge_html, ParagraphStyle(
        "badge", parent=BASE["BodyText"], alignment=TA_CENTER,
        fontName="Helvetica-Bold", textColor=colors.white, leading=14))

    qt_p = Paragraph(
        f"<b><font size='10.5' color='#0B172A'>{md(qtext)}</font></b>",
        ParagraphStyle("qt", parent=BASE["BodyText"], leading=14,
                       textColor=SLATE))

    t = Table(
        [[badge_p, qt_p]],
        colWidths=[1.6 * cm, None],
        rowHeights=None,
    )
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, 0), BLUE),
        ("BACKGROUND", (1, 0), (1, 0), LBLUE),
        ("BOX", (0, 0), (-1, -1), 0.8, BLUE),
        ("LEFTPADDING", (0, 0), (0, 0), 4),
        ("RIGHTPADDING", (0, 0), (0, 0), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    return [t, Spacer(1, 4)]


def answer_card(answer_text: str) -> list:
    """Render the answer indented with a green left accent column."""
    at_p = Paragraph(
        f"<b><font color='#15803D'>Answer:</font></b> "
        f"<font color='#1F2937'>{md(answer_text)}</font>",
        ParagraphStyle("at", parent=BASE["BodyText"], leading=13.5,
                       alignment=TA_JUSTIFY))

    accent = Paragraph("", ParagraphStyle("ac", parent=BASE["BodyText"]))

    t = Table(
        [[accent, at_p]],
        colWidths=[0.4 * cm, None],
    )
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, 0), GREEN),
        ("BACKGROUND", (1, 0), (1, 0), LGREEN),
        ("LEFTPADDING", (0, 0), (0, 0), 0),
        ("RIGHTPADDING", (0, 0), (0, 0), 4),
        ("TOPPADDING", (1, 0), (1, 0), 6),
        ("BOTTOMPADDING", (1, 0), (1, 0), 6),
        ("LEFTPADDING", (1, 0), (1, 0), 8),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    return [t, Spacer(1, 4)]


def references_card(refs: str) -> list:
    """Render References footer as a small monospace block in cream."""
    rt_p = Paragraph(
        f"<b><font size='8' color='#7C2D12'>REFERENCES</font></b><br/>"
        f"<font face='Courier' size='7.8' color='#1F2937'>{md(refs)}</font>",
        ParagraphStyle("rt", parent=BASE["BodyText"], leading=11))

    t = Table([[rt_p]], colWidths=[None])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), CREAM),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#FBBF24")),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return [t, Spacer(1, 10)]


# ---------------------------------------------------------------------------
# Markdown parsing
# ---------------------------------------------------------------------------
H1_RE = re.compile(r"^#\s+(.+)$")
H2_RE = re.compile(r"^##\s+(.+)$")
H3_RE = re.compile(r"^###\s+(.+)$")
H4_RE = re.compile(r"^####\s+(.+)$")
BULLET_RE = re.compile(r"^[\-\*]\s+(.+)$")
HR_RE = re.compile(r"^---+\s*$")
CODE_FENCE_RE = re.compile(r"^```")
BLOCKQUOTE_RE = re.compile(r"^>\s?(.*)$")


def parse_markdown(md_text: str):
    """Walk line-by-line and dispatch:
       - paragraphs
       - code fences
       - bullets
       - blockquotes
       - HRs
       - Q/A/Reference triplets (3 consecutive paragraphs starting with Q, Answer:, References:)
    """
    elements = []  # list of dicts or raw Paragraphs
    in_code = False
    code_buf = []
    para_buf = []

    def flush_para():
        nonlocal para_buf
        if para_buf:
            elements.append({"type": "para", "text": " ".join(para_buf)})
            para_buf = []

    for raw in md_text.splitlines():
        line = raw.rstrip()

        if CODE_FENCE_RE.match(line):
            if in_code:
                flush_para()
                elements.append({"type": "code", "text": "\n".join(code_buf)})
                code_buf = []
                in_code = False
            else:
                flush_para()
                in_code = True
            continue
        if in_code:
            code_buf.append(line)
            continue

        if HR_RE.match(line):
            flush_para(); elements.append({"type": "hr"}); continue

        m = H1_RE.match(line)
        if m: flush_para(); elements.append({"type": "h1", "text": m.group(1)}); continue
        m = H2_RE.match(line)
        if m: flush_para(); elements.append({"type": "h2", "text": m.group(1)}); continue
        m = H3_RE.match(line)
        if m: flush_para(); elements.append({"type": "h3", "text": m.group(1)}); continue
        m = H4_RE.match(line)
        if m: flush_para(); elements.append({"type": "h4", "text": m.group(1)}); continue

        m = BULLET_RE.match(line)
        if m: flush_para(); elements.append({"type": "bullet", "text": m.group(1)}); continue

        m = BLOCKQUOTE_RE.match(line)
        if m: flush_para(); elements.append({"type": "quote", "text": m.group(1)}); continue

        if not line.strip():
            flush_para()
            continue

        para_buf.append(line.strip())

    flush_para()
    return elements


def group_q_triplets(elements):
    """Look for paragraphs that begin with bold '**Q<num>.' and
    concatenate the immediately-following bold '**Answer:**' and
    '**References:**' paragraphs into a single question block dict.
    The bold markers are stripped when reading content for cards."""
    out = []
    i = 0
    q_pat = re.compile(r"^\*\*Q(\d+)\.\s+(.+?)\*\*\s*$")
    a_pat = re.compile(r"^\*\*Answer:\*\*\s*(.*)$", re.DOTALL)
    r_pat = re.compile(r"^\*\*References:\*\*\s*(.*)$", re.DOTALL)
    while i < len(elements):
        e = elements[i]
        if e["type"] == "para":
            m = q_pat.match(e["text"])
            if m:
                qnum, qtext = m.group(1), m.group(2)
                answer = ""
                refs = ""
                j = i + 1
                while j < len(elements):
                    nx = elements[j]
                    if nx["type"] == "para":
                        ma = a_pat.match(nx["text"])
                        if ma:
                            answer = ma.group(1).strip()
                            j += 1
                            continue
                        mr = r_pat.match(nx["text"])
                        if mr:
                            refs = mr.group(1).strip()
                            j += 1
                            continue
                    break
                out.append({"type": "qa", "qnum": qnum, "q": qtext,
                           "a": answer, "refs": refs})
                i = j
                continue
        out.append(e)
        i += 1
    return out


def build_flowables(elements):
    flow = []
    for e in elements:
        t = e["type"]
        if t == "h1":
            flow.append(Paragraph(md(e["text"]), st_h1))
        elif t == "h2":
            flow.append(Paragraph(md(e["text"]), st_h2))
        elif t == "h3":
            flow.append(Paragraph(md(e["text"]), st_h3))
        elif t == "h4":
            flow.append(Paragraph(md(e["text"]), st_h3))
        elif t == "para":
            flow.append(Paragraph(md(e["text"]), st_body))
        elif t == "bullet":
            flow.append(Paragraph("\u2022 " + md(e["text"]), st_bullet))
        elif t == "quote":
            flow.append(Paragraph("<i>" + md(e["text"]) + "</i>", st_bq))
        elif t == "code":
            flow.append(Preformatted(e["text"], st_code))
        elif t == "hr":
            flow.append(HR())
        elif t == "qa":
            qf = question_card(e["qnum"], e["q"])
            af = answer_card(e["a"]) if e["a"] else []
            rf = references_card(e["refs"]) if e["refs"] else []
            flow.append(KeepTogether(qf + af + rf))
    return flow


def page_decorator(canv, doc):
    canv.saveState()
    canv.setFont("Helvetica-Bold", 8.5)
    canv.setFillColor(NAVY)
    canv.drawString(2 * cm, A4[1] - 1.0 * cm, "GeoWatch AI - Interview Question Bank")
    canv.setFont("Helvetica", 8)
    canv.setFillColor(MGREY)
    canv.drawString(2 * cm, 1.0 * cm, "150+ questions tied to actual codebase")
    canv.drawRightString(A4[0] - 2 * cm, 1.0 * cm, f"Page {doc.page}")
    canv.setStrokeColor(LGREY)
    canv.setLineWidth(0.4)
    canv.line(2 * cm, 1.4 * cm, A4[0] - 2 * cm, 1.4 * cm)
    canv.line(2 * cm, A4[1] - 1.4 * cm, A4[0] - 2 * cm, A4[1] - 1.4 * cm)
    canv.restoreState()


def main():
    raw = SRC.read_text(encoding="utf-8")
    elems = parse_markdown(raw)
    elems = group_q_triplets(elems)
    flow = build_flowables(elems)

    doc = SimpleDocTemplate(
        str(DST),
        pagesize=A4,
        leftMargin=2.0 * cm, rightMargin=2.0 * cm,
        topMargin=1.7 * cm, bottomMargin=1.6 * cm,
        title="GeoWatch AI - Interview Question Bank",
        author="opencode",
    )
    doc.build(flow, onFirstPage=page_decorator, onLaterPages=page_decorator)
    size_kb = DST.stat().st_size // 1024
    print(f"OK -> {DST}  ({size_kb} KB)")


if __name__ == "__main__":
    main()
