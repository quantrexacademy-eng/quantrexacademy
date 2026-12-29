#!/usr/bin/env python3
"""Verify the aligned NCERT catalog against the 2026-27 audit."""
from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = json.loads((ROOT / "data/ncert/catalog.json").read_text(encoding="utf-8"))
AUDIT = list(csv.DictReader((ROOT / "scripts/ncert_audit_2026_27.csv").open(encoding="utf-8")))

errors = []
books = {b["id"]: b for b in CATALOG["books"]}

# Current official numbering for mismatch rows.
for row in AUDIT:
    status = row["chapter_status"]
    book_id = (row.get("site_book") or "").strip()
    site_ch = (row.get("site_ch") or "").strip()
    official_ch = (row.get("official_ch") or "").strip()
    if status == "numbering_mismatch":
        book = books.get(book_id)
        if not book:
            errors.append(f"missing book {book_id}")
            continue
        match = [c for c in book["chapters"] if str(c.get("legacyNum")) == site_ch]
        if not match:
            errors.append(f"{book_id} legacy chapter {site_ch} not found")
            continue
        ch = match[0]
        if str(ch.get("num")) != official_ch:
            errors.append(f"{book_id} {ch['id']} num {ch.get('num')} != official {official_ch}")
        if ch.get("status") == "removed":
            errors.append(f"{book_id} {ch['id']} mismatch chapter marked removed")
        # Exercise labels should use the official chapter number.
        path = ROOT / "data/ncert/books" / book_id / f"{ch['id']}__exercise.json"
        if path.exists():
            data = json.loads(path.read_text(encoding="utf-8"))
            for q in data.get("questions") or []:
                num = str(q.get("num") or "")
                if num.startswith(site_ch + ".") and site_ch != official_ch:
                    errors.append(f"{book_id} {ch['id']} still has old label {num}")
                    break
    elif status in ("dropped_old_chapter_still_shown", "old_edition_chapter_not_in_current_book"):
        book = books.get(book_id)
        if not book:
            errors.append(f"missing book {book_id}")
            continue
        match = [c for c in book["chapters"] if str(c.get("legacyNum") or c.get("num")) == site_ch or str(c.get("num")) == site_ch]
        # previous edition chapters keep original num
        match = [c for c in book["chapters"] if c.get("title") == row["site_title"] or str(c.get("legacyNum")) == site_ch]
        if not match:
            errors.append(f"removed chapter missing from catalog: {book_id} {site_ch} {row['site_title']}")
            continue
        if match[0].get("status") != "removed":
            errors.append(f"{book_id} {row['site_title']} not marked removed")
        # data file must still exist
        ch = match[0]
        exercise = ROOT / "data/ncert/books" / book_id / f"{ch['id']}__exercise.json"
        if not exercise.exists():
            errors.append(f"removed chapter data deleted: {exercise}")

# Class 8 current placeholders
for book_id, expected in (
    ("maths-8-p1", 7),
    ("maths-8-p2", 7),
    ("science-8-curiosity", 13),
):
    book = books.get(book_id)
    if not book:
        errors.append(f"missing current class 8 book {book_id}")
        continue
    if len(book.get("chapters") or []) != expected:
        errors.append(f"{book_id} chapter count {len(book.get('chapters') or [])} != {expected}")
    for ch in book["chapters"]:
        if not ch.get("placeholder"):
            errors.append(f"{book_id} {ch['id']} is not a placeholder")

# Dropped maths 11 chapters remain
maths11 = books["maths-11"]
removed_titles = {c["title"] for c in maths11["chapters"] if c.get("status") == "removed"}
for title in ("Principle of Mathematical Induction", "Mathematical Reasoning"):
    if title not in removed_titles:
        errors.append(f"maths-11 missing removed chapter {title}")

# Solutions dropped question marked, not deleted
sol = json.loads((ROOT / "data/ncert/books/chemistry-12-p1/ch2-solutions__exercise.json").read_text(encoding="utf-8"))
marked = [q for q in sol["questions"] if q.get("removedFromCurrentBook")]
if len(marked) != 1:
    errors.append(f"expected 1 removed Solutions question, found {len(marked)}")

if CATALOG.get("source", {}).get("firestore") is not False:
    errors.append("catalog source should record that Firestore is not the NCERT store")

if errors:
    print("FAIL")
    for e in errors:
        print(" -", e)
    sys.exit(1)

print("PASS", len(AUDIT), "audit rows checked")
print("books", CATALOG["totalBooks"], "chapters", CATALOG["totalChapters"])
