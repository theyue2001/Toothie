"""Build the web fonts from jf open 粉圓 (Huninn).

    .tools/venv/bin/python -I tools/subset_font.py        (or: npm run font)

Writes two files into public/fonts/:

  Huninn-subset.woff2    only the characters the game's own text uses; this is
                         what every player downloads
  Huninn-Regular.woff2   the whole font; the browser fetches it only when a
                         character outside the subset shows up (a typed name)

Run it again whenever text is added or changed, otherwise new characters fall
back to the full font (slower) until the next build.

Font: Huninn v1.003 by justfont, SIL Open Font License 1.1, no Reserved Font
Name (see public/fonts/OFL.txt). Subsetting makes a Modified Version, which the
licence allows; the copyright and licence records stay inside the files.
"""

from __future__ import annotations

import hashlib
import sys
import urllib.request
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / ".tools" / "work" / "font" / "Huninn-Regular.ttf"
SOURCE_URL = "https://github.com/justfont/Huninn/releases/download/v1.003/Huninn-Regular.ttf"
SOURCE_SHA256 = "6f2b79de0ee013f260fc88b4c668969e34fdfe87b7daeecaeeb5ad5a97eb9883"
OUT_DIR = ROOT / "public" / "fonts"

# Files whose text ends up on screen.
TEXT_GLOBS = ["index.html", "src/**/*.ts", "src/**/*.css", "src/**/*.json"]

# Always kept, whether or not the sources mention them: numbers and Latin
# letters (scores, dates, "Lv."), plus the punctuation children's text uses.
ALWAYS = (
    "".join(chr(c) for c in range(0x20, 0x7F))
    + "，。、！？：；「」『』（）《》〈〉…—～·％＋－×÷＝→←↑↓♪★☆♥"
    + "０１２３４５６７８９"
    + "一二三四五六七八九十百千零年月日時分秒點週星期天上下午"
)


def fetch_source() -> None:
    if not SOURCE.exists():
        print(f"downloading {SOURCE_URL}")
        SOURCE.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(SOURCE_URL, timeout=120) as response:  # noqa: S310 (fixed https URL)
            SOURCE.write_bytes(response.read())
    digest = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    if digest != SOURCE_SHA256:
        sys.exit(f"{SOURCE} is not Huninn v1.003 (sha256 {digest}); delete it and run again")


def wanted_characters() -> set[str]:
    chars = set(ALWAYS)
    for pattern in TEXT_GLOBS:
        for path in sorted(ROOT.glob(pattern)):
            chars.update(path.read_text(encoding="utf-8"))
    # control characters are never drawn
    return {c for c in chars if ord(c) >= 0x20 and c not in "\u2028\u2029\ufeff"}


def main() -> None:
    fetch_source()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # recalcTimestamp=False keeps the font's own "last modified" time instead of
    # stamping the current time, so running this again gives identical files.
    font = TTFont(SOURCE, recalcTimestamp=False)
    cmap = font.getBestCmap()
    wanted = wanted_characters()
    have = sorted(c for c in wanted if ord(c) in cmap)
    missing = sorted(c for c in wanted if ord(c) not in cmap)

    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]  # keep the copyright and licence records
    options.name_languages = ["*"]
    options.notdef_outline = True
    options.glyph_names = False
    options.hinting = False
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=[ord(c) for c in have])
    subsetter.subset(font)
    subset_path = OUT_DIR / "Huninn-subset.woff2"
    font.flavor = "woff2"
    font.save(subset_path)

    full = TTFont(SOURCE, recalcTimestamp=False)
    full.flavor = "woff2"
    full_path = OUT_DIR / "Huninn-Regular.woff2"
    full.save(full_path)

    cjk = sum(1 for c in have if ord(c) >= 0x2E80)
    print(f"subset: {len(have)} characters ({cjk} CJK) -> {subset_path.relative_to(ROOT)} {subset_path.stat().st_size / 1024:.0f} KB")
    print(f"full:   {len(cmap)} characters -> {full_path.relative_to(ROOT)} {full_path.stat().st_size / 1024:.0f} KB")
    if missing:
        # Emoji and a few symbols are not in the font; the system font draws them.
        shown = " ".join(f"{c}(U+{ord(c):04X})" for c in missing)
        print(f"not in the font, left to the system font ({len(missing)}): {shown}")


if __name__ == "__main__":
    main()
