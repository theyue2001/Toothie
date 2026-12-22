"""Render zoomed, index-labelled crops of chosen shape ranges so that parts
(body, eyes, mouth ...) can be assigned by eye.

usage: python -I tools/art_label.py <pdf> <out_png> <layer> <start-end> [<start-end> ...]

Dev-only helper. Nothing here ships with the game.
"""
import sys

import pymupdf
from PIL import Image, ImageDraw, ImageFont


def main():
    pdf, out_png, layer = sys.argv[1], sys.argv[2], sys.argv[3]
    ranges = [tuple(int(v) for v in a.split("-")) for a in sys.argv[4:]]
    zoom = 7.0
    doc = pymupdf.open(pdf)
    page = doc[0]
    drawings = page.get_drawings()
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 17)
    except Exception:
        font = ImageFont.load_default()

    tiles = []
    for start, end in ranges:
        members = [(i, drawings[i]) for i in range(start, end + 1) if layer in ("*", drawings[i].get("layer"))]
        x0 = min(d["rect"].x0 for _, d in members) - 6
        y0 = min(d["rect"].y0 for _, d in members) - 6
        x1 = max(d["rect"].x1 for _, d in members) + 6
        y1 = max(d["rect"].y1 for _, d in members) + 6
        clip = pymupdf.Rect(x0, y0, x1, y1)
        pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), clip=clip, alpha=False)
        img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        draw = ImageDraw.Draw(img)
        print("== range %d-%d clip=%s" % (start, end, [round(v, 1) for v in (x0, y0, x1, y1)]))
        for i, d in members:
            r = d["rect"]
            cx = ((r.x0 + r.x1) / 2 - x0) * zoom
            cy = ((r.y0 + r.y1) / 2 - y0) * zoom
            big = r.width * r.height > 1500
            if big:
                # body shapes: label at the top-left corner instead of the centre
                cx, cy = (r.x0 - x0) * zoom + 4 + (40 if d.get("fill") == (1.0, 1.0, 1.0) else 0), 4
            txt = str(i)
            col = "#d0006f" if d.get("fill") != (1.0, 1.0, 1.0) else "#007a33"
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)):
                draw.text((cx + dx, cy + dy), txt, fill="white", font=font, anchor=None if big else "mm")
            draw.text((cx, cy), txt, fill=col, font=font, anchor=None if big else "mm")
            fill = d.get("fill")
            hexf = "#%02x%02x%02x" % tuple(int(round(v * 255)) for v in fill) if fill else None
            print(
                "  %3d %s rect=[%.1f %.1f %.1f %.1f] w=%.1f h=%.1f n=%d"
                % (i, hexf, r.x0, r.y0, r.x1, r.y1, r.width, r.height, len(d["items"]))
            )
        tiles.append(img)

    width = sum(t.width for t in tiles) + 10 * (len(tiles) + 1)
    height = max(t.height for t in tiles) + 20
    sheet = Image.new("RGB", (width, height), "white")
    x = 10
    for t in tiles:
        sheet.paste(t, (x, 10))
        x += t.width + 10
    sheet.save(out_png)
    print("sheet", sheet.size)


if __name__ == "__main__":
    main()
