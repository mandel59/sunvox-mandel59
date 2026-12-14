import { readFile } from "node:fs/promises";
import { create } from "fontkit";

// Shape with the exact WOFF2 files served to the players. The SVG renderer
// only sees paths, so it never consults the build machine's installed fonts.
const weights = [500, 700];
const files = weights.map(weight => new URL(import.meta.resolve(
  `@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-${weight}-normal.woff2`,
)));
export const typeInputs = [new URL(import.meta.url), new URL(import.meta.resolve("fontkit")), ...files];
const fonts = new Map(await Promise.all(files.map(async (file, i) =>
  [weights[i], create(await readFile(file))])));

export function cardText(x, y, text, size, color, weight = 700) {
  const font = fonts.get(weight);
  const { glyphs, positions } = font.layout(text);
  const scale = size / font.unitsPerEm;
  let cursor = 0;
  const paths = glyphs.map((glyph, i) => {
    if (!glyph.id) throw new Error("Missing Plus Jakarta Sans glyph in card text: " + text);
    const { xOffset, yOffset, xAdvance } = positions[i];
    const left = cursor + xOffset;
    cursor += xAdvance;
    const d = glyph.path.toSVG();
    return d ? `<path transform="translate(${left} ${yOffset})" d="${d}"/>` : "";
  });
  return `<g transform="translate(${x} ${y}) scale(${scale} ${-scale})" fill="${color}">${paths.join("")}</g>`;
}
