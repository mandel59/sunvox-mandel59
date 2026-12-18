import { strict as assert } from "node:assert";
import { test } from "node:test";
import { published, review } from "../video/catalog.mjs";
import { clock, matchVideo, mediaPath, nextVideoIndex, startTime, takeSessionMode, videoPath } from "../video/routes.js";
import { validateVideos, videoPages } from "../tools/video-pages.mjs";

test("video slugs support direct access with or without trailing slashes", () => {
  validateVideos(review);
  assert.equal(matchVideo("/video", review), review[0]);
  for (const entry of review) {
    const path = videoPath(entry);
    assert.equal(matchVideo(path, review), entry);
    assert.equal(matchVideo(path + "index.html", review), entry);
    assert.equal(matchVideo(path.slice(0,-1), review), entry);
    assert.equal(matchVideo(mediaPath(entry), review), undefined);
  }
  assert.equal(matchVideo("/video/missing/", review), undefined);
  assert.equal(matchVideo("/video/", []), undefined);
});

test("review is an explicit one-shot launch option, never a work choice", () => {
  for (const [entry, expected] of [["", "view"], ["&review=0", "view"], ["&review=true", "view"],
    ["&review=1&review=0", "view"], ["&review=1", "review"]]) {
    const address = new URL("http://localhost/video/tidewire/?view=ride&choice.review=1&t=44" + entry + "#credits");
    const history = { state: {}, replaceState(state, _, url) {
      assert.equal(state, this.state);
      address.href = url.href;
    } };
    assert.equal(takeSessionMode(address, history), expected);
    assert.equal(address.href, "http://localhost/video/tidewire/?view=ride&choice.review=1&t=44#credits");
    assert.equal(takeSessionMode(address, history), "view");
  }
});

test("repeat overrides autoplay and wraps even a one-video playlist", () => {
  assert.equal(nextVideoIndex(0, 2, "off", false), null);
  assert.equal(nextVideoIndex(0, 2, "off", true), 1);
  assert.equal(nextVideoIndex(1, 2, "off", true), null);
  for (const auto of [false, true]) {
    assert.equal(nextVideoIndex(0, 2, "all", auto), 1);
    assert.equal(nextVideoIndex(1, 2, "all", auto), 0);
    assert.equal(nextVideoIndex(0, 2, "one", auto), 0);
    assert.equal(nextVideoIndex(1, 2, "one", auto), 1);
    assert.equal(nextVideoIndex(0, 1, "all", auto), 0);
    assert.equal(nextVideoIndex(0, 0, "all", auto), null);
  }
});

test("video catalog rejects unsafe paths, collisions and incorrect chapter order", () => {
  const sample = review[0];
  for (const slug of ["..", "a/b", "", "index", "a b", "%20"]) {
    assert.throws(() => validateVideos([{ ...sample, slug }]), /slug/);
  }
  assert.throws(() => validateVideos([sample, sample]), /slug/);
  for (const chapters of [[[116, "x"]], [[7, "a"], [6, "b"]], [[-1, "x"]]]) {
    assert.throws(() => validateVideos([{ ...sample, chapters }]), /chapter/);
  }
});

test("deep links clamp playback time and display full minutes", () => {
  assert.equal(startTime("?t=104.2", 116), 104.2);
  assert.equal(startTime("?t=120", 116), 116);
  for (const query of ["", "?t=-8", "?t=Infinity", "?t=x"]) assert.equal(startTime(query, 116), 0);
  assert.equal(clock(104.2), "1:44");
});

test("Double Take uses the portrait WebGL runtime and the existing 15 s project", () => {
  const take = review.find((video) => video.slug === "double-take");
  assert.equal(take.kind, "sunvox");
  assert.equal(take.portrait, true);
  assert.equal(take.duration, 15);
  assert.equal(take.project, "generated/music/double-take-15s.sunvox");
  assert.ok(take.files.includes("sound-worker.js") && take.files.includes("graphics.js"));
  assert.ok(!take.files.some((file) => /\.(mp4|wav|mp3)$/.test(file)));
});

test("normal builds select only the publication catalog", () => {
  const plugin = videoPages(process.cwd());
  const config = plugin.config({}, { mode: "production" });
  const entries = JSON.parse(config.define.__VIDEOS__);
  assert.deepEqual(entries.map(({ slug }) => slug), ["tidewire", "double-take"]);
  assert.deepEqual(entries.map(({ credits, ...entry }) => entry), published);
  assert.ok(entries.every(({ credits }) => credits.materials.length && credits.tools.length && credits.agents.length));
  assert.equal(config.define.__HAS_VIDEOS__, true);
  assert.equal(config.build.outDir, "dist");
  assert.equal(config.publicDir, false);
});
