"""Generate the TEMPORARY placeholder art the client has not supplied yet.

Everything written here is a stand-in drawn to match the client's line style
(ocean-blue rounded lines, coral accents). Replace any file in
public/assets/temp/ with final artwork of the same name and the game picks it
up unchanged.

usage (from the project root):  .tools/venv/bin/python -I tools/make_temp_art.py
"""
import math
import os
import random

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "assets", "temp")

BLUE = "#2478be"
CORAL = "#ef8454"
SKY = "#a7dcf7"
WHITE = "#ffffff"
YELLOW = "#fff8a5"
PLAQUE = "#f4d35e"
PLAQUE_DARK = "#d9a441"

# All face parts share one box so they can be stacked at the same position.
# Origin = midpoint between the eyes; the eyes sit at x = -20 / +20.
FACE_VB = "-60 -50 120 100"
LW = 8.5  # line weight in face units


def svg(viewbox, body, w=None, h=None):
    x, y, vw, vh = [float(v) for v in viewbox.split()]
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s" width="%g" height="%g">%s</svg>'
        % (viewbox, w or vw, h or vh, body)
    )


def stroke(d, colour=BLUE, width=LW, fill="none"):
    return (
        '<path d="%s" fill="%s" stroke="%s" stroke-width="%g" stroke-linecap="round" stroke-linejoin="round"/>'
        % (d, fill, colour, width)
    )


def both(d_left):
    """Mirror a left-eye path description onto the right eye (x -> -x)."""
    return d_left, mirror(d_left)


def mirror(d):
    out = []
    tokens = d.replace(",", " ").split()
    expect_x = False
    for tok in tokens:
        if tok[0].isalpha() and len(tok) == 1:
            out.append(tok)
            expect_x = True
            continue
        if tok[0].isalpha():
            cmd, num = tok[0], tok[1:]
            out.append(cmd + ("%g" % -float(num)))
            expect_x = False
            continue
        out.append("%g" % (-float(tok) if expect_x else float(tok)))
        expect_x = not expect_x
    return " ".join(out)


def face(name, body):
    write(os.path.join("face", name + ".svg"), svg(FACE_VB, body))


def write(rel, text):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(text)


def make_faces():
    # --- eyes -----------------------------------------------------------
    left, right = both("M -31 -3 Q -20 8 -9 -3")
    face("eyes_closed", stroke(left) + stroke(right))

    left, right = both("M -31 5 Q -20 -11 -9 5")
    face("eyes_happy", stroke(left) + stroke(right))

    left, right = both("M -30 -9 L -12 0 L -30 9")
    face("eyes_squeeze", stroke(left) + stroke(right))

    lid_l, lid_r = both("M -32 -2 L -8 -2")
    half = '<path d="M -29 0 A 9 9 0 0 0 -11 0 Z" fill="%s"/><path d="M 11 0 A 9 9 0 0 0 29 0 Z" fill="%s"/>' % (BLUE, BLUE)
    face("eyes_half", half + stroke(lid_l) + stroke(lid_r))

    dots = '<circle cx="-20" cy="0" r="10.5" fill="%s"/><circle cx="20" cy="0" r="10.5" fill="%s"/>' % (BLUE, BLUE)
    face("eyes_dot", dots)

    wide = (
        '<circle cx="-20" cy="0" r="12.5" fill="%s"/><circle cx="20" cy="0" r="12.5" fill="%s"/>'
        '<circle cx="-16" cy="-4" r="4" fill="%s"/><circle cx="24" cy="-4" r="4" fill="%s"/>'
    ) % (BLUE, BLUE, WHITE, WHITE)
    face("eyes_wide", wide)

    # --- brows ----------------------------------------------------------
    left, right = both("M -34 -17 L -11 -26")
    face("brows_sad", stroke(left, width=7) + stroke(right, width=7))
    left, right = both("M -34 -28 L -10 -17")
    face("brows_angry", stroke(left, width=7.5) + stroke(right, width=7.5))

    # --- mouths (centre around y = 26) -----------------------------------
    face("mouth_smile", stroke("M -13 21 Q 0 36 13 21"))
    face(
        "mouth_open",
        stroke("M -16 19 Q 0 15 16 19 Q 15 41 0 42 Q -15 41 -16 19 Z", fill=CORAL, width=6.5),
    )
    face("mouth_frown", stroke("M -12 33 Q 0 20 12 33"))
    face("mouth_pout", stroke("M -8 31 Q 0 23 8 31", width=9))
    face("mouth_wavy", stroke("M -17 27 Q -11.5 20 -6 27 T 5 27 T 16 27"))
    face("mouth_o", '<ellipse cx="0" cy="28" rx="5.5" ry="6.5" fill="%s" stroke="%s" stroke-width="6"/>' % (CORAL, BLUE))
    face("mouth_chew_a", stroke("M -10 25 Q 0 32 10 25"))
    face("mouth_chew_b", '<ellipse cx="0" cy="28" rx="9" ry="7" fill="%s" stroke="%s" stroke-width="6"/>' % (CORAL, BLUE))

    # --- extras -----------------------------------------------------------
    face("blush", '<circle cx="-36" cy="15" r="7.5" fill="%s"/><circle cx="36" cy="15" r="7.5" fill="%s"/>' % (CORAL, CORAL))
    face(
        "tear",
        '<path d="M -25 12 Q -33 26 -25 31 Q -17 26 -25 12 Z" fill="%s" stroke="%s" stroke-width="4" stroke-linejoin="round"/>'
        % (SKY, BLUE),
    )
    face(
        "sweat",
        '<path d="M 44 -30 Q 35 -14 44 -9 Q 53 -14 44 -30 Z" fill="%s" stroke="%s" stroke-width="4" stroke-linejoin="round"/>'
        % (SKY, BLUE),
    )
    vein = "M -9 -3 Q -3 -3 -3 -9 M 3 -9 Q 3 -3 9 -3 M 9 3 Q 3 3 3 9 M -3 9 Q -3 3 -9 3"
    face("anger", '<g transform="translate(42 -32)">%s</g>' % stroke(vein, colour=CORAL, width=5))


def make_fx():
    heart = "M 0 14 C -26 -4 -16 -24 0 -10 C 16 -24 26 -4 0 14 Z"
    write("fx/heart.svg", svg("-28 -28 56 50", stroke(heart, colour=BLUE, width=4, fill=CORAL)))

    z = "M -12 -14 L 12 -14 L -12 14 L 12 14"
    write("fx/zzz.svg", svg("-20 -22 40 44", stroke(z, width=7)))

    write(
        "fx/crumb.svg",
        svg("-10 -10 20 20", '<path d="M -6 -2 L -1 -7 L 6 -3 L 5 5 L -3 6 Z" fill="#c98b4a" stroke="%s" stroke-width="2.5" stroke-linejoin="round"/>' % BLUE),
    )
    write(
        "fx/drop.svg",
        svg("-12 -16 24 32", '<path d="M 0 -12 Q -10 4 0 10 Q 10 4 0 -12 Z" fill="%s" stroke="%s" stroke-width="3" stroke-linejoin="round"/>' % (SKY, BLUE)),
    )
    write(
        "fx/foam.svg",
        svg("-16 -16 32 32", '<circle cx="0" cy="0" r="11" fill="%s" stroke="%s" stroke-width="3.5"/><circle cx="-4" cy="-4" r="2.6" fill="%s"/>' % (WHITE, SKY, SKY)),
    )
    write("fx/dot.svg", svg("-8 -8 16 16", '<circle cx="0" cy="0" r="6" fill="%s"/>' % WHITE))
    write(
        "fx/coin.svg",
        svg(
            "-22 -22 44 44",
            '<circle cx="0" cy="0" r="18" fill="%s" stroke="%s" stroke-width="4.5"/>'
            '<path d="M 0 -9 L 2.6 -2.6 L 9 0 L 2.6 2.6 L 0 9 L -2.6 2.6 L -9 0 L -2.6 -2.6 Z" fill="%s"/>' % (PLAQUE, BLUE, WHITE),
        ),
    )


def blob_path(rng, r, wobble, points=9):
    """A soft, closed, slightly irregular blob."""
    pts = []
    for i in range(points):
        a = 2 * math.pi * i / points
        rr = r * (1 + rng.uniform(-wobble, wobble))
        pts.append((math.cos(a) * rr, math.sin(a) * rr))
    d = []
    n = len(pts)
    for i in range(n):
        p0, p1 = pts[i], pts[(i + 1) % n]
        mid = ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)
        if i == 0:
            prev = pts[-1]
            start = ((prev[0] + p0[0]) / 2, (prev[1] + p0[1]) / 2)
            d.append("M %.1f %.1f" % start)
        d.append("Q %.1f %.1f %.1f %.1f" % (p0[0], p0[1], mid[0], mid[1]))
    d.append("Z")
    return " ".join(d)


def make_plaque():
    rng = random.Random(7)
    for n in range(1, 5):
        r = 30
        body = stroke(blob_path(rng, r, 0.22), colour=PLAQUE_DARK, width=4, fill=PLAQUE)
        for _ in range(4):
            a = rng.uniform(0, 2 * math.pi)
            rad = rng.uniform(0, r * 0.55)
            body += '<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>' % (math.cos(a) * rad, math.sin(a) * rad, rng.uniform(2.2, 4), PLAQUE_DARK)
        write("plaque/plaque_%d.svg" % n, svg("-44 -44 88 88", body))
    # food bits that get stuck between teeth
    for n, colour in enumerate(("#8bbf6a", "#c98b4a", "#e86a6a"), start=1):
        body = stroke(blob_path(rng, 13, 0.3, points=6), colour=BLUE, width=3, fill=colour)
        write("plaque/bit_%d.svg" % n, svg("-22 -22 44 44", body))


def make_props():
    # Toothbrush, drawn pointing left: bristles at the left end facing down.
    # Chunky on purpose, so a child's finger does not hide it. Origin (0,0)
    # sits in the middle of the bristles so it follows the finger; the game
    # reads that point as (62/248, 62/88) of the picture (BrushScene.ts).
    bristles = "".join(
        '<rect x="%g" y="-20" width="14" height="38" rx="6" fill="%s" stroke="%s" stroke-width="5"/>' % (x, SKY, BLUE)
        for x in (-42, -25, -8, 9, 26)
    )
    handle = '<rect x="-54" y="-54" width="232" height="36" rx="18" fill="%s" stroke="%s" stroke-width="7"/>' % (WHITE, BLUE)
    stripe = stroke("M 102 -36 L 150 -36", colour=CORAL, width=10)
    body = bristles + handle + stripe
    write("props/toothbrush.svg", svg("-62 -62 248 88", body))

    # Little "I'm out" door sign
    sign = (
        '<rect x="-46" y="-26" width="92" height="52" rx="12" fill="%s" stroke="%s" stroke-width="5"/>'
        '<path d="M -20 -26 L 0 -44 L 20 -26" fill="none" stroke="%s" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
    ) % (YELLOW, BLUE, BLUE)
    write("props/sign.svg", svg("-52 -50 104 82", sign))


def main():
    make_faces()
    make_fx()
    make_plaque()
    make_props()
    n = sum(len(files) for _, _, files in os.walk(OUT))
    print("wrote %d temporary svg files under public/assets/temp" % n)


if __name__ == "__main__":
    main()
