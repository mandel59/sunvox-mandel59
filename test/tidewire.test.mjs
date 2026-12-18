import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import recipe from "../generated/recipes/music/tidewire.mjs";
import { banks, sectionMarkers, stride } from "../generated/recipes/music-lib/tidewire.mjs";
import { parseContainer } from "../tools/sunvox-codec.mjs";
import { readMusicNotes, renderMusicNote } from "../tools/music-notes.mjs";
import { noteNumber } from "../tools/sunvox-song-builder.mjs";

const path = recipe.outputs.full.file;
const song = parseContainer(readFileSync(path));

test("TIDEWIRE uses all 55 guarded Vorbis offsets with matching note labels", () => {
  assert.equal(recipe.issue, 115);
  assert.equal(song.patterns.length, 63);
  assert.equal(song.project.bpm, 120);
  const used = new Set();
  let count = 0;
  for (const [i, bank] of banks.entries()) {
    const m = song.modules[i + 1];
    assert.equal(m.type, "Vorbis player");
    assert.equal(m.name, bank.name);
    const ogg = Buffer.from(m.dataChunks[0].bytesBase64, "base64");
    assert.equal(ogg.toString("ascii", 0, 4), "OggS");
    assert(ogg.equals(readFileSync("recipes/samples/tidewire/" + bank.name + ".ogg")));
    for (const p of song.patterns.filter(p => p.position.y === i * 32)) {
      for (const [j, event] of p.events.entries()) {
        if (event.note === "noteOff") continue;
        const slot = noteNumber(event.note) - 60;
        assert.equal(event.module, i + 1);
        assert.equal(event.effect, "sampleOffset");
        assert.equal(event.parameter.offset256, stride * slot);
        const end = p.events[j + 1]?.line ?? p.lines;
        assert(end - event.line <= Math.ceil(bank.cuts[slot][2] * 8));
        used.add(bank.key + slot);
        count++;
      }
    }
  }
  assert.equal(used.size, 55);
  assert.equal(count, 122);
});

test("TIDEWIRE music markers match every musical section, including Last light", () => {
  const secondsPerLine = 60 * song.project.speed / (24 * song.project.bpm);
  const starts = new Set(song.patterns.map(pattern => pattern.position.x * secondsPerLine));
  const markers = new Map(song.patterns.map(p => [p.position.x * secondsPerLine, p.name.split(" / ")[0]]));
  assert.deepEqual(sectionMarkers.map(({ at, label }) => [at, label]), [...markers].sort((a, b) => a[0] - b[0]));
  assert.deepEqual(sectionMarkers.map(({ at }) => at), [...starts].sort((a, b) => a - b));
});

test("TIDEWIRE listening links match the start of their sections", async () => {
  const { html } = renderMusicNote((await readMusicNotes()).get(path));
  const links = [...html.matchAll(/href="(\/play\/[^"]+\/)\?t=([\d.]+)"/gu)];
  const sections = ["Platform", "Last light", "Rails", "Tunnel", "Shore", "Return"];
  assert.equal(links.length, sections.length);
  for (const [i, [, file, time]] of links.entries()) {
    const first = song.patterns.find(p => p.name.startsWith(sections[i] + " / "));
    assert.equal(file, "/play/tidewire/");
    assert.equal(first.position.x / 8, Number(time));
  }
});
