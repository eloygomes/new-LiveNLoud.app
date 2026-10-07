#!/usr/bin/env python3
"""Extract the compact preset dataset from the scanned drum-pattern book.

Dependencies are intentionally tooling-only: pymupdf, opencv-python and numpy.
The application consumes the generated JSON and never ships these packages.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import cv2
import numpy as np
import pymupdf

ROWS = ["AC", "CY", "CH", "OH", "HT", "MT", "SD", "RS", "LT", "CPS", "CB", "BD"]
FLAM_OVERRIDES = {
    # Explicit F marks confirmed visually on PDF page 96 / book page 95.
    "ending-ending-02": {"MT": [4], "SD": [0]},
}


def page_plan():
    plan = {}

    def pages(first, last, category, kind, start=1):
        number = start
        for page in range(first, last + 1):
            plan[page] = [
                {"category": category, "kind": kind, "number": number + offset}
                for offset in range(3)
            ]
            number += 3

    pages(8, 10, "Afro-Cuban", "groove")
    pages(11, 12, "Afro-Cuban", "break")
    pages(13, 14, "Blues", "groove")
    pages(15, 15, "Blues", "break")
    pages(16, 16, "Boogie", "groove")
    pages(17, 17, "Boogie", "break")
    pages(18, 19, "Bossa Nova", "groove")
    pages(20, 20, "Bossa Nova", "break")
    pages(21, 21, "Cha Cha", "groove")
    pages(22, 22, "Cha Cha", "break")
    pages(23, 26, "Disco", "groove")
    pages(27, 29, "Disco", "break")
    pages(30, 34, "Funk", "groove")
    pages(35, 39, "Funk", "break")
    pages(40, 41, "Jazz", "groove")
    pages(42, 42, "Jazz", "break")
    plan[43] = [
        {"category": "March", "kind": "groove", "number": 1},
        {"category": "March", "kind": "groove", "number": 2},
        {"category": "Tango", "kind": "groove", "number": 1},
    ]
    pages(44, 44, "March & Tango", "break")
    plan[45] = [
        {"category": "Paso Doble", "kind": "groove", "number": 1},
        {"category": "Paso Doble", "kind": "groove", "number": 2},
        {"category": "Charleston", "kind": "groove", "number": 1},
    ]
    pages(46, 46, "Paso Doble & Charleston", "break")
    pages(47, 50, "Pop", "groove")
    pages(51, 52, "Pop", "break")
    pages(53, 56, "Reggae", "groove")
    pages(57, 59, "Reggae", "break")
    pages(60, 64, "Rock", "groove")
    pages(65, 68, "Rock", "break")
    pages(69, 72, "Rhythm and Blues", "groove")
    pages(73, 74, "Rhythm and Blues", "break")
    pages(75, 76, "Samba", "groove")
    pages(77, 77, "Samba", "break")
    pages(78, 79, "Shuffle", "groove")
    pages(80, 80, "Shuffle", "break")
    pages(81, 81, "Ska", "groove")
    pages(82, 82, "Ska", "break")
    pages(83, 86, "Slow", "groove")
    pages(87, 88, "Slow", "break")
    pages(89, 90, "Swing", "groove")
    pages(91, 91, "Swing", "break")
    pages(92, 92, "Twist", "groove")
    pages(93, 93, "Twist", "break")
    pages(94, 94, "Waltz", "groove")
    pages(95, 95, "Waltz", "break")
    pages(96, 96, "Ending", "ending")
    return plan


def slug(value):
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def clusters(values, tolerance=4):
    result = []
    for value in sorted(values):
        if not result or value - result[-1][-1] > tolerance:
            result.append([value])
        else:
            result[-1].append(value)
    return [int(round(sum(group) / len(group))) for group in result]


def find_grids(gray):
    binary = cv2.threshold(gray, 160, 255, cv2.THRESH_BINARY_INV)[1]
    horizontal = cv2.morphologyEx(
        binary, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (20, 1))
    )
    vertical = cv2.morphologyEx(
        binary, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, 10))
    )
    grid_ink = cv2.bitwise_or(horizontal, vertical)
    contours, _ = cv2.findContours(grid_ink, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes = []
    for contour in contours:
        x, y, width, height = cv2.boundingRect(contour)
        if width > gray.shape[1] * 0.34 and 170 < height < 310:
            boxes.append((x, y, width, height))
    boxes = sorted(boxes, key=lambda box: box[1])[:3]
    if len(boxes) == 2:
        first, second = boxes
        if first[1] > 450:
            boxes.insert(0, (first[0], max(120, first[1] - 395), first[2], first[3]))
        elif second[1] < 900:
            boxes.append((second[0], second[1] + 395, second[2], second[3]))
    return boxes


def vertical_boundaries(gray, top, bottom):
    edges = cv2.Canny(gray[top:bottom + 1], 45, 145)
    lines = cv2.HoughLinesP(edges, 1, np.pi / 180, 65, minLineLength=max(80, bottom - top - 35), maxLineGap=16)
    xs = []
    for x1, y1, x2, y2 in (lines.reshape(-1, 4) if lines is not None else []):
        if abs(x1 - x2) <= 3 and abs(y2 - y1) > (bottom - top) * 0.55:
            xs.append(int(round((x1 + x2) / 2)))
    xs = clusters(xs, 4)
    xs = [x for x in xs if 180 < x < gray.shape[1] - 40]
    for expected in (17, 13):
        for start in range(max(1, len(xs) - expected + 1)):
            group = xs[start:start + expected]
            if len(group) != expected:
                continue
            gaps = np.diff(group)
            if 20 <= np.median(gaps) <= 48 and max(abs(gaps - np.median(gaps))) <= 8:
                return group
    raise ValueError(f"Could not resolve vertical grid lines: {xs}")


def extract_grid(gray, box, steps):
    left, top, width, height = box
    right, bottom = left + width - 1, top + height - 1
    hits = {}
    for row_index, row in enumerate(ROWS):
        active = []
        y1 = round(top + row_index * height / len(ROWS))
        y2 = round(top + (row_index + 1) * height / len(ROWS))
        for step in range(steps):
            x1 = round(left + step * width / steps)
            x2 = round(left + (step + 1) * width / steps)
            inset_x = max(2, int((x2 - x1) * 0.13))
            inset_y = max(2, int((y2 - y1) * 0.16))
            cell = gray[y1 + inset_y:y2 - inset_y, x1 + inset_x:x2 - inset_x]
            dark_ratio = float(np.mean(cell < 105)) if cell.size else 0
            if dark_ratio > 0.42:
                active.append(step)
        if active:
            hits[row] = active
    return steps, hits


def main(source, output):
    document = pymupdf.open(source)
    plan = page_plan()
    presets = []
    failures = []
    for page_number, descriptors in plan.items():
        page = document[page_number - 1]
        pixmap = page.get_pixmap(matrix=pymupdf.Matrix(1.5, 1.5), alpha=False)
        image = np.frombuffer(pixmap.samples, dtype=np.uint8).reshape(pixmap.height, pixmap.width, pixmap.n)
        gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
        grids = find_grids(gray)
        if len(grids) != 3:
            failures.append(f"page {page_number}: expected 3 grids, found {len(grids)}")
            continue
        for descriptor, grid in zip(descriptors, grids):
            try:
                step_count = 12 if descriptor["category"] in {"Blues", "Jazz", "Shuffle", "Swing", "Waltz"} else 16
                step_count, source_hits = step_count, extract_grid(gray, grid, step_count)[1]
            except ValueError as error:
                failures.append(f"page {page_number} pattern {descriptor['number']}: {error}")
                continue
            category = descriptor["category"]
            kind = descriptor["kind"]
            number = descriptor["number"]
            suffix = "" if kind == "groove" else f"-{kind}"
            preset_id = f"{slug(category)}{suffix}-{number:02d}"
            presets.append({
                "id": preset_id,
                "name": f"Ending {number}" if kind == "ending" else (f"{category} {kind.title()} {number}" if kind != "groove" else f"{category} {number}"),
                "category": category,
                "type": kind,
                "timeSignature": "3/4" if category == "Waltz" else "4/4",
                "stepCount": step_count,
                "resolution": "8t" if step_count == 12 and category != "Waltz" else "16n",
                "source": {"pdfPage": page_number, "bookPage": page_number - 1, "pattern": number},
                "hits": {key: value for key, value in source_hits.items() if key != "AC"},
                "accents": source_hits.get("AC", []),
                "flams": FLAM_OVERRIDES.get(preset_id, {}),
            })
    ids = [preset["id"] for preset in presets]
    if len(ids) != len(set(ids)):
        failures.append("duplicate IDs detected")
    expected = sum(len(value) for value in plan.values())
    if len(presets) != expected:
        failures.append(f"expected {expected} presets, extracted {len(presets)}")
    if failures:
        raise SystemExit("\n".join(failures))
    Path(output).write_text(json.dumps({"version": 1, "source": "260-drum-machine-patterns.pdf", "presets": presets}, separators=(",", ":")))
    print(f"Extracted {len(presets)} presets to {output}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("Usage: extract_drum_pattern_grids.py SOURCE.pdf OUTPUT.json")
    main(sys.argv[1], sys.argv[2])
