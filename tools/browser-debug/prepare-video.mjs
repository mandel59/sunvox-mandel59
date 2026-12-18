// Rebuild local previews from tracked recipes. Never stage a release in public/.
import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { review } from "../../video/catalog.mjs";
import { buildGeneratedAssets } from "../build-generated-assets.mjs";
import { validateVideos, videoFiles } from "../video-pages.mjs";
import { checkVideoRecord, describeVideo, manifestDir, previewMedia, recipePath, ubuntuMedia } from "../video-assets.mjs";

const { values } = parseArgs({ options: {
  only: { type: "string" },
  "ubuntu-ci": { type: "boolean" },
  "update-manifest": { type: "boolean", default: false },
} });
validateVideos(review);
const videos = review.filter(({ slug }) => values.only === undefined || slug === values.only);
if (!videos.length) throw new Error("Unknown video: " + values.only);
const update = values["update-manifest"];
const ubuntuCi = values["ubuntu-ci"] ?? false;
if (ubuntuCi && (update || process.env.TIDEWIRE_MEDIA)) {
  throw new Error("Ubuntu CI cannot update release manifests or reuse TIDEWIRE_MEDIA");
}
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const save = async (file, image) => {
  if (!image.startsWith("data:image/webp;base64,")) throw new Error("Poster capture failed: " + file);
  await writeFile(file, Buffer.from(image.split(",")[1], "base64"));
};

await buildGeneratedAssets({ ifMissing: true });
const scratch = resolve("var/video-build");
await mkdir(scratch, { recursive: true });
const stage = await mkdtemp(join(scratch, "prepare-"));
const media = join(stage, "media");
const records = [];
let browser;
try {
  // Hardware MSAA produces slightly different poster pixels on repeated draws.
  // Only the build uses the software renderer. Playback uses the viewer's GPU.
  browser = await chromium.launch({
    args: ["--use-angle=swiftshader"],
    executablePath: ubuntuCi ? undefined : process.env.TEST_BROWSER || (existsSync(edge) ? edge : undefined),
  });
  for (const video of videos) {
    videoFiles(video); // Validate catalog filenames before the recipe can write them.
    const { prepare } = await import(pathToFileURL(resolve(recipePath(video))));
    const output = join(media, video.slug);
    const work = join(stage, video.slug);
    await Promise.all([mkdir(output, { recursive: true }), mkdir(work)]);
    const page = await browser.newPage();
    try {
      await prepare({ video, output, work, page, save, ubuntuCi });
    } finally {
      await page.close();
    }
    const record = await describeVideo(video, media);
    if (!update) await checkVideoRecord(record, process.cwd(), { ubuntuCi });
    records.push(record);
  }

  // No files in the previous preview change until every selected recipe succeeds.
  if (update) await mkdir(manifestDir, { recursive: true });
  for (const [index, video] of videos.entries()) {
    const destination = resolve(ubuntuCi ? ubuntuMedia : previewMedia, video.slug);
    await mkdir(destination, { recursive: true });
    await Promise.all(videoFiles(video).map((file) =>
      copyFile(join(media, video.slug, file), join(destination, file))));
    if (update) {
      const draft = join(stage, video.slug + ".json");
      await writeFile(draft, JSON.stringify(records[index], null, 2) + "\n");
      await rename(draft, join(manifestDir, video.slug + ".json"));
    }
    console.log(video.slug, update ? "manifest updated, review the diff" : "verified", destination);
  }
} finally {
  await browser?.close();
  await rm(stage, { recursive: true, force: true });
}
