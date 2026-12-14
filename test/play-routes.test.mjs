import assert from "node:assert/strict";
import test from "node:test";
import { playPath, playLink, playerRoutes, readPlayUrl } from "../src/play-routes.js";

const track = "generated/music/tidewire.sunvox";
const synth = "instruments/mandel59 SuperSaw.sunsynth";
const paths = [track, synth, "music/2022-04-17.sunvox", "generated/music/潮の音.sunvox"];
const routes = playerRoutes(paths);
const read = (value) => readPlayUrl(new URL(value, "https://site.test/"), routes);

test("project entries, indexes and bare paths agree", () => {
  for (const path of paths) {
    const route = playPath(path);
    for (const url of [route, route.slice(0,-1), route + "index.html"]) {
      assert.deepEqual(read(url), { path, seconds: 0, href: route });
    }
  }
  assert.equal(read("/").href, "/play/");
  assert.equal(read("/index.html").href, "/play/");
  assert.equal(read("/play").href, "/play/");
  assert.equal(read("/play/unknown/"), null);
});

test("old hash links are resolved only against the catalog, including instruments and cue times", () => {
  for (const path of paths) {
    assert.equal(read("/#file=" + encodeURIComponent(path)).href, playPath(path));
  }
  assert.equal(read("/#file=instruments%2Fmandel59+SuperSaw.sunsynth").href, "/play/instruments/mandel59-supersaw/");
  assert.equal(read("/#file=generated/music/tidewire.sunvox&t=0").href, "/play/tidewire/?t=0");
  assert.equal(read("/play/#file=music%2F2022-04-17.sunvox").href, "/play/2022-04-17/");
  assert.equal(read("/#file=../../tidewire.sunvox"), null);
  assert.equal(read("/#file=https://example.org"), null);
  assert.equal(read("/#file=%"), null);
});

test("project switches retain preview arguments without carrying an old cue", () => {
  const query = "?previewRoots=a&previewRoots=b";
  assert.equal(read("/" + query + "#file=" + track + "&t=5.33").href, "/play/tidewire/" + query + "&t=5.33");
  assert.equal(playLink(track, undefined, query + "&t=5"), "/play/tidewire/" + query);
  assert.equal(read("/play/tidewire/?t=5.33").seconds, 5.33);
  assert.equal(read("/play/tidewire/?t=-3").href, "/play/tidewire/");
  assert.equal(read("/play/tidewire/?t=NaN").seconds, 0);
  const preview = "var/synth-lab/tidewire.sunvox";
  assert.equal(playerRoutes([track, preview]).get(playPath(preview)), preview);
  assert.throws(() => playerRoutes([track, "music/Tidewire.sunvox"]), /Duplicate player URL/);
});
