import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { review } from "../video/catalog.mjs";
import { assetDigest } from "./build-generated-assets.mjs";
import { validateVideos, videoFiles } from "./video-pages.mjs";

export const previewMedia = "var/video-preview/public/video-media";
export const manifestDir = "generated/manifests/video";
export const recipePath = (video) => "generated/recipes/video/" + video.slug + "/recipe.mjs";

// Derive every path from the catalog. A manifest only supplies expected values.
export async function describeVideo(video, mediaRoot, root = process.cwd()) {
  validateVideos([video]);
  if (!/^generated\/music\/[\w-]+\.sunvox$/.test(video.project)) {
    throw new Error("Invalid music project for " + video.slug);
  }
  const dir = resolve(mediaRoot, video.slug);
  const files = videoFiles(video);
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !files.includes(entry.name)) {
      throw new Error("Unexpected video asset: " + video.slug + "/" + entry.name);
    }
  }
  const [music, ...assets] = await Promise.all([
    readFile(resolve(root, video.project)),
    ...files.map(async (file) => ({
      path: "video-media/" + video.slug + "/" + file,
      ...assetDigest(await readFile(resolve(dir, file))),
    })),
  ]);
  if (!music.length || assets.some((asset) => !asset.bytes)) throw new Error("Empty input or output for " + video.slug);
  return {
    schemaVersion: 1, slug: video.slug, recipe: recipePath(video),
    project: { path: video.project, ...assetDigest(music) }, assets,
  };
}

export async function checkVideoRecord(record, root = process.cwd()) {
  const path = manifestDir + "/" + record.slug + ".json";
  const expected = JSON.parse(await readFile(resolve(root, path), "utf8"));
  if (isDeepStrictEqual(record, expected)) return;
  const changed = [record.project, ...record.assets].filter((item, i) =>
    !isDeepStrictEqual(item, i ? expected?.assets?.[i - 1] : expected?.project));
  throw new Error("MV manifest mismatch in " + path + ": " +
    (changed.map((item) => item.path).join(", ") || "metadata or asset list") +
    ". Run npm run video:prepare to rebuild. Only use --update-manifest after review.");
}

export async function verifyVideoAssets(root = process.cwd(), videos = review) {
  validateVideos(videos);
  const media = resolve(root, previewMedia);
  const entries = await readdir(media, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory() || !videos.some((video) => video.slug === entry.name)) {
      throw new Error("Unexpected video in preview: " + entry.name);
    }
  }
  await Promise.all(videos.map(async (video) => {
    await checkVideoRecord(await describeVideo(video, media, root), root);
  }));
  console.log("Verified " + videos.length + " MV packages against " + manifestDir);
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  await verifyVideoAssets();
}
