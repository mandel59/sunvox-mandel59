import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

import { playerRoutes } from "../src/play-routes.js";
import { musicCard } from "../src/social-cards.js";
import { published, review } from "../video/catalog.mjs";
import { BuildCache } from "./build-cache.mjs";
import { buildGeneratedAssets, GENERATED_MANIFEST_DIRECTORY } from "./build-generated-assets.mjs";
import { compressSunVoxAssets } from "./compress-assets.mjs";
import { writeSiteData } from "./generate-site-data.mjs";
import { playerFiles } from "./player-data.mjs";
import { cardPage } from "./social-html.mjs";
import { writeCardImages } from "./social-images.mjs";
import { copyPublishedVideos, verifyVideoAssets } from "./video-assets.mjs";

const root = process.cwd();
const videoPreview = process.argv.includes("--video-preview");
const ubuntuCi = process.argv.includes("--ubuntu-ci");
if (ubuntuCi && videoPreview) throw new Error("Ubuntu CI must build the published catalog");
const outDir = resolve(root, videoPreview ? "var/video-preview/dist" : "dist");
const cache = process.argv.includes("--no-cache") ? null : new BuildCache(resolve(root, "var/build-cache"));
// Neither private review manifests nor MV source belong in the static site.
const excluded = new Set([resolve(root, GENERATED_MANIFEST_DIRECTORY), resolve(root, "generated/recipes/video")]);
const staticDirectories = ["js", "music", "instruments", "generated", "sunvox", "sunvox_lib", "site-data"];

async function step(name, action) {
  const start = performance.now();
  const value = await action();
  const stats = cache?.stats[name];
  const hits = stats ? ` · reused ${stats.hits}/${stats.hits + stats.misses}` : "";
  console.log(`[build] ${name} ${Math.round(performance.now() - start)} ms${hits}`);
  return value;
}

async function verifyInputs() {
  const manifest = await buildGeneratedAssets({ ifMissing: true });
  if (videoPreview) await verifyVideoAssets();
  return manifest;
}

async function buildFrontend() {
  // Keep Rollup and the CPU-intensive SunVox analysis on separate event loops.
  const cli = fileURLToPath(new URL("./bin/vite.js", import.meta.resolve("vite/package.json")));
  const mode = videoPreview ? "video-preview" : "production";
  const child = spawn(process.execPath, [cli, "build", "--config", "tools/vite.config.mjs", "--mode", mode],
    { stdio: "inherit", windowsHide: true });
  const [code, signal] = await once(child, "exit");
  if (code !== 0) throw new Error("Vite build failed: " + (signal || code));
}

async function copyStatic(manifest) {
  await Promise.all(staticDirectories.map(directory =>
    cp(resolve(root, directory), resolve(outDir, directory), {
      recursive: true,
      filter: source => !excluded.has(source),
    })));
  if (!videoPreview) await copyPublishedVideos(outDir, {
    fromSite: process.argv.includes("--published-media-from-site"), ubuntuCi,
  });
  await writeFile(resolve(outDir, "generated/manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
}

async function writePages(data) {
  const template = resolve(outDir, "index.html");
  const shell = await readFile(template, "utf8");
  const pages = [musicCard(), ...data.projects.map(musicCard)];
  // Share crawlers do not run the player. Each permalink needs its own head.
  await Promise.all([
    writeFile(template, cardPage(shell, musicCard())),
    ...[...playerFiles(data)].map(([path, content]) => writeFile(resolve(outDir, path), content)),
    ...pages.map(async card => {
      const dir = resolve(outDir, decodeURIComponent(card.path.slice(1)));
      await mkdir(dir, { recursive: true });
      await writeFile(resolve(dir, "index.html"), cardPage(shell, card));
    }),
    writeFile(resolve(outDir, "_headers"), "/*\n  Cross-Origin-Opener-Policy: same-origin\n  Cross-Origin-Embedder-Policy: require-corp\n"),
  ]);
}

// Always verify inputs and let Vite clean the target. Only individual transforms
// are cached, so removed entries cannot survive in the site or leak from preview.
const manifest = await step("validation", verifyInputs);
const [data] = await Promise.all([
  step("analysis", () => writeSiteData(undefined, undefined, { cache })),
  step("vite", buildFrontend),
]);
playerRoutes(data.projects.map(project => project.path)); // Reject colliding URLs.
await step("static", () => copyStatic(manifest));
await Promise.all([
  step("pages", () => writePages(data)),
  step("cards", () => writeCardImages(outDir, data.projects, videoPreview ? review : published, cache)),
  step("gzip", () => compressSunVoxAssets(outDir, cache)),
]);
console.log(`[build] total ${Math.round(performance.now())} ms`);
