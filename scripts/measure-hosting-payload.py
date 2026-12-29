#!/usr/bin/env python3
"""Estimate Firebase Hosting upload size from firebase.json ignore rules."""
from __future__ import annotations

import fnmatch
import json
import os
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
IGNORE = json.loads((ROOT / "firebase.json").read_text(encoding="utf-8"))["hosting"]["ignore"]


def ignored(rel: str) -> bool:
    rel = rel.replace("\\", "/")
    name = os.path.basename(rel)
    for pat in IGNORE:
        if fnmatch.fnmatch(rel, pat) or fnmatch.fnmatch(name, pat):
            return True
        if pat.endswith("/**"):
            prefix = pat[:-3]
            if rel == prefix or rel.startswith(prefix + "/"):
                return True
    return False


def main() -> None:
    files = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        if ".git" in Path(dirpath).parts:
            dirnames[:] = []
            continue
        dirnames[:] = [d for d in dirnames if d not in {".git", "node_modules"}]
        for fn in filenames:
            path = Path(dirpath) / fn
            rel = str(path.relative_to(ROOT))
            if ignored(rel):
                continue
            files.append((path.stat().st_size, rel))
    files.sort(reverse=True)
    total = sum(size for size, _ in files)
    print(f"files {len(files)}")
    print(f"bytes {total}")
    print(f"mb {total / 1024 / 1024:.1f}")
    print("largest:")
    for size, rel in files[:15]:
        print(f"  {size / 1024 / 1024:8.2f} MB  {rel}")
    by = defaultdict(int)
    for size, rel in files:
        by[rel.split("/")[0]] += size
    print("by top-level:")
    for name, size in sorted(by.items(), key=lambda kv: -kv[1])[:12]:
        print(f"  {size / 1024 / 1024:8.1f} MB  {name}")


if __name__ == "__main__":
    main()
