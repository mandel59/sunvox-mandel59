// TIDEWIRE (#115). The five Ogg banks contain the pre-edited clips below.
import assert from "node:assert/strict";
import { SongBuilder } from "../../../tools/sunvox-song-builder.mjs";

// Source times and processing describe how the recordings were cut.
// Wheels was sped up to fit a 2.062-second bar into two seconds.
const top = "highpass=f=215,highpass=f=195";
const brush = "highpass=f=310,highpass=f=280";
const soft = "lowpass=f=1150,lowpass=f=1400";
const veil = "highpass=f=245";
export const banks = [
  { key: "R", name: "Rain", color: "#ff9871", file: "rain", to: "echo", cuts: [
    // name, source offset, playback length, gain in dB, filter, fades in ms
    ["Window",   0.396, 4, 1, "", 12, 95],
    ["Pluck",    0.638, 2, 1, veil, 4, 60],
    ["Reply",    8.578, 2, 0, veil, 5, 60],
    ["Bend",    12.564, 2, -1, veil, 6, 90],
    ["Falling", 16.569, 4, 0, "", 6, 28],
    ["Ripple",  20.567, 4, 0, "", 7, 28],
    ["Climb",   24.565, 4, 0, "", 5, 28],
    ["Sky",     28.573, 4, 0, "", 5, 100],
    ["Hook",    16.569, 2, 0, top, 5, 90],
    ["Flight",  24.565, 4, 0, top, 5, 50],
    ["High",    32.574, 2, 0, top, 5, 75],
    ["Fall",    38.581, 2, 0, top, 6, 130],
    ["End",     44.088, 3.85, 1, "", 6, 230],
    ["Glint",    3.352, 0.75, 0, veil, 4, 50],
    ["Chord",    6.082, 1, 0, veil, 5, 85],
  ] },
  { key: "S", name: "Sea", color: "#72d8de", file: "sea", to: "water", cuts: [
    ["Glass",    4.142, 4, -1, "", 5, 100],
    ["Mist",     8.146, 4, 4, "", 35, 150],
    ["Light",   12.146, 4, -1, "", 5, 110],
    ["Shine",   16.150, 4, 0, "", 6, 70],
    ["Bubbles",  8.146, 2, 6, "", 10, 100],
    ["Answer",  10.146, 2, 4, "", 10, 100],
    ["Halo",    16.150, 2, 3, "", 8, 110],
    ["Shore",   20.152, 4, -1, "", 5, 24],
    ["Foam",    24.152, 4, -1, "", 5, 24],
    ["Crest",   36.152, 4, -1, "", 5, 24],
    ["Spray",   40.152, 4, -1, "", 5, 30],
    ["Drop",    16.15, 1, 2, "", 5, 60],
    ["Flare",   18.15, 1.5, 0, "", 4, 160],
  ] },
  { key: "B", name: "Bridge", color: "#a89bff", file: "bridge", to: "iron", cuts: [
    ["Signal",    1.721, 4, 1, soft, 6, 25],
    ["Sleepers",  1.721, 4, 1, "", 5, 23],
    ["Rivet",     5.72, 2, 1, "", 5, 23],
    ["Depart",    9.72, 4, 1, "", 5, 23],
    ["Span A",   15.72, 4, 0, "", 5, 18],
    ["Span B",   19.72, 4, 0, "", 5, 18],
    ["Span C",   23.72, 4, 0, "", 5, 18],
    ["Brake",    27.72, 2, 0, "", 5, 22],
    ["Rush A",   31.72, 4, -1, "", 5, 18],
    ["Rush B",   35.72, 4, -1, "", 5, 18],
    ["Rush C",   39.72, 4, -1, "", 5, 18],
    ["Release",  43.72, 4, -1, "", 5, 60],
    ["Hiss",      0.00, 1.71, -1, brush, 5, 115],
    ["Pulse",     1.72, 2, 1, "lowpass=f=290", 5, 27],
  ] },
  { key: "W", name: "Wheels", color: "#ffd066", file: "wheels", to: "booth", rate: 1.031, cuts: [
    ["Steel",   17.655, 2, 1, brush, 4, 12],
    ["Rails",   19.717, 2, 1, brush, 4, 12],
    ["Track",    2.192, 2, 1, brush, 4, 12],
    ["Clatter", 15.58,  2, 0, "highpass=f=115", 5, 20],
    ["Toms",    16.614, 1, 0, "highpass=f=105", 4, 18],
    ["Roll",    32.087, 1, 0, "highpass=f=135", 4, 26],
    ["Brush",    0.013, 0.75, -1, brush, 3, 38],
    ["Ghost",   18.681, 1, 0, brush, 4, 18],
    ["Crash",   17.653, 1, -1, brush, 4, 110],
  ] },
  { key: "A", name: "Air", color: "#99e2b0", file: "sea", to: "water", cuts: [
    ["Fog",      0.00, 4, 14, "", 160, 300],
    ["Backwash", 0.00, 4, 13, "areverse", 650, 180],
    ["Swell",    8.16, 2, 4, "areverse,highpass=f=490", 320, 100],
    ["Wake",     6.14, 2, -1, "areverse,highpass=f=385", 440, 120],
  ] },
];

// A row is an eight-second edit. Each item gives the time within the edit,
// the clip and its fader value. Unused lanes stay empty on the timeline.
const edits = [
  ["Platform", {
    R: [[0,"Window",108]], S: [[4,"Mist",105]],
    B: [[4,"Signal",86]], A: [[0,"Fog",104]], W: [[7.25,"Brush",41]],
  }],
  ["Board", {
    S: [[0,"Glass",103],[6,"Halo",91]], R: [[4,"Pluck",105],[7.25,"Glint",86]],
    B: [[0,"Sleepers",109],[4,"Rivet",111],[6,"Rivet",105]],
    W: [[4,"Steel",48],[7,"Toms",70]], A: [[6,"Swell",60]],
  }],
  ["Rails", {
    R: [[0,"Pluck",118],[2,"Reply",115],[4,"Bend",96]],
    S: [[6,"Halo",108]], B: [[0,"Span A",120],[4,"Span B",120]],
    W: [[0,"Crash",50],[4,"Track",36],[7,"Ghost",42]],
  }],
  ["Junction", {
    R: [[0,"Hook",114],[2,"Flight",105]], S: [[6,"Flare",112]],
    B: [[0,"Span C",120],[4,"Brake",120]], W: [[0,"Steel",52],[2,"Rails",50],[7,"Roll",90]],
    A: [[4,"Wake",76]],
  }],
  ["Crossing", {
    R: [[0,"Falling",119],[4,"Ripple",121]], B: [[0,"Pulse",95],[2,"Pulse",95],[4,"Signal",97]],
    W: [[0,"Steel",90],[2,"Rails",90],[4,"Track",88],[6,"Steel",92]],
    S: [[3.0,"Drop",55]], A: [[0,"Fog",74]],
  }],
  ["Sparks", {
    R: [[0,"Climb",120],[4,"Sky",120]], W: [[0,"Track",89],[2,"Rails",87],[4,"Steel",94],[6,"Clatter",95]],
    B: [[0,"Sleepers",105],[4,"Rivet",104]], A: [[4,"Backwash",95]],
  }],
  ["Tunnel", {
    R: [[0,"End",104],[7.25,"Glint",66]], S: [[4,"Glass",98]],
    A: [[0,"Fog",110],[4,"Backwash",76]], B: [[6,"Hiss",53]],
  }],
  ["Daylight", {
    S: [[0,"Light",107],[4,"Shine",115]], R: [[2,"Pluck",77]],
    B: [[0,"Signal",104],[4,"Depart",103]], W: [[4,"Steel",52],[7,"Roll",88]],
    A: [[6,"Wake",70]],
  }],
  ["Shore", {
    S: [[0,"Shore",120],[4,"Foam",121]], R: [[4,"Glint",93],[6,"Chord",81]],
    W: [[0,"Crash",62],[2,"Rails",65],[4,"Track",70],[6,"Steel",70]],
    B: [[0,"Hiss",59]], A: [[4,"Backwash",75]],
  }],
  ["Open sea", {
    S: [[0,"Crest",121],[4,"Spray",121]], R: [[0,"Fall",88],[4,"Pluck",84],[7.25,"Glint",77]],
    W: [[0,"Steel",75],[2,"Track",75],[4,"Rails",70],[7,"Toms",83]],
    A: [[6,"Swell",90]],
  }],
  ["Return", {
    B: [[0,"Rush A",114],[4,"Rush B",114]], R: [[0,"Hook",119],[2,"High",107],[4,"Bend",115]],
    S: [[6,"Answer",123]], W: [[0,"Crash",70],[3,"Ghost",50],[4,"Track",48],[6,"Rails",55]],
  }],
  ["Overpass", {
    B: [[0,"Rush C",115],[4,"Release",115]], R: [[0,"Pluck",117],[2,"Flight",110],[6,"Fall",102]],
    S: [[0,"Drop",81],[6,"Bubbles",93]], W: [[0,"Steel",63],[2,"Rails",63],[4,"Track",62],[7,"Roll",77]],
    A: [[4,"Backwash",80]],
  }],
  ["Coast", {
    R: [[0,"Sky",116],[7.25,"Glint",81]], S: [[4,"Mist",113]],
    B: [[0,"Sleepers",108],[4,"Signal",92]], W: [[0,"Crash",51],[2,"Rails",40]],
    A: [[4,"Fog",88]],
  }],
  ["Last light", {
    R: [[0,"Window",102],[4,"End",94]], S: [[2,"Bubbles",68]],
    A: [[0,"Backwash",81],[4,"Fog",87]],
  }],
];

export const durationSeconds = edits.length * 8 + 4;
// Public section metadata for clients of this edit. No audio needs to be loaded.
export const sectionMarkers = edits.map(([label], index) => ({
  id: label.toLowerCase().replaceAll(" ", "-"), label, at: index * 8,
}));

// SunVox effect 09 addresses 256-frame blocks. A 0x300 step leaves at
// least 458 ms of guard silence after the longest (four-second) slice.
export const stride = 0x300;
export function buildVorbisProject(pages) {
  const players = banks.map(({ name }) => ({
    type: "Vorbis player", name,
    // Match the Sampler's centre gain at the same pattern velocity.
    controllers: { volume: 128, originalSpeed: "on", polyphony: 1, repeat: "off", ignoreNoteOff: "off" },
    dataChunks: [{ index: 0, bytesBase64: pages.get(name).toString("base64") }],
  }));

  const song = new SongBuilder({ name: "TIDEWIRE / 潮待ち線", bpm: 120, speed: 6, globalVolume: 256 });
  const used = new Set();
  for (const [i, bank] of banks.entries()) {
    song.addModule(bank.key, { ...players[i], color: bank.color, to: bank.to });
    song.place(bank.key, 75, [0, 145, 435, 580, 290][i]);
  }
  function fx(key, type, name, x, y, color, controllers, to) {
    song.addModule(key, { type, name, controllers, color, to });
    song.place(key, x, y);
  }
  fx("echo", "Echo", "Window", 330, 0, "#ff9871", {
    dry: 256, wet: 38, feedback: 77, delay: 18, delayUnit: "tick",
    rightChannelOffsetValue: 10923, filter: "lp6db", filterFreq: 5600,
  }, "water");
  fx("water", "Reverb", "Sea glass", 566, 145, "#72d8de", {
    dry: 256, wet: 30, feedback: 196, damp: 152, roomSize: 28, randomSeed: 115, allpassFilter: "improved",
  }, "mix");
  fx("iron", "EQ", "Bridge EQ", 566, 435, "#a89bff", { low: 235, middle: 257, high: 250 }, "mix");
  fx("booth", "Reverb", "Railcar", 566, 580, "#ffd066", {
    dry: 256, wet: 16, feedback: 121, roomSize: 9, randomSeed: 115,
  }, "mix");
  fx("mix", "Compressor", "Print", 800, 290, "#e6e8f2", {
    volume: 488, threshold: 110, slope: 98, attack: 1, release: 100, mode: "peak",
  }, "output");
  song.place("output", 1020, 290);

  for (const [section, [name, lanes]] of edits.entries()) {
    for (const [i, bank] of banks.entries()) {
      const items = lanes[bank.key];
      if (!items) continue;
      const part = song.pattern({
        name: name + " / " + bank.name, x: 64 * section, y: i * 32, tracks: 1,
        lines: section === edits.length - 1 ? 96 : 64, // two extra bars for the room to decay
        color: { foreground: "#152438", background: bank.color },
      });
      let end = 0;
      for (const [offset, label, fader] of items) {
        const index = bank.cuts.findIndex(c => c[0] === label);
        assert(index >= 0 && offset >= end && Number.isInteger(offset * 8), name + " / " + label);
        end = offset + bank.cuts[index][2];
        assert(end <= 8);
        used.add(bank.key + index);
        part.note({
          line: offset * 8, track: 0, module: bank.key, note: 60 + index, velocity: fader,
          effect: "sampleOffset", parameter: { offset256: index * stride }, gate: Math.ceil(bank.cuts[index][2] * 8),
        });
      }
    }
  }
  assert.equal(used.size, banks.reduce((count, bank) => count + bank.cuts.length, 0), "Unused sample");
  const doc = song.build({ selectedModule: 1 });
  doc.project.version = doc.project.baseVersion = 0x02010400;
  doc.project.view = { moduleScale: 256, moduleZoom: 134, xOffset: -140, yOffset: -150 };
  // 16 x 16 timeline icons follow each sampler across section boundaries.
  const icons = {
    R: [0x0000,0x0180,0x0180,0x03c0,0x0660,0x0660,0x0c30,0x1818,0x1818,0x1998,0x1988,0x0c30,0x0660,0x03c0,0x0000,0x0000],
    S: [0x0000,0x0000,0x0000,0x0e70,0x1ff8,0x318c,0x0000,0x0e70,0x1ff8,0x318c,0x0000,0x0e70,0x1ff8,0x318c,0x0000,0x0000],
    B: [0x0000,0x0000,0x0810,0x0810,0x1c38,0x2a54,0x4992,0x0810,0x2a54,0x2a54,0x7ffe,0x7ffe,0x0810,0x0810,0x1c38,0x0000],
    W: [0x0000,0x07e0,0x1ff8,0x399c,0x318c,0x6426,0x6246,0x7ffe,0x7ffe,0x6246,0x6426,0x318c,0x399c,0x1ff8,0x07e0,0x0000],
    A: [0x0000,0x0180,0x0180,0x0180,0x03c0,0x03c0,0x0e70,0x7c3e,0x7c3e,0x0e70,0x03c0,0x03c0,0x0180,0x0180,0x0180,0x0000],
  };
  for (const pattern of doc.patterns) {
    const key = banks[pattern.position.y / 32].key;
    const icon = Buffer.alloc(32);
    icons[key].forEach((row, i) => icon.writeUInt16LE(row, 2 * i));
    pattern.iconBase64 = icon.toString("base64");
  }
  return doc;
}
