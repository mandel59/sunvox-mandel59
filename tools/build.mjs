import { copyFile, cp, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build } from "vite";

import { playerRoutes } from "../src/play-routes.js";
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
const routes = playerRoutes(data.projects.map((project) => project.path));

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
// Give every deep link a static entry on hosts without an SPA fallback.
await Promise.all(["/play/", ...routes.keys()].map(async (route) => {
  const dir = resolve(outDir, decodeURIComponent(route.slice(1)));
  await mkdir(dir, { recursive: true });
  await copyFile(resolve(outDir, "index.html"), resolve(dir, "index.html"));
}));
await compressSunVoxAssets(outDir);
await writeFile(resolve(outDir, "_headers"), "/*\n  Cross-Origin-Opener-Policy: same-origin\n  Cross-Origin-Embedder-Policy: require-corp\n");
