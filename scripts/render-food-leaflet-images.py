"""Render offer-card excerpts from the same PDF used by the food leaflet parser."""
import hashlib
import json
import sys
from pathlib import Path

import fitz


def offer_anchor(row):
    evidence = row["sourceEvidence"]
    x, y = evidence["heading"]
    heading = fitz.Point(x + 4, y + 4)
    price_rect = fitz.Rect(evidence.get("price") or evidence["percentage"])
    badge = (price_rect.tl + price_rect.br) * 0.5
    return heading, badge


def text_box(points):
    heading, badge = points
    return fitz.Rect(min(heading.x, badge.x), min(heading.y, badge.y),
                     max(heading.x, badge.x), max(heading.y, badge.y))


def card_clip(page, own, neighbors, panels):
    bounds = page.rect
    w, h = bounds.width, bounds.height
    containing = [panel for panel in panels if all(point in panel for point in own)]
    possible = [
        panel for panel in containing
        if not any(point in panel for points in neighbors for point in points)
    ]
    if possible:
        return min(possible, key=lambda panel: panel.get_area())

    own_box = text_box(own)
    left = own_box.x0 - .10 * w
    if own_box.x0 > .45 * w and not any(
        text_box(points).x0 < own_box.x0 and text_box(points).y0 < own_box.y1
        and text_box(points).y1 > own_box.y0 for points in neighbors
    ):
        # Some full-width publisher cards lay the product to the left of both
        # its title and badge. Other offer bands still bound the excerpt.
        left = bounds.x0
    crop = fitz.Rect(left, own_box.y0 - .15 * h,
                     own_box.x1 + .44 * w, own_box.y1 + .16 * h) & bounds
    if containing:
        crop &= min(containing, key=lambda panel: panel.get_area())
    for other in neighbors:
        other_box = text_box(other)
        gaps = [
            ((other_box.x0 - own_box.x1) / w, "right"),
            ((own_box.x0 - other_box.x1) / w, "left"),
            ((other_box.y0 - own_box.y1) / h, "bottom"),
            ((own_box.y0 - other_box.y1) / h, "top"),
        ]
        gap, edge = max(gaps)
        if gap <= 0:
            continue
        shares_rows = own_box.y0 - .055 * h <= other_box.y1 and other_box.y0 <= own_box.y1 + .055 * h
        shares_columns = own_box.x0 - .045 * w <= other_box.x1 and other_box.x0 <= own_box.x1 + .045 * w
        if not any(point in crop for point in other):
            if not (shares_rows if edge in ("left", "right") else shares_columns):
                continue
        if edge == "right":
            crop.x1 = min(crop.x1, max(own_box.x1 + 1, other_box.x0 - .019 * w))
        elif edge == "left":
            crop.x0 = max(crop.x0, min(own_box.x0 - 1, own_box.x0 - min(.10 * w, gap * w / 2)))
        elif edge == "bottom":
            crop.y1 = min(crop.y1, max(own_box.y1 + 1, other_box.y0 - .016 * h))
        else:
            crop.y0 = max(crop.y0, min(own_box.y0 - 1, own_box.y0 - min(.15 * h, gap * h / 2)))

    if not all(point in crop for point in own) or any(
        point in crop for points in neighbors for point in points
    ):
        raise ValueError("Offer anchors overlap another offer")
    return crop


def render(pdf_path, rows, edition, output):
    pdf = pdf_path.read_bytes()
    digest = hashlib.sha256(pdf).hexdigest()
    directory = output / digest
    directory.mkdir(parents=True, exist_ok=True)
    by_page = {}
    for row in rows:
        if row["sourceEvidence"]["pdfSha256"] != digest:
            raise ValueError("Offer coordinates refer to a different PDF")
        by_page.setdefault(row["page"], []).append(row)

    paths = {}
    missing = {}
    with fitz.open(stream=pdf, filetype="pdf") as doc:
        for page_number, offers in by_page.items():
            page = doc[page_number - 1]
            w, h = page.rect.width, page.rect.height
            panels = [
                box for drawing in page.get_drawings()
                for item in drawing["items"] if item[0] == "re"
                if .13 * w <= (box := item[1] & page.rect).width <= .65 * w
                and .12 * h <= box.height <= .65 * h
            ]
            anchors = {row["id"]: offer_anchor(row) for row in offers}
            for row in offers:
                offer_id = row["id"]
                try:
                    box = card_clip(page, anchors[offer_id], [
                        points for key, points in anchors.items() if key != offer_id
                    ], panels)
                    if box.width < .10 * w or box.height < .08 * h:
                        raise ValueError("Card excerpt is too small")
                    filename = hashlib.sha256(offer_id.encode()).hexdigest()[:24] + ".jpg"
                    scale = 360 / max(box.width, box.height)
                    pixmap = page.get_pixmap(matrix=fitz.Matrix(scale, scale), clip=box, alpha=False)
                    pixmap.save(directory / filename, jpg_quality=84)
                    paths[offer_id] = f"/food-leaflet-images/{edition}/{digest}/{filename}"
                except (ValueError, KeyError) as error:
                    missing[offer_id] = str(error)
    return {"paths": paths, "missing": missing}


if __name__ == "__main__":
    pdf, data, edition, output = sys.argv[1:]
    print(json.dumps(render(Path(pdf), json.loads(Path(data).read_text())["offers"], edition, Path(output))))
