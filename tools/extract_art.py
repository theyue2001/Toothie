"""Turn the client's original vector artwork into the SVG files the game loads.

Reads   source-assets/client/*.pdf  (PDF-compatible Illustrator files)
        tools/art_map.json          (which shapes make up which asset)
Writes  public/assets/client/chars/<id>.svg      whole characters
        public/assets/client/heroes/<id>_<part>.svg   adoptable characters, split into parts
        public/assets/client/fx/<id>.svg         sparkles, bubbles, props, logo
        src/data/art-manifest.json               sizes and anchor points for the game

Nothing is redrawn: every path is copied from the original file, only moved and
scaled so that each asset has a predictable origin.

usage (from the project root):  .tools/venv/bin/python -I tools/extract_art.py
"""
import json
import os

import pymupdf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "assets", "client")
CANON_H = 200.0  # every character is scaled so its body is this tall
PAD = 12.0  # transparent margin around each asset, in canonical units


def hexcol(c):
    return "#%02x%02x%02x" % tuple(int(round(max(0.0, min(1.0, v)) * 255)) for v in c)


def fmt(v):
    s = "%.2f" % v
    s = s.rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


class Xf:
    """page point -> asset space: (p - origin) * k"""

    def __init__(self, ox, oy, k):
        self.ox, self.oy, self.k = ox, oy, k

    def pt(self, p):
        return ((p.x - self.ox) * self.k, (p.y - self.oy) * self.k)


def path_d(drawing, xf):
    """SVG path data for one PyMuPDF drawing; every sub-path is closed (fills only)."""
    out = []
    cur = None
    open_sub = False

    def move(p):
        nonlocal cur, open_sub
        if open_sub:
            out.append("Z")
        x, y = xf.pt(p)
        out.append("M%s %s" % (fmt(x), fmt(y)))
        open_sub = True

    for item in drawing["items"]:
        kind = item[0]
        if kind == "l":
            p1, p2 = item[1], item[2]
            if cur is None or abs(cur.x - p1.x) > 1e-3 or abs(cur.y - p1.y) > 1e-3:
                move(p1)
            x, y = xf.pt(p2)
            out.append("L%s %s" % (fmt(x), fmt(y)))
            cur = p2
        elif kind == "c":
            p1, p2, p3, p4 = item[1], item[2], item[3], item[4]
            if cur is None or abs(cur.x - p1.x) > 1e-3 or abs(cur.y - p1.y) > 1e-3:
                move(p1)
            a, b = xf.pt(p2)
            c, d = xf.pt(p3)
            e, f = xf.pt(p4)
            out.append("C%s %s %s %s %s %s" % (fmt(a), fmt(b), fmt(c), fmt(d), fmt(e), fmt(f)))
            cur = p4
        elif kind == "re":
            r = item[1]
            move(r.tl)
            for p in (r.tr, r.br, r.bl):
                x, y = xf.pt(p)
                out.append("L%s %s" % (fmt(x), fmt(y)))
            cur = None
        elif kind == "qu":
            q = item[1]
            move(q.ul)
            for p in (q.ur, q.lr, q.ll):
                x, y = xf.pt(p)
                out.append("L%s %s" % (fmt(x), fmt(y)))
            cur = None
    if open_sub:
        out.append("Z")
    return "".join(out)


def svg_doc(drawings, indexes, xf, viewbox):
    vx, vy, vw, vh = viewbox
    parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s %s %s %s" width="%s" height="%s">'
        % (fmt(vx), fmt(vy), fmt(vw), fmt(vh), fmt(vw), fmt(vh))
    ]
    for i in indexes:
        d = drawings[i]
        if d.get("fill") is None:
            continue
        rule = ' fill-rule="evenodd"' if d.get("even_odd") else ""
        parts.append('<path fill="%s"%s d="%s"/>' % (hexcol(d["fill"]), rule, path_d(d, xf)))
    parts.append("</svg>")
    return "".join(parts)


def bbox(drawings, indexes):
    x0 = min(drawings[i]["rect"].x0 for i in indexes)
    y0 = min(drawings[i]["rect"].y0 for i in indexes)
    x1 = max(drawings[i]["rect"].x1 for i in indexes)
    y1 = max(drawings[i]["rect"].y1 for i in indexes)
    return x0, y0, x1, y1


def centre(drawings, indexes, xf):
    x0, y0, x1, y1 = bbox(drawings, indexes)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    return [round((cx - xf.ox) * xf.k, 2), round((cy - xf.oy) * xf.k, 2)]


def size(drawings, indexes, xf):
    x0, y0, x1, y1 = bbox(drawings, indexes)
    return [round((x1 - x0) * xf.k, 2), round((y1 - y0) * xf.k, 2)]


def expand(entry):
    if "shapes" in entry:
        return list(entry["shapes"])
    a, b = entry["range"]
    return list(range(a, b + 1))


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(text)


def feet_frame(drawings, body_indexes, all_indexes):
    """Canonical frame for a character: origin at the bottom-centre of the body,
    body height = CANON_H. Returns (xf, viewbox)."""
    bx0, by0, bx1, by1 = bbox(drawings, body_indexes)
    k = CANON_H / (by1 - by0)
    xf = Xf((bx0 + bx1) / 2, by1, k)
    ax0, ay0, ax1, ay1 = bbox(drawings, all_indexes)
    left = (ax0 - xf.ox) * k
    right = (ax1 - xf.ox) * k
    top = (ay0 - xf.oy) * k
    bottom = (ay1 - xf.oy) * k
    half = max(abs(left), abs(right)) + PAD
    vb = (-half, top - PAD, 2 * half, (bottom - top) + 2 * PAD)
    return xf, vb


def export_characters(cfg, manifest):
    doc = pymupdf.open(os.path.join(ROOT, cfg["pdf"]))
    drawings = doc[0].get_drawings()

    manifest["chars"] = {}
    for ch in cfg["whole"]:
        idx = expand(ch)
        xf, vb = feet_frame(drawings, ch.get("body", idx[:1]), idx)
        write(os.path.join(OUT, "chars", ch["id"] + ".svg"), svg_doc(drawings, idx, xf, vb))
        manifest["chars"][ch["id"]] = {
            "label": ch["label"],
            "file": "assets/client/chars/%s.svg" % ch["id"],
            "w": round(vb[2], 2),
            "h": round(vb[3], 2),
            "ox": round(-vb[0] / vb[2], 4),
            "oy": round(-vb[1] / vb[3], 4),
        }

    manifest["heroes"] = {}
    for hero in cfg["heroes"]:
        all_idx = sorted(i for part in hero["parts"].values() for i in part)
        xf, vb = feet_frame(drawings, hero["body_bbox_of"], all_idx)
        files = {}
        for part, idx in hero["parts"].items():
            name = "%s_%s.svg" % (hero["id"], part)
            write(os.path.join(OUT, "heroes", name), svg_doc(drawings, sorted(idx), xf, vb))
            files[part] = "assets/client/heroes/" + name
        eye_l = centre(drawings, hero["eye_left"], xf)
        eye_r = centre(drawings, hero["eye_right"], xf)
        eye_size = size(drawings, hero["eye_left"], xf)
        body_size = size(drawings, hero["body_bbox_of"], xf)
        manifest["heroes"][hero["id"]] = {
            "source": hero["source"],
            "files": files,
            "w": round(vb[2], 2),
            "h": round(vb[3], 2),
            "ox": round(-vb[0] / vb[2], 4),
            "oy": round(-vb[1] / vb[3], 4),
            "bodyW": body_size[0],
            "bodyH": body_size[1],
            "eyeL": eye_l,
            "eyeR": eye_r,
            "eyeSize": eye_size,
            "mouth": centre(drawings, hero["mouth_of"], xf),
            "mouthSize": size(drawings, hero["mouth_of"], xf),
        }

    export_fx(drawings, cfg["fx"], manifest)


def export_fx(drawings, entries, manifest):
    manifest.setdefault("fx", {})
    for fx in entries:
        idx = expand(fx)
        x0, y0, x1, y1 = bbox(drawings, idx)
        k = 100.0 / max(x1 - x0, y1 - y0)  # longest side = 100 units
        xf = Xf((x0 + x1) / 2, (y0 + y1) / 2, k)
        w, h = (x1 - x0) * k, (y1 - y0) * k
        pad = 4.0
        vb = (-w / 2 - pad, -h / 2 - pad, w + 2 * pad, h + 2 * pad)
        write(os.path.join(OUT, "fx", fx["id"] + ".svg"), svg_doc(drawings, idx, xf, vb))
        manifest["fx"][fx["id"]] = {
            "file": "assets/client/fx/%s.svg" % fx["id"],
            "w": round(vb[2], 2),
            "h": round(vb[3], 2),
        }


def main():
    with open(os.path.join(ROOT, "tools", "art_map.json"), encoding="utf-8") as fh:
        amap = json.load(fh)
    manifest = {"_generated_by": "tools/extract_art.py", "canonH": CANON_H}
    export_characters(amap["characters"], manifest)
    for key in ("brand", "logo"):
        doc = pymupdf.open(os.path.join(ROOT, amap[key]["pdf"]))
        export_fx(doc[0].get_drawings(), amap[key]["fx"], manifest)
    out = os.path.join(ROOT, "src", "data", "art-manifest.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=1)
    n = sum(len(files) for _, _, files in os.walk(OUT))
    print("wrote %d svg files under public/assets/client and src/data/art-manifest.json" % n)
    for hid, h in manifest["heroes"].items():
        print(hid, {k: h[k] for k in ("w", "h", "ox", "oy", "bodyW", "eyeL", "eyeR", "eyeSize", "mouth", "mouthSize")})


if __name__ == "__main__":
    main()
