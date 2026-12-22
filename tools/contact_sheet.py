"""Render every SVG under the given folders into one labelled preview image.
usage: python -I tools/contact_sheet.py <out.png> <folder> [<folder> ...]
Dev-only helper."""
import os
import sys

import pymupdf
from PIL import Image, ImageDraw, ImageFont


def render(path, box):
    doc = pymupdf.open(path)
    page = doc[0]
    r = page.rect
    k = min(box / r.width, box / r.height)
    pix = page.get_pixmap(matrix=pymupdf.Matrix(k, k), alpha=True)
    return Image.frombytes("RGBA", (pix.width, pix.height), pix.samples)


def main():
    out, folders = sys.argv[1], sys.argv[2:]
    files = []
    for folder in folders:
        for name in sorted(os.listdir(folder)):
            if name.endswith(".svg"):
                files.append(os.path.join(folder, name))
    box, cols, label_h = 150, 8, 18
    rows = (len(files) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * (box + 10) + 10, rows * (box + label_h + 10) + 10), "#d9e6ee")
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 12)
    except Exception:
        font = ImageFont.load_default()
    for n, path in enumerate(files):
        img = render(path, box)
        x = 10 + (n % cols) * (box + 10)
        y = 10 + (n // cols) * (box + label_h + 10)
        sheet.paste(img, (x + (box - img.width) // 2, y + (box - img.height) // 2), img)
        draw.text((x, y + box + 2), os.path.basename(path)[:-4], fill="#123", font=font)
    sheet.save(out)
    print(out, sheet.size, len(files), "files")


if __name__ == "__main__":
    main()
