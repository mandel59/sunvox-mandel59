import { readFile } from "node:fs/promises";
import { review } from "../video/catalog.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { scenePackage, sceneViews } from "../video/scene-runtime.mjs";

const view = { id: "flat", mode: "flat", entry: "flat.mjs", aspect: [9, 16] };
const film = {
  version: 1, id: "test", kind: "scene", duration: 15, views: [view],
  audio: { entry: "audio.mjs", sampleRate: 48000, features: { rate: 30, names: ["level"] } }
};
const url = new URL("film.json", import.meta.url);

test("the catalog can describe a scene without starting an audio source or importing a renderer", () => {
  const scene = scenePackage(film, url);
  assert.equal(scene.features.values.length, 450);
  assert.equal(scene.features.available, 0);
  assert.equal(scenePackage({ ...film, audio: null }, url).features, null);
  const views = sceneViews(null, scene);
  assert.equal(views.active, undefined);
  views.dispose();
  return assert.rejects(views.select("flat"), /Unavailable/);
});

test("reject malformed metadata and entries outside a verified flat package before importing", () => {
  for (const invalid of [
    { version: 2 }, { duration: 0 }, { views: [] }, { views: [view, view] },
    { views: [{ ...view, mode: "sky" }] }, { views: [{ ...view, aspect: [0, 1] }] },
    { views: [{ ...view, entry: "../app.mjs" }] }, { views: [{ ...view, entry: "https://example.org/a.mjs" }] },
    { audio: { ...film.audio, entry: "/song.mjs" } }, { audio: { ...film.audio, sampleRate: 0 } }
  ]) assert.throws(() => scenePackage({ ...film, ...invalid }, url));
});

test("Double Take supplies both 9:16 views on one existing 15-second timeline", async () => {
  const video = review.find(v => v.slug === "double-take");
  const url = new URL("../generated/recipes/video/double-take/" + video.scene, import.meta.url);
  const { film, features } = scenePackage(JSON.parse(await readFile(url, "utf8")), url);
  assert.equal(film.id, video.slug);
  assert.equal(film.duration, video.duration);
  assert.equal(film.audio.sampleRate, 48000);
  assert.equal(features.values.length, 450);
  assert.deepEqual(film.views.map(v => v.mode), ["flat", "stage"]);
  for (const v of film.views) {
    assert.deepEqual(v.aspect, [9,16]);
    assert.ok(video.files.includes(v.entry));
    assert.ok(!v.thumbnail || video.files.includes(v.thumbnail));
    await readFile(new URL(v.entry, url));
  }
  assert.ok(video.files.includes(film.audio.entry));
  assert.equal(typeof (await import(new URL(film.audio.entry, url))).createAudio, "function");
});

test("Tidewire packages two 16:9 views with separate edits on one 116-second timeline", async () => {
  const video = review.find(item => item.slug === "tidewire");
  const base = new URL("../generated/recipes/video/tidewire/", import.meta.url);
  const { filmFor } = await import(new URL("recipe.mjs", base));
  const url = new URL(video.scene, base);
  const { film, features } = scenePackage(filmFor(video), url);
  assert.equal(film.duration, 116);
  assert.equal(film.audio.sampleRate, 44100);
  assert.equal(features.values.length, 116 * 200 * 3);
  const [flat, world] = film.views;
  assert.equal(flat.mode, "flat");
  assert.equal(world.mode, "world");
  assert.deepEqual(flat.chapters, video.chapters);
  const cuts = [0, 8, 16, 24, 32, 40, 44, 68, 80, 88, 96, 104, 108];
  const [scenes, sections] = film.controls.chapterSets;
  for (const view of [flat, world]) {
    assert.deepEqual(view.chapters.map(([at]) => at), cuts);
    const variant = scenes.variants.find(v => v.track === view.id);
    assert.deepEqual(variant.items.map(({ at, label }) => [at, label]), view.chapters);
  }
  assert.deepEqual(flat.chapters[5], [40, "回転する鉄橋"]);
  assert.deepEqual(world.chapters[5], [40, "光の鉄骨"]);
  assert.deepEqual(sections.variants[0].items.map(c => c.at), Array.from({ length: 14 }, (_, i) => i * 8));
  assert.deepEqual(world.choices.transition, ["fade", "iris", "wipe", "cut"]);
  for (const v of film.views) {
    assert.deepEqual(v.aspect, [16, 9]);
    assert.ok(video.files.includes(v.entry));
    await readFile(new URL(v.entry, url));
  }
  assert.ok(video.files.includes(world.thumbnail));
  assert.ok(video.files.includes(film.audio.entry));
  assert.ok(video.files.includes("scene-audio.mjs"));
});
