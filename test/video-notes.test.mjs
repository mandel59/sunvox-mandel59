import { strict as assert } from "node:assert";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { review } from "../video/catalog.mjs";
import { renderVideoNote, videoCredits, withVideoNote } from "../tools/video-notes.mjs";

test("each existing film has an article with links into its own timeline", () => {
  for (const slug of ["tidewire", "double-take"]) {
    const film = review.find((item) => item.slug === slug);
    const { title, html } = withVideoNote(process.cwd(), film).note;
    assert.ok(title.length);
    assert.ok(html.includes("<h2>"));
    const links = [...html.matchAll(/href="([^"]+)" data-seconds="([^"]+)"/g)];
    assert.ok(links.length > 1);
    for (const [, href, seconds] of links) {
      assert.equal(href, "/video/" + slug + "/?t=" + seconds);
      assert.ok(Number(seconds) >= 0 && Number(seconds) < film.duration);
    }
  }
});

test("notes preserve subsecond cues and escape handwritten HTML", () => {
  const { html, title } = renderVideoNote(review[0], "# 読み物\r\n\r\n## `1:43.5` まばたき\r\n\r\n<script>bad</script>");
  assert.equal(title, "読み物");
  assert.match(html, /data-seconds="103.5"/);
  assert.doesNotMatch(html, /<script>/);
});

test("invalid or out-of-range timecodes fail the build and notes are optional", () => {
  const video = { slug: "no-note-yet", duration: 15 };
  assert.equal(withVideoNote(process.cwd(), video), video);
  for (const cue of ["0:15", "0:60", "1:2", "-1:30", "0:00oops"]) {
    assert.throws(() => renderVideoNote(video, "# 読み物\n\n`" + cue + "`"), /Invalid timecode/);
  }
  assert.throws(() => renderVideoNote(video, "# 本文なし"), /Missing title or body/);
});

test("film credits keep local file references out of the player and identify the actual model", () => {
  for (const video of review.filter(v => ["tidewire", "double-take"].includes(v.slug))) {
    const { materials, tools, agents } = withVideoNote(process.cwd(), video).note.credits;
    assert.ok(materials.some(m => m.license === "SIL Open Font License 1.1"));
    assert.ok(materials.some(m => m.cue?.href.startsWith("/video/" + video.slug + "/?t=")));
    assert.ok(tools.some(t => t.name === "SunVox Lib"));
    assert.ok(agents.some(a => a.name === "Codex" && a.model === "GPT-6.3 Astra xhigh"));
    for (const entry of [...materials, ...tools, ...agents]) {
      assert.ok(!Object.hasOwn(entry, "files"));
    }
  }
});

test("credits can appear without an article and absent categories stay hidden", (t) => {
  const root = mkdtempSync(join(tmpdir(), "video-notes-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const folder = join(root, "video-notes");
  mkdirSync(folder);
  const film = { slug: "short", duration: 4 };
  const item = { name: "Ink", role: "ロゴの描画", version: "2" };
  writeFileSync(join(folder, "short.credits.json"), JSON.stringify({ materials: [], tools: [item] }));
  const { note } = withVideoNote(root, film);
  assert.equal(note.html, "");
  assert.deepEqual(note.credits, { tools: [item] });
  assert.equal(withVideoNote(root, { slug: "other" }).note, undefined);
});

test("reject invalid credit fields, times, links and source files", () => {
  const read = (data) => videoCredits(process.cwd(), review[0], data);
  const valid = { name: "駅名標", role: "ホームの柱" };
  for (const entry of [
    { name: " " }, { role: null }, { soucre: "typo" }, { time: "2:00" },
    { url: "javascript:void(0)" }, { url: "//example.org" }, { url: "https://a:b@example.org/" },
    { url: "/play/another/" }, { files: ["../README.md"] }, { files: ["missing/file"] },
  ]) assert.throws(() => read({ materials: [{ ...valid, ...entry }] }));
  assert.throws(() => read({ models: [] }));
  assert.throws(() => read({ tools: valid }));
  assert.throws(() => read({ agents: [{ name: "Codex" }] }));
});
