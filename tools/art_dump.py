"""Explore a PDF-compatible Illustrator file: list its vector shapes, group them
into clusters (one per drawn character/object) and render a labelled overview.

usage: python -I tools/art_dump.py <pdf> <out_dir> [--zoom N] [--gap PT]

Dev-only helper. Nothing here ships with the game.
"""
import argparse
import json
import os
from collections import Counter

import pymupdf
from PIL import Image, ImageDraw, ImageFont


def hexcol(c):
    if c is None:
        return None
    return "#%02x%02x%02x" % tuple(int(round(max(0.0, min(1.0, v)) * 255)) for v in c)


def load_shapes(page):
    shapes = []
    for i, d in enumerate(page.get_drawings()):
        r = d["rect"]
        shapes.append(
            {
                "i": i,
                "type": d.get("type"),
                "fill": hexcol(d.get("fill")),
                "stroke": hexcol(d.get("color")),
                "width": d.get("width"),
                "even_odd": d.get("even_odd"),
                "layer": d.get("layer"),
                "rect": [round(r.x0, 2), round(r.y0, 2), round(r.x1, 2), round(r.y1, 2)],
                "area": round(abs(r.width * r.height), 1),
                "n": len(d["items"]),
            }
        )
    return shapes


def cluster(shapes, gap):
    """Union-find on bounding boxes that touch or sit within `gap` points."""
    parent = list(range(len(shapes)))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    def near(a, b):
        ax0, ay0, ax1, ay1 = a["rect"]
        bx0, by0, bx1, by1 = b["rect"]
        return not (ax1 + gap < bx0 or bx1 + gap < ax0 or ay1 + gap < by0 or by1 + gap < ay0)

    for a in range(len(shapes)):
        for b in range(a + 1, len(shapes)):
            if near(shapes[a], shapes[b]):
                ra, rb = find(a), find(b)
                if ra != rb:
                    parent[rb] = ra
    groups = {}
    for idx in range(len(shapes)):
        groups.setdefault(find(idx), []).append(idx)
    out = []
    for members in groups.values():
        x0 = min(shapes[m]["rect"][0] for m in members)
        y0 = min(shapes[m]["rect"][1] for m in members)
        x1 = max(shapes[m]["rect"][2] for m in members)
        y1 = max(shapes[m]["rect"][3] for m in members)
        out.append({"members": members, "rect": [x0, y0, x1, y1]})
    # reading order: rows of ~80pt, then left to right
    out.sort(key=lambda c: (round(c["rect"][1] / 80), c["rect"][0]))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("out_dir")
    ap.add_argument("--zoom", type=float, default=3.0)
    ap.add_argument("--gap", type=float, default=0.0)
    ap.add_argument("--layer", default=None, help="only keep shapes on this layer name")
    ap.add_argument("--min-area", type=float, default=0.0)
    args = ap.parse_args()
    os.makedirs(args.out_dir, exist_ok=True)

    doc = pymupdf.open(args.pdf)
    page = doc[0]
    shapes = load_shapes(page)
    print("page", page.rect, "shapes", len(shapes))
    print("types", dict(Counter(s["type"] for s in shapes)))
    print("layers", dict(Counter(s["layer"] for s in shapes)))
    print("fills", Counter(s["fill"] for s in shapes).most_common(12))
    print("strokes", Counter(s["stroke"] for s in shapes).most_common(8))

    keep = [s for s in shapes if (args.layer is None or s["layer"] == args.layer) and s["area"] >= args.min_area]
    clusters = cluster(keep, args.gap)
    print("clusters", len(clusters))

    pix = page.get_pixmap(matrix=pymupdf.Matrix(args.zoom, args.zoom), alpha=False)
    img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", int(11 * args.zoom / 2))
    except Exception:
        font = ImageFont.load_default()
    palette = ["#e6194b", "#3cb44b", "#f58231", "#911eb4", "#008080", "#9a6324", "#800000", "#000075", "#e6007e", "#4363d8"]
    report = []
    for ci, c in enumerate(clusters):
        x0, y0, x1, y1 = [v * args.zoom for v in c["rect"]]
        colr = palette[ci % len(palette)]
        draw.rectangle([x0 - 3, y0 - 3, x1 + 3, y1 + 3], outline=colr, width=2)
        draw.text((x0, y0 - 14 * args.zoom / 2), "C%d" % ci, fill=colr, font=font)
        members = [keep[m] for m in c["members"]]
        report.append(
            {
                "cluster": ci,
                "rect": [round(v, 1) for v in c["rect"]],
                "shapes": [
                    {k: s[k] for k in ("i", "fill", "stroke", "type", "rect", "area", "n", "even_odd")}
                    for s in sorted(members, key=lambda s: s["i"])
                ],
            }
        )
    img.save(os.path.join(args.out_dir, "overview.png"))
    with open(os.path.join(args.out_dir, "clusters.json"), "w") as fh:
        json.dump(report, fh, ensure_ascii=False, indent=1)
    for r in report:
        fills = Counter(s["fill"] for s in r["shapes"])
        print(
            "C%-2d rect=%s n=%d fills=%s idx=%d..%d"
            % (
                r["cluster"],
                r["rect"],
                len(r["shapes"]),
                dict(fills),
                r["shapes"][0]["i"],
                r["shapes"][-1]["i"],
            )
        )


if __name__ == "__main__":
    main()
