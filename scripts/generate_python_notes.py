import json
import re
import html
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Preformatted,
    PageBreak, KeepTogether, HRFlowable
)

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "python.json"
OUTPUT = ROOT / "assets" / "notes"
OUTPUT.mkdir(parents=True, exist_ok=True)

course = json.loads(DATA.read_text(encoding="utf-8"))["course"]
chapters = course["chapters"]

NAVY = colors.HexColor("#101B2B")
GREEN = colors.HexColor("#35D39A")
TEXT = colors.HexColor("#263548")
MUTED = colors.HexColor("#64748B")
LIGHT = colors.HexColor("#F1F5F9")
CODE_BG = colors.HexColor("#101B2B")

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(
    name="CoverTitle", parent=styles["Title"],
    fontName="Helvetica-Bold", fontSize=27, leading=34,
    textColor=NAVY, alignment=TA_CENTER, spaceAfter=12
))
styles.add(ParagraphStyle(
    name="CoverSub", parent=styles["Normal"],
    fontSize=12, leading=18, textColor=MUTED,
    alignment=TA_CENTER
))
styles.add(ParagraphStyle(
    name="ChapterTitle", parent=styles["Heading1"],
    fontName="Helvetica-Bold", fontSize=19, leading=25,
    textColor=NAVY, spaceBefore=12, spaceAfter=12
))
styles.add(ParagraphStyle(
    name="LessonTitle", parent=styles["Heading2"],
    fontName="Helvetica-Bold", fontSize=14, leading=19,
    textColor=GREEN, spaceBefore=14, spaceAfter=8
))
styles.add(ParagraphStyle(
    name="SectionTitle", parent=styles["Heading3"],
    fontName="Helvetica-Bold", fontSize=11, leading=15,
    textColor=NAVY, spaceBefore=10, spaceAfter=5
))
styles.add(ParagraphStyle(
    name="BodyTextCustom", parent=styles["BodyText"],
    fontName="Helvetica", fontSize=9.5, leading=15,
    textColor=TEXT, spaceAfter=6
))
styles.add(ParagraphStyle(
    name="SmallMuted", parent=styles["Normal"],
    fontSize=8, leading=12, textColor=MUTED
))
styles.add(ParagraphStyle(
    name="PracticeTitle", parent=styles["Heading3"],
    fontName="Helvetica-Bold", fontSize=10,
    textColor=NAVY, spaceBefore=10, spaceAfter=5
))

def safe_text(value):
    value = str(value)
    value = value.replace("\u2018", "'").replace("\u2019", "'")
    value = value.replace("\u201c", '"').replace("\u201d", '"')
    value = value.replace("\u2013", "-").replace("\u2014", "-")
    return value

def para(value, style="BodyTextCustom"):
    return Paragraph(html.escape(safe_text(value)), styles[style])

def make_cover(story, chapter=None):
    story.append(Spacer(1, 38 * mm))
    story.append(Paragraph("ANVESAR", styles["CoverSub"]))
    story.append(Spacer(1, 12 * mm))
    story.append(Paragraph("Python Programming", styles["CoverTitle"]))
    story.append(Spacer(1, 4 * mm))

    if chapter:
        story.append(Paragraph(
            html.escape(safe_text(chapter["title"])),
            styles["ChapterTitle"]
        ))
        subtitle = "Chapter-wise learning notes"
    else:
        story.append(Paragraph("Complete Course Notes", styles["CoverTitle"]))
        subtitle = "Beginner to Advanced | 24 Chapters"

    story.append(Spacer(1, 5 * mm))
    story.append(Paragraph(subtitle, styles["CoverSub"]))
    story.append(Spacer(1, 12 * mm))
    story.append(HRFlowable(
        width="45%", thickness=2, color=GREEN,
        hAlign="CENTER", spaceBefore=5, spaceAfter=15
    ))
    story.append(Paragraph(
        "Learn. Build. Grow.", styles["CoverSub"]
    ))
    story.append(Spacer(1, 8 * mm))
    story.append(Paragraph(
        "Free educational notes generated from the ANVESAR Python course.",
        styles["CoverSub"]
    ))
    story.append(PageBreak())

def add_code(story, code, label):
    story.append(Spacer(1, 3))
    story.append(Paragraph(
        f"<b>{html.escape(label)}</b>", styles["SmallMuted"]
    ))
    story.append(Spacer(1, 3))
    story.append(Preformatted(
        safe_text(code),
        ParagraphStyle(
            name="CodeBlock",
            fontName="Courier",
            fontSize=8,
            leading=11,
            textColor=colors.HexColor("#E2E8F0"),
            backColor=CODE_BG,
            borderColor=CODE_BG,
            borderWidth=1,
            borderPadding=9,
            spaceBefore=2,
            spaceAfter=8
        )
    ))

def build_chapter_content(chapter, chapter_number):
    story = []
    story.append(Paragraph(
        f"Chapter {chapter_number}: {html.escape(safe_text(chapter['title']))}",
        styles["ChapterTitle"]
    ))

    for lesson_number, lesson in enumerate(chapter.get("lessons", []), 1):
        story.append(Paragraph(
            f"Lesson {lesson_number}: {html.escape(safe_text(lesson['title']))}",
            styles["LessonTitle"]
        ))

        for section in lesson.get("sections", []):
            story.append(para(section.get("heading", ""), "SectionTitle"))

            for item in section.get("content", []):
                story.append(para(item))

            if section.get("code"):
                add_code(story, section["code"], "Python Code")

            if section.get("output"):
                add_code(story, section["output"], "Expected Output")

        questions = lesson.get("practice", [])
        if questions:
            story.append(Paragraph(
                "Practice Questions", styles["PracticeTitle"]
            ))
            for index, question in enumerate(questions, 1):
                story.append(para(f"{index}. {question}"))

        story.append(Spacer(1, 8))
        story.append(HRFlowable(
            width="100%", thickness=0.5,
            color=colors.HexColor("#CBD5E1"),
            spaceBefore=3, spaceAfter=5
        ))

    return story

def footer(canvas, doc):
    canvas.saveState()
    width, _ = A4
    canvas.setStrokeColor(colors.HexColor("#CBD5E1"))
    canvas.setLineWidth(0.5)
    canvas.line(18 * mm, 15 * mm, width - 18 * mm, 15 * mm)
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(MUTED)
    canvas.drawString(18 * mm, 10 * mm, "ANVESAR | Free Python Notes")
    canvas.drawRightString(
        width - 18 * mm, 10 * mm, f"Page {doc.page}"
    )
    canvas.restoreState()

def generate_pdf(path, story, title):
    doc = SimpleDocTemplate(
        str(path), pagesize=A4,
        rightMargin=19 * mm, leftMargin=19 * mm,
        topMargin=18 * mm, bottomMargin=23 * mm,
        title=title, author="ANVESAR",
        subject="Free Python Programming Notes"
    )
    doc.build(story, onFirstPage=footer, onLaterPages=footer)

# Individual chapter PDFs
for number, chapter in enumerate(chapters, 1):
    filename = f"python-chapter-{number:02d}.pdf"
    story = []
    make_cover(story, chapter)
    story.extend(build_chapter_content(chapter, number))
    generate_pdf(
        OUTPUT / filename, story,
        f"Python - Chapter {number}: {chapter['title']}"
    )
    print(f"Generated: {filename}")

# Complete course PDF
complete_story = []
make_cover(complete_story)

for number, chapter in enumerate(chapters, 1):
    if number > 1:
        complete_story.append(PageBreak())
    complete_story.extend(build_chapter_content(chapter, number))

generate_pdf(
    OUTPUT / "python-complete.pdf",
    complete_story,
    "ANVESAR Complete Python Programming Course"
)

print("\nCOMPLETE PDF GENERATED")
print("Chapters:", len(chapters))
print("Lessons:", sum(len(c["lessons"]) for c in chapters))
print("Practice questions:", sum(
    len(l.get("practice", []))
    for c in chapters for l in c["lessons"]
))
print("PDF files:", len(chapters) + 1)
print("Output:", OUTPUT)
