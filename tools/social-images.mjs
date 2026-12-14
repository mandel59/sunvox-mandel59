import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { runnerImport } from "vite";
import { height, imagePath, musicCard, runningTime, videoCard, width } from "../src/social-cards.js";
import { mediaPath } from "../video/routes.js";
import { batches } from "./build-cache.mjs";
import { escapeText } from "./social-html.mjs";

const svg = (content, w = width, h = height) => Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${content}</svg>`,
);
const type = (x, y, text, size, color, weight = 700) =>
  `<text x="${x}" y="${y}" font-family="Arial, DejaVu Sans, sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}">${escapeText(text)}</text>`;
const wave = (x, y, color) => `<g transform="translate(${x} ${y}) skewX(-10)" stroke="${color}" stroke-width="6" stroke-linecap="round">
  ${[15, 29, 43, 23, 34, 15].map((h, i) => `<path d="M${i * 10} ${-h / 2}v${h}"/>`).join("")}</g>`;

function backdrop(color) {
  return svg(`<defs><radialGradient id="wash" cx="20%" cy="25%" r="90%">
    <stop stop-color="${color}" stop-opacity=".4"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>
    </radialGradient></defs><rect width="100%" height="100%" fill="#100f1c"/>
    <rect width="100%" height="100%" fill="url(#wash)"/>`);
}

function record() {
  const rings = Array.from({ length: 32 }, (_, i) =>
    `<circle r="${113 + i * 4}" stroke="#c4bcef" stroke-opacity="${i % 8 ? .09 : .25}" fill="none"/>`);
  return `<defs><linearGradient id="wax" x1="0" x2=".5" y1=".3" y2="1">
    <stop stop-color="#12101e"/><stop offset=".33" stop-color="#393746"/>
    <stop offset=".5" stop-color="#101018"/><stop offset=".72" stop-color="#08070d"/>
    <stop offset="1" stop-color="#2a2836"/></linearGradient></defs>
    <g transform="translate(419 315)"><circle r="244" fill="url(#wax)" stroke="#504d5c" stroke-width="2"/>
    ${rings.join("")}</g>`;
}

function keys() {
  return Array.from({ length: 10 }, (_, i) =>
    `<rect x="550" y="${70 + i * 49}" width="102" height="46" rx="5" fill="#eeeaf8"/>
    ${[1, 2, 4, 5, 6, 8, 9].includes(i) ? `<rect x="550" y="${56 + i * 49}" width="51" height="25" rx="3" fill="#191726"/>` : ""}`
  ).join("");
}

// Use measured ink bounds so a long title cannot run into the edge of the card.
async function lettering(text, maxWidth, maxHeight, lineLength = Infinity) {
  const lines = [""];
  for (const word of text.split(/\s+/)) {
    const next = (lines.at(-1) + " " + word).trim();
    if (lines.at(-1) && next.length > lineLength) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  const size = 100;
  const source = svg(lines.map((line, i) => type(20, 115 + i * 113, line, size, "#ffffff")).join(""),
    Math.min(7500, Math.max(...lines.map(line => line.length)) * size + 100), lines.length * 113 + 60);
  const ink = await sharp(source).trim().png().toBuffer();
  return sharp(ink).resize(maxWidth, maxHeight, { fit: "inside" }).png().toBuffer({ resolveWithObject: true });
}

async function album(project, input, color) {
  const accent = parseInt(color.slice(1, 3), 16) + parseInt(color.slice(3, 5), 16) < 100
    ? "#c3b6ff" : color;
  const synth = project.type === "synth";
  const parts = project.title.split(" - ");
  const title = parts.at(-1).split(" / ")[0];
  const [cover, label] = await Promise.all([
    sharp(input).resize(500, 500).png().toBuffer(),
    lettering(title, 447, 181, 14),
  ]);
  const x = 700;
  const caption = parts.length > 1 ? parts.slice(0, -1).join(" · ") : "Ryusei Yamaguchi";
  const bpm = project.project?.bpm;
  const specs = synth ? "SUNSYNTH" : [runningTime(project.duration), bpm && bpm + " BPM"].filter(Boolean).join("   /   ");
  const overlay = svg(`${synth ? keys() : record()}
    ${wave(x + 4, 105, accent)}${type(x + 77, 116, "SunVox Projects", 32, "#fcfaff")}
    ${type(x, 415, caption, 28, "#d7d4e5", 400)}
    <path d="M${x} 477h436" stroke="#ffffff" stroke-opacity=".23"/>
    ${type(x, 548, specs, 32, "#f2efff")}`);
  return sharp(backdrop(color)).composite([
    { input: overlay }, { input: cover, left: 60, top: 65 },
    { input: label.data, left: x, top: Math.round(276 - label.info.height / 2) },
  ]);
}

async function movie(video, art) {
  const label = await lettering(video.subtitle || video.title, 870, 72);
  const overlay = svg(`<defs><linearGradient id="shade" x2="0" y2="1">
    <stop stop-color="#080718" stop-opacity=".6"/><stop offset=".28" stop-color="#080718" stop-opacity="0"/>
    <stop offset=".61" stop-color="#080718" stop-opacity="0"/><stop offset="1" stop-color="#080718" stop-opacity=".94"/>
    </linearGradient></defs><rect width="100%" height="100%" fill="url(#shade)"/>
    ${wave(61, 70, video.theme.accent)}${type(130, 81, "Ryusei Video", 34, "#ffffff")}
    <rect x="978" y="507" width="165" height="68" rx="34" fill="#100e20" fill-opacity=".88"/>
    <path d="M1007 526v30l25-15Z" fill="${video.theme.accent}"/>
    ${type(1047, 552, runningTime(video.duration), 32, "#ffffff")}`);
  return sharp(art).resize(width, height, { position: video.portrait ? "north" : "centre" }).composite([
    { input: overlay }, { input: label.data, left: 55, top: 582 - label.info.height },
  ]);
}

function indexImage(site, thumbnails) {
  const color = site === "Ryusei Video" ? "#ff98ba" : "#b6a1ff";
  const layers = [{ input: svg(`${wave(96, 115, color)}
    ${type(84, 264, site, 99, "#ffffff")}${type(90, 338, "Ryusei Yamaguchi", 42, color, 400)}`) }];
  const pitch = site === "Ryusei Video" ? 344 : 204;
  for (const [i, image] of thumbnails.entries()) {
    layers.push({ input: image, left: 90 + i * pitch, top: 398 });
  }
  return sharp(backdrop(color)).composite(layers);
}

export async function writeCardImages(outDir, projects, videos, cache) {
  // Reuse the same React artwork as the player. No browser or external URLs.
  const [{ module: { Cover } }, photo, cached] = await Promise.all([
    runnerImport(resolve("src/Art.jsx"), { configFile: false, server: { watch: null } }),
    readFile("src/double-take.jpg"),
    cache?.group("cards", [new URL(import.meta.url), new URL("../src/social-cards.js", import.meta.url)], sharp.versions),
  ]);
  async function save(card, inputs, draw) {
    const path = resolve(outDir, decodeURIComponent(imagePath(card).slice(1)));
    const encode = async () => (await draw()).jpeg({ quality: 88, chromaSubsampling: "4:4:4" }).toBuffer();
    const bytes = cached ? await cached(card.path, inputs, encode) : await encode();
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
  }

  const covers = new Map();
  await batches(projects, 4, async project => {
    const art = renderToStaticMarkup(createElement(Cover, { project }));
    const raster = art.includes("<img ");
    const input = raster ? photo : Buffer.from(art.replace("<svg ",
      '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" '));
    const color = raster ? "#d5ff26" : art.match(/fill="(#[0-9a-f]{6})"/i)?.[1] ?? "#bcb3ff";
    if (project.type === "project" && covers.size < 5) covers.set(art, input);
    const labels = [project.title, project.type, project.duration, project.project?.bpm, color];
    await save(musicCard(project), [input, JSON.stringify(labels)], () => album(project, input, color));
  });
  const stills = [];
  for (const video of videos) {
    const folder = resolve(outDir, mediaPath(video).slice(1));
    const art = await readFile(resolve(folder, video.portrait ? "thumb.webp" : "poster.webp"));
    if (stills.length < 3) stills.push(art);
    const labels = [video.title, video.subtitle, video.duration, video.theme.accent, video.portrait];
    await save(videoCard(video), [art, JSON.stringify(labels)], () => movie(video, art));
  }
  async function gallery(card, sources, size) {
    await save(card, sources, async () => indexImage(card.site, await Promise.all(sources.map(input =>
      sharp(input).resize(size, 180).png().toBuffer()))));
  }
  await Promise.all([gallery(musicCard(), [...covers.values()], 180), gallery(videoCard(), stills, 320)]);
}
