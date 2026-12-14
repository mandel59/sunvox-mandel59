import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readGeneratedManifest } from "../tools/build-generated-assets.mjs";
import { copyPublishedVideos, describeVideo, manifestDir, previewMedia, recipePath, verifyVideoAssets } from "../tools/video-assets.mjs";
import { videoFiles } from "../tools/video-pages.mjs";
import { review } from "../video/catalog.mjs";

test("review records cover the exact file list and reference verified music", async () => {
  const music = await readGeneratedManifest();
  const names = (await readdir(manifestDir)).filter((n) => n.endsWith(".json"));
  assert.deepEqual(names.sort(), review.map((v) => v.slug + ".json").sort());
  for (const video of review) {
    const record = JSON.parse(await readFile(join(manifestDir, video.slug + ".json"), "utf8"));
    assert.equal(record.schemaVersion, 1);
    assert.equal(record.slug, video.slug);
    assert.equal(record.recipe, recipePath(video));
    await access(record.recipe);
    const { path, bytes, sha256 } = music.assets.find((item) => item.path === video.project);
    assert.deepEqual(record.project, { path, bytes, sha256 });
    assert.deepEqual(record.assets.map((item) => item.path),
      videoFiles(video).map((file) => "video-media/" + video.slug + "/" + file));
    for (const item of record.assets) {
      assert.match(item.sha256, /^[0-9a-f]{64}$/);
      assert.ok(Number.isSafeInteger(item.bytes) && item.bytes > 0);
    }
  }
});

test("video file lists reject duplicates and paths outside a title", () => {
  for (const filename of ["../scene.js", "/player.js", "..\\file", "poster.webp", "index.html"]) {
    assert.throws(() => videoFiles({ kind: "sunvox", files: [filename] }), /filename/);
  }
});

test("preview checks reject modified tracks, modified or missing files and stale content", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "ryusei-video-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const video = review.find((entry) => entry.slug === "double-take");
  const media = join(root, previewMedia);
  const dir = join(media, video.slug);
  const track = join(root, video.project);
  const check = () => verifyVideoAssets(root, [video]);
  await Promise.all([dir, join(root, manifestDir), join(root, "generated/music")].map((path) =>
    mkdir(path, { recursive: true })));
  await writeFile(track, "track");
  await Promise.all(videoFiles(video).map((file) => writeFile(join(dir, file), "original")));
  const record = await describeVideo(video, media, root);
  await writeFile(join(root, manifestDir, video.slug + ".json"), JSON.stringify(record));
  await check();
  await writeFile(track, "other");
  await assert.rejects(check, /double-take-15s\.sunvox/);
  await writeFile(track, "track");
  const scene = join(dir, "scene.js");
  await writeFile(scene, "tampered");
  await assert.rejects(check, /scene\.js/);
  await rm(scene);
  await assert.rejects(check, /ENOENT.*scene\.js/);
  await writeFile(scene, "original");
  await writeFile(join(dir, "poster.cjs"), "legacy");
  await assert.rejects(check, /Unexpected video asset/);
  await mkdir(join(media, "unlisted"));
  await assert.rejects(check, /Unexpected video in preview/);

  const out = join(root, "dist");
  const publish = () => copyPublishedVideos(out, { root, videos: [video] });
  await publish();
  assert.deepEqual(await readdir(join(out, "video-media")), [video.slug]);
  assert.deepEqual(await describeVideo(video, join(out, "video-media"), root), record);
  await writeFile(scene, "tampered");
  await assert.rejects(publish, /manifest mismatch.*scene\.js/);
  await rm(scene);
  await assert.rejects(publish, /video:prepare/);

  const restore = () => copyPublishedVideos(out, { root, videos: [video], fromSite: true });
  const requests = [];
  const fetch = t.mock.method(globalThis, "fetch", async (url) => {
    requests.push(url.href);
    return new Response("original");
  });
  await restore();
  assert.deepEqual(requests.sort(), videoFiles(video).map((file) =>
    "https://sunvox-projects.ryusei.dev/video-media/double-take/" + (file === "index.html" ? "" : file)).sort());
  fetch.mock.mockImplementation(async () => new Response("wrong"));
  await assert.rejects(restore, /manifest mismatch/);
  assert.deepEqual(await describeVideo(video, join(out, "video-media"), root), record);
});
