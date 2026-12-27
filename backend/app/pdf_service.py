"""PDF export for approved / edited proposals, using ReportLab."""
import io
import os
from datetime import datetime
from xml.sax.saxutils import escape

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)
from reportlab.lib.enums import TA_LEFT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

from . import models

SECTION_TITLES = {
    "executive_summary": "Executive Summary",
    "requirements_summary": "Requirements Summary",
    "proposed_solution": "Proposed Solution",
    "scope": "Scope",
    "deliverables": "Deliverables",
    "technology_stack": "Technology Stack",
    "timeline": "Timeline",
    "pricing": "Pricing",
    "assumptions": "Assumptions",
    "next_steps": "Next Steps",
}

# Built-in Helvetica cannot draw characters like the rupee sign or Cyrillic/Greek (they show as black boxes).
# We bundle DejaVu Sans (free licence) and fall back to Helvetica only if the files are missing.
_FONT_DIR = os.path.join(os.path.dirname(__file__), "fonts")
BASE_FONT, BOLD_FONT, ITALIC_FONT = "Helvetica", "Helvetica-Bold", "Helvetica-Oblique"
try:
    pdfmetrics.registerFont(TTFont("DejaVuSans", os.path.join(_FONT_DIR, "DejaVuSans.ttf")))
    pdfmetrics.registerFont(TTFont("DejaVuSans-Bold", os.path.join(_FONT_DIR, "DejaVuSans-Bold.ttf")))
    pdfmetrics.registerFont(TTFont("DejaVuSans-Oblique", os.path.join(_FONT_DIR, "DejaVuSans-Oblique.ttf")))
    BASE_FONT, BOLD_FONT, ITALIC_FONT = "DejaVuSans", "DejaVuSans-Bold", "DejaVuSans-Oblique"
except Exception:  # pragma: no cover - missing font files
    pass

INK = colors.HexColor("#1C2333")
ACCENT = colors.HexColor("#B8622C")
MUTED = colors.HexColor("#5B6472")


def _styles():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="ProposalTitle", fontName=BOLD_FONT, fontSize=22,
        textColor=INK, spaceAfter=4, leading=26,
    ))
    styles.add(ParagraphStyle(
        name="ProposalSub", fontName=BASE_FONT, fontSize=10.5,
        textColor=MUTED, spaceAfter=14,
    ))
    styles.add(ParagraphStyle(
        name="SectionHeading", fontName=BOLD_FONT, fontSize=13,
        textColor=ACCENT, spaceBefore=16, spaceAfter=6,
    ))
    styles.add(ParagraphStyle(
        name="Body", fontName=BASE_FONT, fontSize=10, leading=15,
        textColor=INK, alignment=TA_LEFT, spaceAfter=4,
    ))
    return styles


def _section_flowables(styles, key: str, text: str):
    flow = [Paragraph(SECTION_TITLES.get(key, key.replace("_", " ").title()), styles["SectionHeading"])]
    if not isinstance(text, str):
        text = "" if text is None else str(text)
    for block in text.split("\n"):
        block = block.strip()
        if not block:
            continue
        block = escape(block)
        flow.append(Paragraph(block, styles["Body"]))
    return flow


def build_proposal_pdf(proposal: models.Proposal, content: dict) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4,
        topMargin=22 * mm, bottomMargin=18 * mm, leftMargin=20 * mm, rightMargin=20 * mm,
        title=proposal.project_title,
    )
    styles = _styles()
    story = []

    story.append(Paragraph(escape(proposal.project_title), styles["ProposalTitle"]))
    story.append(Paragraph(
        f"Prepared for {escape(proposal.client_company or proposal.client_name)} &nbsp;•&nbsp; "
        f"{datetime.utcnow().strftime('%B %d, %Y')}",
        styles["ProposalSub"],
    ))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#DDD6C7")))

    meta_rows = [
        ["Client", proposal.client_name],
        ["Company", proposal.client_company or "-"],
        ["Budget", f"${proposal.budget:,.2f}" if proposal.budget else "To be finalized"],
        ["Timeline", f"{proposal.timeline_weeks} weeks" if proposal.timeline_weeks else "To be finalized"],
    ]
    table = Table(meta_rows, colWidths=[35 * mm, 120 * mm])
    table.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (0, -1), BOLD_FONT),
        ("FONTNAME", (1, 0), (1, -1), BASE_FONT),
        ("FONTSIZE", (0, 0), (-1, -1), 9.5),
        ("TEXTCOLOR", (0, 0), (0, -1), MUTED),
        ("TEXTCOLOR", (1, 0), (1, -1), INK),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    story.append(Spacer(1, 10))
    story.append(table)
    story.append(Spacer(1, 4))

    for key in ["executive_summary", "requirements_summary", "proposed_solution", "scope",
                "deliverables", "technology_stack", "timeline", "pricing", "assumptions", "next_steps"]:
        story.extend(_section_flowables(styles, key, content.get(key, "")))

    story.append(Spacer(1, 16))
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#DDD6C7")))
    story.append(Paragraph(
        "Generated with AI Proposal Writer. This proposal requires human review before it is sent to the client.",
        ParagraphStyle(name="Footer", fontName=ITALIC_FONT, fontSize=8, textColor=MUTED, spaceBefore=6),
    ))

    doc.build(story)
    return buffer.getvalue()
