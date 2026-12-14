import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { parseMusicNote, readMusicMetadata, readMusicNotes, renderMusicNote } from "../tools/music-notes.mjs";

const source = (project) => `---
projects:
  - ${project}
---

# 制作ノート

試しに音を抜いた。

---

## 結果

二音目が際立った。
`;

test("the checked-in notes resolve and both versions of Double Take share one article", async () => {
  const notes = await readMusicNotes();
  const full = notes.get("generated/music/double-take.sunvox");
  assert.equal(full.path, "music-notes/double-take.md");
  assert.ok(full.markdown.startsWith(`# ${full.title}\n`));
  assert.equal(notes.get("generated/music/double-take-15s.sunvox"), full);
  const template = "music-notes/TEMPLATE.md";
  assert.ok(parseMusicNote(template, await readFile(template, "utf8")).title);
});

test("a Windows note keeps its Markdown headings and horizontal rules", () => {
  const text = source("music/曲 名.sunvox");
  const note = parseMusicNote("song.md", "\uFEFF" + text.replaceAll("\n", "\r\n"));
  assert.equal(note.title, "制作ノート");
  assert.deepEqual(note.projects, ["music/曲 名.sunvox"]);
  assert.equal(note.markdown, text.slice(text.indexOf("# ")));
});

test("a missing project list, instrument, blank title or empty body fails with the note path", () => {
  const text = source("music/a.sunvox");
  for (const invalid of [
    "# Title\n\nBody", "---\nprojects:\n---\n# Title\nBody", source("instruments/a.sunsynth"),
    text.replace("# 制作ノート", "# "), text.slice(0, text.indexOf("試しに")),
  ]) {
    assert.throws(() => parseMusicNote("bad.md", invalid), /bad\.md:/u);
  }
});

test("resolve originals and manifest-only projects by full path, rejecting typos and duplicates", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "sunvox-music-notes-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const notes = join(root, "music-notes");
  const manifests = join(root, "generated/manifests/music");
  await mkdir(notes);
  await mkdir(manifests, { recursive: true });
  await mkdir(join(root, "music"));
  await writeFile(join(root, "music/a.sunvox"), "");
  await writeFile(join(manifests, "a.json"), JSON.stringify({
    path: "generated/music/a.sunvox", outputId: "a", recipe: "generated/recipes/music/a.mjs",
    sha256: "a".repeat(64), bytes: 1,
  }));
  await writeFile(join(notes, "one.md"), source("music/a.sunvox"));
  const second = join(notes, "two.md");
  await writeFile(second, source("generated/music/a.sunvox"));
  const index = await readMusicNotes(root);
  assert.equal(index.get("music/a.sunvox").path, "music-notes/one.md");
  assert.equal(index.get("generated/music/a.sunvox").path, "music-notes/two.md");

  await writeFile(second, source("music/b.sunvox"));
  await assert.rejects(readMusicNotes(root), /two\.md: unknown music project music\/b\.sunvox/u);
  await writeFile(second, source("music/a.sunvox"));
  await assert.rejects(readMusicNotes(root), /two\.md: music\/a\.sunvox already listed in music-notes\/one\.md/u);
});

test("production notes render Markdown once and preserve repository links without executable content", () => {
  const note = parseMusicNote("music-notes/a.md", source("music/a.sunvox") +
    "\n**0:30** [譜面](../generated/score.mjs) [Issue](https://example.com/1)\n" +
    "<script>alert(1)</script> [bad](javascript:alert(1)) ![image](https://example.com/test.png)");
  const result = renderMusicNote(note);
  assert.equal(result.title, "制作ノート");
  assert.match(result.html, /<h2>結果<\/h2>/);
  assert.match(result.html, /<strong>0:30<\/strong>/);
  assert.ok(result.html.includes('href="https://github.com/mandel59/sunvox-mandel59/blob/main/generated/score.mjs"'));
  assert.ok(result.html.includes('href="https://example.com/1"'));
  assert.doesNotMatch(result.html, /<h1|<script|<img|href="javascript:/i);
});

test("only explicit cues link to playback, preserving the version even at zero seconds", async () => {
  const notes = await readMusicNotes();
  const article = notes.get("generated/music/double-take-15s.sunvox");
  const { html } = renderMusicNote(article);
  assert.ok(html.includes('href="/play/double-take/?t=30"'));
  assert.ok(html.includes('href="/play/double-take-15s/?t=0"'));
  const oldLink = article.markdown.replace("/play/double-take/?t=30", "/#file=generated%2Fmusic%2Fdouble-take.sunvox&t=30");
  assert.equal(renderMusicNote({ ...article, markdown: oldLink }).html, html);
  const invalid = (value) => renderMusicNote({...article, markdown: article.markdown.replace("?t=30", value)});
  assert.throws(() => invalid("?t=-1"), /invalid project or timestamp/);
  assert.throws(() => renderMusicNote({...article, projects: []}), /invalid project or timestamp/);
  assert.doesNotMatch(renderMusicNote({...article, markdown: "# title\n**0:30**"}).html, /<a /);
});

test("tool credits work without a note and validate project paths, names and links", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "music-tools-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const dir = join(root, "music-notes");
  await Promise.all(["music", "music-notes", "generated/manifests/music"].map(d => mkdir(join(root, d), { recursive: true })));
  await writeFile(join(root, "music/original.sunvox"), "");
  await writeFile(join(root, "generated/manifests/music/a.json"), JSON.stringify({
    path: "generated/music/a.sunvox", outputId: "a", recipe: "generated/recipes/music/a.mjs",
    sha256: "b".repeat(64), bytes: 1,
  }));
  const put = data => writeFile(join(dir, "tools.json"), JSON.stringify(data));
  const list = [{ name: "Sampler" }, { name: "FX", role: "編集", url: "https://example.org/" }];
  await put({ "music/original.sunvox": list });
  const { notes, tools } = await readMusicMetadata(root);
  assert.equal(notes.size, 0);
  assert.deepEqual(tools.get("music/original.sunvox"), list);
  assert.equal(tools.has("generated/music/a.sunvox"), false);
  await put({ "music/missing.sunvox": list });
  await assert.rejects(readMusicMetadata(root), /not a known music project/);
  for (const bad of [[], [{}], [{ name: " " }], [...list, list[0]], [{ name: "x", role: 3 }], [{ name: "x", url: "javascript:bad()" }]]) {
    await put({ "generated/music/a.sunvox": bad });
    await assert.rejects(readMusicMetadata(root), /tools\.json/);
  }
});
