#!/usr/bin/env python3
"""Align the Quantrex NCERT textbook catalog with Reprint 2026-27.

Reads the live snapshot already copied into data/ncert/ and the audit CSV.
Does not contact Firebase and does not invent NCERT question text.
"""
from __future__ import annotations

import csv
import json
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "data" / "ncert" / "catalog.json"
BOOKS_DIR = ROOT / "data" / "ncert" / "books"
AUDIT_PATH = ROOT / "scripts" / "ncert_audit_2026_27.csv"
GAPS_JSON = ROOT / "scripts" / "ncert-2026-27-gaps.json"
GAPS_MD = ROOT / "docs" / "ncert-2026-27-alignment.md"

CLASS8_MATHS_P1 = [
    (1, "A Square and A Cube"),
    (2, "Power Play"),
    (3, "A Story of Numbers"),
    (4, "Quadrilaterals"),
    (5, "Number Play"),
    (6, "We Distribute, Yet Things Multiply"),
    (7, "Proportional Reasoning-1"),
]
CLASS8_MATHS_P2 = [
    (1, "Fractions in Disguise"),
    (2, "The Baudhayana-Pythagoras Theorem"),
    (3, "Proportional Reasoning-2"),
    (4, "Exploring Some Geometric Themes"),
    (5, "Tales by Dots and Lines"),
    (6, "Algebra Play"),
    (7, "Area"),
]
CLASS8_SCIENCE = [
    (1, "Exploring the Investigative World of Science"),
    (2, "The Invisible Living World: Beyond Our Naked Eye"),
    (3, "Health: The Ultimate Treasure"),
    (4, "Electricity: Magnetic and Heating Effects"),
    (5, "Exploring Forces"),
    (6, "Pressure, Winds, Storms, and Cyclones"),
    (7, "Particulate Nature of Matter"),
    (8, "Nature of Matter: Elements, Compounds, and Mixtures"),
    (9, "The Amazing World of Solutes, Solvents, and Solutions"),
    (10, "Light: Mirrors and Lenses"),
    (11, "Keeping Time with the Skies"),
    (12, "How Nature Works in Harmony"),
    (13, "Our Home: Earth, a Unique Life Sustaining Planet"),
]


def slug(title: str) -> str:
    s = title.lower()
    s = s.replace("&", " and ")
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def dump_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def relabel_leading_chapter(value, old_num: int, new_num: int):
    if value is None or old_num == new_num:
        return value
    text = str(value)
    old = str(old_num)
    new = str(new_num)
    if text == old:
        return new
    if text.startswith(old + "."):
        return new + text[len(old) :]
    return value


def relabel_tag(tag, old_num: int, new_num: int):
    if not tag or old_num == new_num:
        return tag
    text = str(tag)
    text = re.sub(rf"\bExercise {old_num}\.", f"Exercise {new_num}.", text)
    text = re.sub(rf"\bEx {old_num}\.", f"Ex {new_num}.", text)
    return text


def chapter_file(book_id: str, chapter_id: str, section: str) -> Path:
    return BOOKS_DIR / book_id / f"{chapter_id}__{section}.json"


def write_placeholder_chapter(book_id: str, chapter_id: str, title: str) -> None:
    dump_json(
        chapter_file(book_id, chapter_id, "exercise"),
        {
            "bookId": book_id,
            "chapterId": chapter_id,
            "chapterTitle": title,
            "section": "exercise",
            "count": 0,
            "placeholder": True,
            "placeholderReason": "Current official chapter is not yet on the site. Question text was not copied from NCERT PDFs.",
            "questions": [],
        },
    )


def make_placeholder_chapter(num: int, title: str, unit: str) -> dict:
    return {
        "id": f"ch{num}-{slug(title)}",
        "num": num,
        "title": title,
        "unit": unit,
        "ready": False,
        "placeholder": True,
        "status": "placeholder",
        "exemplarCount": 0,
        "examplesCount": 0,
        "exerciseCount": 0,
        "missingItems": "Entire current chapter absent from the site. Catalog placeholder only.",
    }


def recount_questions(book_id: str, chapter: dict) -> None:
    for section, key in (
        ("exercise", "exerciseCount"),
        ("exemplar", "exemplarCount"),
        ("examples", "examplesCount"),
    ):
        path = chapter_file(book_id, chapter["id"], section)
        if not path.exists():
            if key not in chapter:
                chapter[key] = 0
            continue
        data = load_json(path)
        qs = [
            q
            for q in (data.get("questions") or [])
            if not q.get("removedFromCurrentBook")
        ]
        chapter[key] = len(qs)
        data["count"] = len(data.get("questions") or [])
        dump_json(path, data)


def relabel_exercise_file(book_id: str, chapter_id: str, old_num: int, new_num: int) -> int:
    path = chapter_file(book_id, chapter_id, "exercise")
    if not path.exists() or old_num == new_num:
        return 0
    data = load_json(path)
    changed = 0
    for q in data.get("questions") or []:
        before = (q.get("num"), q.get("tag"))
        q["legacyNum"] = q.get("legacyNum") or q.get("num")
        q["num"] = relabel_leading_chapter(q.get("num"), old_num, new_num)
        q["tag"] = relabel_tag(q.get("tag"), old_num, new_num)
        if (q.get("num"), q.get("tag")) != before:
            changed += 1
    dump_json(path, data)
    return changed


def mark_removed_exercise_question(book_id: str, chapter_id: str, nums: set[str]) -> int:
    path = chapter_file(book_id, chapter_id, "exercise")
    if not path.exists():
        return 0
    data = load_json(path)
    marked = 0
    for q in data.get("questions") or []:
        candidates = {str(q.get("num") or ""), str(q.get("legacyNum") or "")}
        if candidates & nums:
            q["removedFromCurrentBook"] = True
            q["removedReason"] = "Not in the current official textbook exercise."
            marked += 1
    dump_json(path, data)
    return marked


def read_audit():
    with AUDIT_PATH.open(encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def main() -> None:
    catalog = load_json(CATALOG_PATH)
    audit = read_audit()
    books = {b["id"]: b for b in catalog["books"]}

    status_counts = Counter(row["chapter_status"] for row in audit)
    relabelled_questions = 0
    removed_questions = 0
    gaps = []

    # Index site chapters by book + old number.
    chapter_index = {}
    for book in catalog["books"]:
        for ch in book.get("chapters") or []:
            chapter_index[(book["id"], int(ch["num"]))] = ch

    for row in audit:
        status = row["chapter_status"]
        book_id = (row.get("site_book") or "").strip()
        site_ch = (row.get("site_ch") or "").strip()
        official_ch = (row.get("official_ch") or "").strip()
        missing = (row.get("missing_items") or "").strip()
        notes = (row.get("notes") or "").strip()

        if status == "official_current_chapter_missing_on_site":
            gaps.append(
                {
                    "status": status,
                    "class_num": row["class_num"],
                    "subject": row["subject"],
                    "official_book": row["official_book"],
                    "official_ch": official_ch,
                    "official_title": row["official_title"],
                    "action": "placeholder_catalog_entry",
                    "needs": "Official question content. Not copied from NCERT PDFs.",
                }
            )
            continue

        if not book_id or not site_ch:
            continue
        key = (book_id, int(site_ch))
        ch = chapter_index.get(key)
        if not ch:
            gaps.append(
                {
                    "status": status,
                    "site_book": book_id,
                    "site_ch": site_ch,
                    "action": "chapter_not_found_in_snapshot",
                }
            )
            continue

        ch["legacyNum"] = int(site_ch)
        ch["auditStatus"] = status
        if missing:
            ch["missingItems"] = missing
        if notes:
            ch["auditNotes"] = notes

        if status in ("dropped_old_chapter_still_shown", "old_edition_chapter_not_in_current_book"):
            ch["status"] = "removed"
            ch["removedFromCurrentBook"] = True
            ch["ready"] = True
            gaps.append(
                {
                    "status": status,
                    "site_book": book_id,
                    "site_ch": site_ch,
                    "site_title": row["site_title"],
                    "action": "kept_and_marked_removed",
                    "missing_items": missing,
                }
            )
            continue

        if official_ch and official_ch not in ("—", "-", ""):
            new_num = int(official_ch)
            old_num = int(site_ch)
            ch["num"] = new_num
            ch["status"] = "current"
            if new_num != old_num:
                relabelled_questions += relabel_exercise_file(book_id, ch["id"], old_num, new_num)
        else:
            ch["status"] = "current"

        if missing:
            gaps.append(
                {
                    "status": status,
                    "site_book": book_id,
                    "site_ch": site_ch,
                    "official_ch": official_ch,
                    "site_title": row["site_title"],
                    "missing_items": missing,
                    "action": "listed_missing_content",
                    "needs": "Question records are not in the repo snapshot. Official text was not added.",
                }
            )

    # Current official Solutions skips 1.37; site still stores old 2.37.
    if "chemistry-12-p1" in books:
        sol = next((c for c in books["chemistry-12-p1"]["chapters"] if c["id"].startswith("ch2-solutions")), None)
        if sol:
            removed_questions += mark_removed_exercise_question(
                "chemistry-12-p1", sol["id"], {"1.37", "2.37"}
            )

    # Mark previous Class 8 books and add current placeholder books.
    for old_id, replacement in (
        ("maths-8", ["maths-8-p1", "maths-8-p2"]),
        ("science-8", ["science-8-curiosity"]),
    ):
        book = books.get(old_id)
        if not book:
            continue
        book["editionStatus"] = "previous"
        book["status"] = "removed"
        book["currentReplacementIds"] = replacement
        book["title"] = book["title"] + " (previous edition)"
        for ch in book["chapters"]:
            ch["status"] = "removed"
            ch["removedFromCurrentBook"] = True

    def add_book(book_id, title, short, class_num, subject, part, cover, chapters, units):
        if book_id in books:
            return
        catalog["books"].append(
            {
                "id": book_id,
                "title": title,
                "shortTitle": short,
                "classNum": class_num,
                "subject": subject,
                "part": part,
                "cover": cover,
                "accent": "#2563eb" if subject == "Mathematics" else "#0f766e",
                "spineColor": "#1e3a8a" if subject == "Mathematics" else "#134e4a",
                "ready": False,
                "placeholder": True,
                "editionStatus": "current",
                "status": "placeholder",
                "units": units,
                "chapters": chapters,
            }
        )

    p1_chapters = [
        make_placeholder_chapter(n, t, "Ganita Prakash Part I") for n, t in CLASS8_MATHS_P1
    ]
    p2_chapters = [
        make_placeholder_chapter(n, t, "Ganita Prakash Part II") for n, t in CLASS8_MATHS_P2
    ]
    sci_chapters = [
        make_placeholder_chapter(n, t, "Curiosity") for n, t in CLASS8_SCIENCE
    ]
    for ch in p1_chapters:
        write_placeholder_chapter("maths-8-p1", ch["id"], ch["title"])
    for ch in p2_chapters:
        write_placeholder_chapter("maths-8-p2", ch["id"], ch["title"])
    for ch in sci_chapters:
        write_placeholder_chapter("science-8-curiosity", ch["id"], ch["title"])

    add_book(
        "maths-8-p1",
        "Mathematics Class VIII – Ganita Prakash (Part I)",
        "Maths VIII (Pt 1)",
        8,
        "Mathematics",
        "Part I",
        "assets/book-covers/ncert-maths-8.jpg",
        p1_chapters,
        ["Ganita Prakash Part I"],
    )
    add_book(
        "maths-8-p2",
        "Mathematics Class VIII – Ganita Prakash (Part II)",
        "Maths VIII (Pt 2)",
        8,
        "Mathematics",
        "Part II",
        "assets/book-covers/ncert-maths-8.jpg",
        p2_chapters,
        ["Ganita Prakash Part II"],
    )
    add_book(
        "science-8-curiosity",
        "Science Class VIII – Curiosity",
        "Science VIII",
        8,
        "Science",
        "Complete",
        "assets/book-covers/ncert-science-8.jpg",
        sci_chapters,
        ["Curiosity"],
    )

    # Sort current chapters by official number; keep removed chapters after them.
    for book in catalog["books"]:
        current = [c for c in book["chapters"] if c.get("status") != "removed"]
        removed = [c for c in book["chapters"] if c.get("status") == "removed"]
        current.sort(key=lambda c: (int(c.get("num") or 0), c.get("title") or ""))
        removed.sort(key=lambda c: (int(c.get("legacyNum") or c.get("num") or 0), c.get("title") or ""))
        book["chapters"] = current + removed
        book["currentChapterCount"] = len(current)
        book["removedChapterCount"] = len(removed)
        if book.get("editionStatus") != "previous":
            book.setdefault("editionStatus", "current")
        for ch in book["chapters"]:
            if ch.get("placeholder"):
                continue
            recount_questions(book["id"], ch)

    total_chapters = sum(len(b.get("chapters") or []) for b in catalog["books"])
    ready_chapters = sum(
        1
        for b in catalog["books"]
        for c in b.get("chapters") or []
        if c.get("ready") and c.get("status") != "removed"
    )
    total_questions = 0
    for b in catalog["books"]:
        if b.get("editionStatus") == "previous":
            continue
        for c in b.get("chapters") or []:
            if c.get("status") == "removed":
                continue
            total_questions += int(c.get("exerciseCount") or 0)
            total_questions += int(c.get("exemplarCount") or 0)
            total_questions += int(c.get("examplesCount") or 0)

    catalog["version"] = "qxncert12"
    catalog["updatedAt"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    catalog["edition"] = "NCERT Reprint 2026-27"
    catalog["totalBooks"] = len(catalog["books"])
    catalog["totalChapters"] = total_chapters
    catalog["readyChapters"] = ready_chapters
    catalog["totalQuestions"] = total_questions
    catalog["source"] = {
        "kind": "firebase-hosting-static-json",
        "catalog": "data/ncert/catalog.json",
        "chapters": "data/ncert/books/{bookId}/{chapterId}__{section}.json",
        "firestore": False,
        "snapshot": "scripts/ncert-catalog.snapshot-qxncert9.json",
    }
    dump_json(CATALOG_PATH, catalog)

    summary = {
        "audit_rows": len(audit),
        "status_counts": dict(status_counts),
        "relabelled_exercise_questions": relabelled_questions,
        "marked_removed_exercise_questions": removed_questions,
        "placeholder_chapters_added": len(CLASS8_MATHS_P1) + len(CLASS8_MATHS_P2) + len(CLASS8_SCIENCE),
        "books": catalog["totalBooks"],
        "gaps": gaps,
    }
    dump_json(GAPS_JSON, summary)

    lines = [
        "# NCERT catalog alignment — Reprint 2026-27",
        "",
        "This change updates the NCERT Textbook section to the current official chapter lists.",
        "Question text was not copied from NCERT PDFs. Missing items are listed below.",
        "",
        "## Data source",
        "",
        "- Live catalog: `https://www.quantrexacademy.com/data/ncert/catalog.json`",
        "- Live chapters: `data/ncert/books/{bookId}/{chapterId}__{exercise|exemplar|examples}.json`",
        "- UI: `assets/qx-ncert.js` reads those Hosting JSON files. Firestore is not the NCERT textbook store.",
        "- This GitHub `main` snapshot was behind production, so the live Hosting JSON was copied into the repo before alignment.",
        "",
        "## What changed",
        "",
        f"- Audit rows: {len(audit)}",
        f"- Status counts: {dict(status_counts)}",
        f"- Textbook exercise labels renumbered: {relabelled_questions}",
        f"- Exercise questions marked removed from the current book: {removed_questions}",
        f"- Placeholder chapters added for current Class 8 books: {summary['placeholder_chapters_added']}",
        "- Dropped and previous-edition chapters stay in the catalog with `status: removed` and remain openable.",
        "- Exemplar labels were left on the official Exemplar numbering, which still uses the older chapter units.",
        "",
        "## Remaining content gaps",
        "",
        "These items need official question records. They were not invented.",
        "",
    ]
    for gap in gaps:
        if gap.get("action") == "kept_and_marked_removed":
            continue
        title = gap.get("site_title") or gap.get("official_title") or ""
        loc = gap.get("site_book") or gap.get("official_book") or ""
        ch = gap.get("site_ch") or gap.get("official_ch") or ""
        missing = gap.get("missing_items") or gap.get("needs") or ""
        lines.append(f"- `{gap.get('status')}` {loc} ch {ch} {title}: {missing}")
    lines += [
        "",
        "## How to apply later",
        "",
        "Do not run this against production until the owner has verified the preview.",
        "",
        "1. Review this branch locally: `npx serve . -l 3000` then open `/ncert-textbook.html`.",
        "2. After verification, deploy Hosting only. No Firestore migration is required.",
        "3. Suggested Hosting deploy, when the owner asks for it:",
        "   `npx firebase-tools deploy --only hosting --project quantrexacademy-app`",
        "",
    ]
    GAPS_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps({k: summary[k] for k in summary if k != "gaps"}, indent=2))
    print("gaps", len(gaps))


if __name__ == "__main__":
    main()
