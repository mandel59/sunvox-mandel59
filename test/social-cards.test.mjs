import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { BuildCache } from "../tools/build-cache.mjs";
import { cardText } from "../tools/card-type.mjs";
import { writeCardImages } from "../tools/social-images.mjs";
import { imagePath, metadata, musicCard, videoCard } from "../src/social-cards.js";
import { cardPage } from "../tools/social-html.mjs";
import { review } from "../video/catalog.mjs";

const shell = '<html><head><title>Player</title></head><body><div id="app-root"></div></body></html>';

test("each track, instrument and video has its own absolute social metadata", () => {
  const track = musicCard({ path: "generated/music/tidewire.sunvox", title: "TIDEWIRE", duration: 116 });
  const synth = musicCard({ path: "instruments/A B.sunsynth", title: "A B", type: "synth" });
  const film = videoCard(review.find(v => v.slug === "tidewire"));
  const cards = [musicCard(), track, synth, videoCard(), film];
  assert.equal(new Set(cards.map(imagePath)).size, cards.length);
  assert.equal(metadata(track).tags["music:duration"], "116");
  assert.equal(metadata(film).tags["video:duration"], "116");
  assert.equal(metadata(synth).tags["music:duration"], undefined);
  for (const card of cards) {
    const { url, tags } = metadata(card);
    assert.equal(url, "https://sunvox-projects.ryusei.dev" + card.path);
    assert.equal(tags["og:url"], url);
    assert.equal(tags["og:image"], tags["twitter:image"]);
    assert.equal(tags["twitter:card"], "summary_large_image");
    assert.equal(tags["og:image:width"], "1200");
    assert.match(tags["og:image"], /^https:\/\/sunvox-projects\.ryusei\.dev\/cards\/.+\.jpg$/);
    const html = cardPage(shell, card);
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`));
    assert.equal((html.match(/<title>/g) || []).length, 1);
    assert.ok(html.includes('property="og:title"') && html.includes('name="twitter:title"'));
  }
});

test("escape titles and keep local preview inputs out of public URLs", () => {
  const path = "music/雪.sunvox";
  const title = '雪 & "風" </title><script>alert(1)</script> $&';
  const html = cardPage(shell, musicCard({ title, path, duration: 9 }));
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("雪 &amp; &quot;風&quot;"));
  assert.ok(html.includes("/play/%E9%9B%AA/"));
  assert.deepEqual(musicCard({ path: "var/unreleased.sunvox", title }), musicCard());
});

test("card lettering uses the bundled outlines without host fonts or raw markup", () => {
  const logo = cardText(130, 81, "Ryusei Video", 34, "#fff");
  assert.match(logo, /<path .* d="M/);
  assert.doesNotMatch(logo, /<text|font-family|Ryusei/);
  assert.notEqual(logo, cardText(130, 81, "Ryusei Video", 34, "#fff", 500));
  assert.doesNotMatch(cardText(0, 0, 'A & B <tag>', 32, "#fff"), /<tag>|&/);
});

test("render real covers, reuse unchanged JPEGs and update just the changed label", async t => {
  const dir = await mkdtemp(join(tmpdir(), "player-cards-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const cache = new BuildCache(join(dir, "cache"));
  const track = { type: "project", path: "music/sample.sunvox", title: "Sample", duration: 11 };
  const photo = { ...track, path: "generated/music/double-take.sunvox", title: "DOUBLE TAKE" };
  const render = () => writeCardImages(dir, [track, photo], [], cache);
  const image = () => readFile(join(dir, imagePath(musicCard(track))));
  await render();
  const first = await image();
  const { width, height, format } = await sharp(first).metadata();
  assert.deepEqual([width, height, format], [1200, 630, "jpeg"]);
  await render();
  assert.deepEqual(cache.stats.cards, { hits: 4, misses: 0 });
  assert.ok(first.equals(await image()));
  track.duration++;
  await render();
  assert.deepEqual(cache.stats.cards, { hits: 3, misses: 1 });
  assert.ok(!first.equals(await image()));
});
