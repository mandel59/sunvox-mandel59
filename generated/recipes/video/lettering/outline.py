"""Rebuild the two fixed MV layouts. Normal video builds use the checked-in paths."""

from hashlib import sha256
import json
from pathlib import Path
from urllib.request import urlopen

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

HERE = Path(__file__).resolve().parent
CACHE = HERE.parents[3] / "var" / "mv-fonts"
REV = "97b86ff6f36da243cc5de16185f9e82eebec2970"


def source(family, filename):
    path = CACHE / f"{family}-{filename}"
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        url = f"https://raw.githubusercontent.com/google/fonts/{REV}/ofl/{family}/{filename}"
        with urlopen(url, timeout=60) as response:
            data = response.read()
        path.write_bytes(data)
    return path


def face(family, filename, digest):
    path = source(family, filename)
    if sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected font data in {path}")
    return TTFont(path)


def run(font, text, spacing):
    glyphs = font.getGlyphSet()
    cmap = font.getBestCmap()
    x = 0
    for ch, extra in zip(text, [*spacing, 0], strict=True):
        glyph = glyphs[cmap[ord(ch)]]
        yield x, glyph
        x += glyph.width + extra


def outline(font, letters, sx=1, sy=1, dx=0, dy=0):
    # Keep quadratic curves. Only round the coordinates in the final layout.
    pen = SVGPathPen(font.getGlyphSet(), ntos=lambda n: str(round(n)))
    for x, glyph in letters:
        glyph.draw(TransformPen(pen, (sx, 0, 0, sy, dx + x * sx, dy)))
    return pen.getCommands()


def word(font, text, spacing, width, height):
    # Fit the whole line, preserving differences in letter height and baseline.
    letters = list(run(font, text, spacing))
    bounds = BoundsPen(font.getGlyphSet())
    for x, glyph in letters:
        glyph.draw(TransformPen(bounds, (1, 0, 0, 1, x, 0)))
    left, bottom, right, top = bounds.bounds
    sx, sy = 4 * width / (right - left), 4 * height / (top - bottom)
    return outline(font, letters, sx, -sy, -left * sx, top * sy)


def save(name, paths):
    data = json.dumps(paths, ensure_ascii=False, indent=2)
    (HERE / name).write_text(data + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    mincho = face("shipporiminchob1", "ShipporiMinchoB1-ExtraBold.ttf",
                  "bee99a242f32128e8d6a4acff2b3f1742cd42ea90748758e6e10456871887e76")
    sign = face("shipporiantiqueb1", "ShipporiAntiqueB1-Regular.ttf",
                "0b55142100b58f6bd221b2229132cc2e344d1d3c803adafeb376624c6e3819c4")
    latin = face("bowlbyone", "BowlbyOne-Regular.ttf",
                 "c46a806d7b51fd4987e5f0be449fe40a944cb407e43290ce1cdeed029a8cdc1d")
    stamp = face("zenmarugothic", "ZenMaruGothic-Black.ttf",
                 "6bd74fe76cd39ee0ec18775c3661d845343fb3f6f8fa09a3076638417baf741f")

    # The C++ scene addresses a fixed 8 x 2 atlas. Skip unused slots.
    cells = {}
    for offset, font, text in [(0, mincho, "潮待ち線"), (8, sign, "潮待しおまち隧道")]:
        if font["head"].unitsPerEm != 1000:
            raise ValueError("Unexpected atlas scale")
        for i, ch in enumerate(text):
            cells[offset + i] = outline(font, run(font, ch, []))
    save("tidewire.json", cells)
    save("double-take.json", {
        "DOUBLE": word(latin, "DOUBLE", [0, -45, -36, -24, 0], 918, 199),
        "TAKE": word(latin, "TAKE", [-175, 35, 35], 652, 222),
        "二度見": word(stamp, "二度見", [45, 45], 244, 78),
    })
