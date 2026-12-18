import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { metadata, videoCard } from "../src/social-cards.js";
import { published, review } from "../video/catalog.mjs";
import { assetDigest } from "./build-generated-assets.mjs";
import { validateVideos, videoFiles } from "./video-pages.mjs";
import { ubuntuVideoRecord } from "./ubuntu-video.mjs";

export const previewMedia = "var/video-preview/public/video-media";
export const ubuntuMedia = "var/video-ci/video-media";
export const manifestDir = "generated/manifests/video";
export const recipePath = (video) => "generated/recipes/video/" + video.slug + "/recipe.mjs";

// Derive every path from the catalog. A manifest only supplies expected values.
export async function describeVideo(video, mediaRoot, root = process.cwd()) {
  validateVideos([video]);
  const dir = resolve(mediaRoot, video.slug);
  const files = videoFiles(video);
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !files.includes(entry.name)) {
      throw new Error("Unexpected video asset: " + video.slug + "/" + entry.name);
    }
  }
  return videoRecord(video, root, files, await Promise.all(files.map((file) => readFile(resolve(dir, file)))));
}

async function videoRecord(video, root, files, contents) {
  if (!/^generated\/music\/[\w-]+\.sunvox$/.test(video.project)) {
    throw new Error("Invalid music project for " + video.slug);
  }
  const music = await readFile(resolve(root, video.project));
  const assets = files.map((file, index) => ({
    path: "video-media/" + video.slug + "/" + file,
    ...assetDigest(contents[index]),
  }));
  if (!music.length || assets.some((asset) => !asset.bytes)) throw new Error("Empty input or output for " + video.slug);
  return {
    schemaVersion: 1, slug: video.slug, recipe: recipePath(video),
    project: { path: video.project, ...assetDigest(music) }, assets,
  };
}

export async function checkVideoRecord(record, root = process.cwd(), { ubuntuCi = false } = {}) {
  const path = manifestDir + "/" + record.slug + ".json";
  const release = JSON.parse(await readFile(resolve(root, path), "utf8"));
  const expected = ubuntuCi ? ubuntuVideoRecord(release) : release;
  if (isDeepStrictEqual(record, expected)) return;
  const changed = [record.project, ...record.assets].filter((item, i) =>
    !isDeepStrictEqual(item, i ? expected?.assets?.[i - 1] : expected?.project));
  throw new Error("MV manifest mismatch in " + path + ": " +
    (changed.map((item) => item.path).join(", ") || "metadata or asset list") +
    (ubuntuCi ? ". Check the Ubuntu toolchain and tools/ubuntu-video.mjs." :
      ". Run npm run video:prepare to rebuild. Only use --update-manifest after review."));
}

async function publishedFile(video, file) {
  const path = "/video-media/" + video.slug + "/" + (file === "index.html" ? "" : file);
  const url = new URL(path, metadata(videoCard(video)).url);
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error("Failed to load " + url + " (HTTP " + response.status + ")");
  return Buffer.from(await response.arrayBuffer());
}

// Never copy the preview tree wholesale. Check the exact bytes before writing
// them, including when reproducing a release from the public site.
export async function copyPublishedVideos(outDir, {
  root = process.cwd(), videos = published, fromSite = false, ubuntuCi = false,
} = {}) {
  if (ubuntuCi && fromSite) throw new Error("Ubuntu CI must build from local recipes");
  validateVideos(videos);
  for (const video of videos) {
    const files = videoFiles(video);
    const contents = await Promise.all(files.map(async (file) => {
      if (fromSite) return publishedFile(video, file);
      const source = resolve(root, ubuntuCi ? ubuntuMedia : previewMedia, video.slug, file);
      try {
        return await readFile(source);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        throw new Error("Missing " + source + ". Run npm run video:prepare first.", { cause: error });
      }
    }));
    await checkVideoRecord(await videoRecord(video, root, files, contents), root, { ubuntuCi });
    const dir = resolve(outDir, "video-media", video.slug);
    await mkdir(dir, { recursive: true });
    await Promise.all(files.map((file, i) => writeFile(resolve(dir, file), contents[i])));
  }
}

export async function verifyVideoAssets(root = process.cwd(), videos = review, { ubuntuCi = false } = {}) {
  validateVideos(videos);
  const media = resolve(root, ubuntuCi ? ubuntuMedia : previewMedia);
  const entries = await readdir(media, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory() || !videos.some((video) => video.slug === entry.name)) {
      throw new Error("Unexpected video in preview: " + entry.name);
    }
  }
  await Promise.all(videos.map(async (video) => {
    await checkVideoRecord(await describeVideo(video, media, root), root, { ubuntuCi });
  }));
  console.log("Verified " + videos.length + " MV packages against " + manifestDir);
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  await verifyVideoAssets(process.cwd(), review, { ubuntuCi: process.argv.includes("--ubuntu-ci") });
}
