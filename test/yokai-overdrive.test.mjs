import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import instruments from "../generated/recipes/sunvox-edit/yokai-overdrive.mjs";
import music from "../generated/recipes/music/yokai-overdrive.mjs";
import { parseContainer } from "../tools/sunvox-codec.mjs";
import { readMusicNotes, renderMusicNote } from "../tools/music-notes.mjs";

const path = music.outputs.full.file;
const song = parseContainer(readFileSync(path));

test("Yokai Overdrive embeds and plays the five distributed SunSynth voices", () => {
  assert.equal(Object.keys(instruments.outputs).length, 5);
  assert.equal(instruments.issue, music.issue);
  for (const { file } of Object.values(instruments.outputs)) {
    const { module: voice } = parseContainer(readFileSync(file));
    const index = song.modules.findIndex((m) => m.name === voice.name);
    assert.ok(index > 0, file);
    // Selection and layout belong to the host project.
    delete voice.flags.selected;
    const { position, ...embedded } = song.modules[index];
    assert.deepEqual(embedded, voice, file);
    assert.ok(song.patterns.some((p) => p.events.some((e) => e.module === index && /^[A-G]#?\d+$/.test(e.note))), file);
  }
});

test("Yokai Overdrive listening links point to the corresponding section starts", async () => {
  const article = (await readMusicNotes()).get(path);
  const { html } = renderMusicNote(article);
  const cues = [...html.matchAll(/href="(\/play\/[^"]+\/)\?t=([\d.]+)"/gu)];
  const sections = ["Gate", "Lantern Run", "Pickpocket", "Oni", "River", "Fuse", "Trap Door", "Return", "Overclock", "Last Call"];
  assert.equal(cues.length, sections.length);
  const linesPerSecond = song.project.bpm * 24 / (60 * song.project.speed);
  for (const [index, [, project, seconds]] of cues.entries()) {
    const name = sections[index];
    const pattern = song.patterns.find((p) => p.name.includes(` ${name} / `));
    assert.equal(project, "/play/yokai-overdrive/");
    assert.ok(Math.abs(pattern.position.x / linesPerSecond - Number(seconds)) < 0.01, name);
  }
});
