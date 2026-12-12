// DOUBLE TAKE / 二度見 (#111). Garage pop in F-sharp minor, 128 BPM.
// npm run sunvox:music-recipe -- generated/recipes/music/double-take.mjs
import { TEXT_FORMAT } from "../../../tools/sunvox-codec.mjs";
import { instruments } from "../music-lib/double-take/instruments.mjs";
import { blue, coral, form, gold, mint, pink, section } from "../music-lib/double-take/score.mjs";

function mixer() {
  const modules = [], id = {};
  function add(key, body, color, x, y, from = []) {
    id[key] = modules.length;
    modules.push({
      ...body,
      color,
      position: { x, y, z: 0 },
      ...(from.length ? { inputs: from.map((src, slot) => ({ slot, module: id[src] })) } : {}),
    });
  }
  add("out", { name: "Output", flags: { exists: true, output: true } }, "#eeeeee", 1450, 650);
  for (const [i, [key, body]] of Object.entries(instruments()).entries()) {
    add(key, body, [coral, coral, gold, gold, mint, mint, blue, blue, blue, pink, pink, pink, pink][i], 100, i * 106);
  }
  add(
    "duck",
    {
      type: "Compressor",
      name: "Kick pocket",
      controllers: {
        volume: 256,
        threshold: 45,
        slope: 90,
        attack: 2,
        release: 94,
        mode: "peak",
        sideChainInput: 1,
      },
    },
    mint,
    545,
    590,
    ["kick", "bass", "slide", "saw", "pad", "keys"],
  );
  add(
    "delay",
    {
      type: "Echo",
      name: "3/16 throw",
      controllers: {
        dry: 256,
        wet: 43,
        feedback: 90,
        delay: 18,
        rightChannelOffset: "on",
        delayUnit: "tick",
        rightChannelOffsetValue: 10923,
        filter: "lp6db",
        filterFreq: 4900,
      },
    },
    pink,
    545,
    1115,
    ["do", "ya", "glass", "air"],
  );
  const room = (name, dry, wet, feedback, roomSize) => ({
    type: "Reverb",
    name,
    controllers: {
      dry,
      wet,
      feedback,
      damp: 148,
      stereoWidth: 256,
      freeze: "off",
      mode: "hq",
      allpassFilter: "improved",
      roomSize,
      randomSeed: 59,
    },
  });
  add("hall", room("Candy hall", 256, 46, 205, 34), pink, 836, 1070, ["delay"]);
  add("drums", room("Small booth", 256, 19, 132, 10), coral, 545, 163, ["snare", "tops"]);
  add(
    "master",
    {
      type: "Compressor",
      name: "Print",
      controllers: {
        volume: 236,
        threshold: 176,
        slope: 91,
        attack: 1,
        release: 100,
        mode: "peak",
        sideChainInput: 0,
      },
    },
    "#efebea",
    1160,
    650,
    ["kick", "drums", "fx", "duck", "hall"],
  );
  modules[0].inputs = [{ slot: 0, module: id.master }];
  return { modules, id };
}

function project(short, title) {
  const { modules, id } = mixer();
  const patterns = [];
  let x = 0;
  for (const index of short ? [4, 5] : form.keys()) {
    patterns.push(...section(index, x, id));
    x += form[index][1].length * 96;
  }
  return {
    format: TEXT_FORMAT,
    magic: "SVOX",
    headerTailHex: "00000000",
    project: {
      version: 0x02010400,
      baseVersion: 0x02010400,
      name: title,
      flags: {},
      syncFlags: { midiStartStopContinue: true, otherStartStopContinue: true },
      bpm: 128,
      speed: 1,
      globalVolume: 256,
      timeline: { grid: 24, grid2: 4 },
      view: { moduleScale: 256, moduleZoom: 115, xOffset: -200, yOffset: -220 },
      restartPosition: 0,
      selectedModule: id.ya,
      lastSelectedGenerator: id.ya,
      currentPattern: 0,
      currentPatternTrack: 0,
      currentPatternLine: 0,
    },
    patterns,
    modules,
    trailingChunks: [],
  };
}

function output(short) {
  const stem = short ? "double-take-15s" : "double-take";
  const title = short ? "DOUBLE TAKE / 15s" : "DOUBLE TAKE";
  const bars = short ? 8 : 66;
  return {
    title,
    file: "generated/music/" + stem + ".sunvox",
    summaryFile: "var/music-recipe/" + stem + ".summary.json",
    params: {
      bpm: 128,
      bars,
      key: "F# minor",
      form: short ? "Eight-bar chorus loop" : form.map(([name]) => name).join(" / "),
    },
    verification: {
      durationSeconds: bars * 240 / 128,
      requireAudio: true,
      maxClippedSamples: 0,
      maxLeadingSilenceSeconds: 0.02,
    },
    buildDocument: () => project(short, title),
  };
}

/** @satisfies {import("../../../tools/sunvox-music-recipe.d.ts").SunVoxMusicRecipe} */
export const recipe = {
  schemaVersion: 1,
  issue: 111,
  tags: ["research:generated-music", "style:garage-pop"],
  outputs: { full: output(false), loop: output(true) },
};

export default recipe;
