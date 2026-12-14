import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "vite";

import { playerRoutes } from "../src/play-routes.js";
import { musicCard } from "../src/social-cards.js";
import { published, review } from "../video/catalog.mjs";
import { cardPage } from "./social-html.mjs";
import { writeCardImages } from "./social-images.mjs";
import { playerFiles } from "./player-data.mjs";
import { writeSiteData } from "./generate-site-data.mjs";

import { buildGeneratedAssets, GENERATED_MANIFEST_DIRECTORY } from "./build-generated-assets.mjs";
import { compressSunVoxAssets } from "./compress-assets.mjs";

const root = process.cwd();
const videoPreview = process.argv.includes("--video-preview");
const outDir = resolve(root, videoPreview ? "var/video-preview/dist" : "dist");
// Neither private review manifests nor MV source belong in the static site.
const excluded = new Set([resolve(root, GENERATED_MANIFEST_DIRECTORY), resolve(root, "generated/recipes/video")]);
const staticDirectories = ["js", "music", "instruments", "generated", "sunvox", "sunvox_lib", "site-data"];

const manifest = await buildGeneratedAssets({ ifMissing: true });
if (videoPreview) {
  const { verifyVideoAssets } = await import("./video-assets.mjs");
  await verifyVideoAssets();
}
const data = await writeSiteData();
const { projects } = data;
playerRoutes(projects.map(project => project.path)); // Reject colliding URLs before writing cards.

await build({
  configFile: resolve(root, "tools/vite.config.mjs"),
  mode: videoPreview ? "video-preview" : "production",
});

await Promise.all(
  staticDirectories.map((directory) =>
    cp(resolve(root, directory), resolve(outDir, directory), {
      recursive: true,
      filter: (source) => !excluded.has(source),
    }),
  ),
);
await writeFile(resolve(outDir, "generated/manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);

await Promise.all([...playerFiles(data)].map(([path, content]) => writeFile(resolve(outDir, path), content)));
// Share crawlers do not run the player. Give each route its own initial head.
const shell = await readFile(resolve(outDir, "index.html"), "utf8");
await writeFile(resolve(outDir, "index.html"), cardPage(shell, musicCard()));
await Promise.all([musicCard(), ...projects.map(musicCard)].map(async card => {
  const dir = resolve(outDir, decodeURIComponent(card.path.slice(1)));
  await mkdir(dir, { recursive: true });
  await writeFile(resolve(dir, "index.html"), cardPage(shell, card));
}));
await writeCardImages(outDir, projects, videoPreview ? review : published);
await compressSunVoxAssets(outDir);
await writeFile(resolve(outDir, "_headers"), "/*\n  Cross-Origin-Opener-Policy: same-origin\n  Cross-Origin-Embedder-Policy: require-corp\n");
