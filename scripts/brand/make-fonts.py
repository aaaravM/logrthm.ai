"""Cuts the display face the site ships: Newsreader, weight 400 only, optical
size 24 to 72, latin subset (the same code points as the fontsource "latin"
file it starts from). The upstream variable file carries the whole weight axis
(200 to 800) and optical sizes down to 6, which this site never uses.

Newsreader is SIL OFL 1.1 with no Reserved Font Name, so a trimmed copy may
keep its name. Copyright 2020 The Newsreader Project Authors.

Needs fontTools and brotli (pip install fonttools brotli).
usage: python scripts/brand/make-fonts.py
"""

from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SRC = Path("node_modules/@fontsource-variable/newsreader/files")
OUT = Path("app/styles/fonts")
# Display sizes on the site run from 26px (text-xl) to 112px (text-display);
# the browser maps font-size in px to opsz, and opsz tops out at 72.
LIMITS = {"wght": 400, "opsz": (24, 72)}

OUT.mkdir(parents=True, exist_ok=True)
for style in ("normal", "italic"):
    # recalcTimestamp=False keeps the output byte-identical between runs.
    font = TTFont(SRC / f"newsreader-latin-opsz-{style}.woff2", recalcTimestamp=False)
    font = instancer.instantiateVariableFont(font, LIMITS, updateFontNames=False)
    font.flavor = "woff2"
    dest = OUT / f"newsreader-latin-400-opsz-{style}.woff2"
    font.save(dest)
    print(f"{dest}: {dest.stat().st_size / 1024:.1f} KiB")
