import { strict as assert } from "node:assert";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { review } from "../video/catalog.mjs";
import { videoCredits, withVideoCredits } from "../tools/video-credits.mjs";

test("the player ignores production articles even when a film has credits", t => {
  const root = mkdtempSync(join(tmpdir(), "video-credits-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const folder = join(root, "video-notes");
  mkdirSync(folder);
  const film = { slug: "short", duration: 4 };
  const item = { name: "Ink", role: "ロゴの描画", version: "2" };
  writeFileSync(join(folder, "short.md"), "# Repository article\n\nDo not bundle this article.");
  assert.equal(withVideoCredits(root, film), film);
  const path = join(folder, "short.credits.json");
  writeFileSync(path, JSON.stringify({ materials: [] }));
  assert.equal(withVideoCredits(root, film), film);
  writeFileSync(path, JSON.stringify({ materials: [], tools: [item] }));
  assert.deepEqual(withVideoCredits(root, film), { ...film, credits: { tools: [item] } });
});

test("material cues preserve subsecond positions and must be inside the film", () => {
  const film = { slug: "clip", duration: 15 };
  const read = time => videoCredits(process.cwd(), film, { materials: [{ name: "A", role: "B", time }] });
  assert.deepEqual(read("0:01.59").materials[0].cue, {
    seconds: 1.59, time: "0:01.59", href: "/video/clip/?t=1.59",
  });
  for (const time of ["0:15", "0:60", "1:2", "-1:30", "0:00oops"]) {
    assert.throws(() => read(time), /Invalid timecode/);
  }
});

test("film credits keep local file references out of the player and identify the actual model", () => {
  for (const video of review.filter(v => ["tidewire", "double-take"].includes(v.slug))) {
    const { materials, tools, agents } = withVideoCredits(process.cwd(), video).credits;
    assert.ok(materials.some(m => m.license === "SIL Open Font License 1.1"));
    assert.ok(materials.some(m => m.cue?.href.startsWith("/video/" + video.slug + "/?t=")));
    assert.ok(tools.some(t => t.name === "SunVox Lib"));
    assert.ok(agents.some(a => a.name === "Codex" && a.model === "GPT-6.3 Astra xhigh"));
    for (const entry of [...materials, ...tools, ...agents]) {
      assert.ok(!Object.hasOwn(entry, "files"));
    }
  }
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
