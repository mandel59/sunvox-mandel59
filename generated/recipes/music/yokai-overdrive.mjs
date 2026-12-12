// 百鬼爆走 / YOKAI OVERDRIVE (#112). Build the five SunSynth voices first.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseContainer, TEXT_FORMAT } from "../../../tools/sunvox-codec.mjs";
import instruments from "../sunvox-edit/yokai-overdrive.mjs";
import { kit } from "../music-lib/yokai-overdrive/festival.mjs";
import { score } from "../music-lib/yokai-overdrive/score.mjs";

function buildDocument({ assetRoot = "." }) {
  const ink = "#efecff",
    red = "#ff395f",
    yellow = "#ffdb51",
    blue = "#76c9ff",
    violet = "#af93ff",
    mint = "#1aeec6",
    orange = "#ff8940";
  const modules = [], id = {};
  function place(key, body, x, y, from = []) {
    id[key] = modules.length;
    modules.push({
      ...body,
      position: { x, y, z: 0 },
      ...(from.length
        ? {
          inputs: from.map((k, slot) => {
            if (!(k in id)) throw Error(k);
            return { slot, module: id[k] };
          }),
        }
        : {}),
    });
  }
  function add(key, type, name, controllers, color, x, y, ...from) {
    place(key, { type, name, controllers, color }, x, y, from);
  }
  function room(key, name, wet, feedback, roomSize, x, y, ...from) {
    add(
      key,
      "Reverb",
      name,
      {
        dry: 256,
        wet,
        feedback,
        damp: 160,
        stereoWidth: 256,
        mode: "hq",
        allpassFilter: "improved",
        roomSize,
        randomSeed: 853,
      },
      violet,
      x,
      y,
      ...from,
    );
  }
  function comp(key, name, volume, threshold, slope, attack, release, sideChainInput, x, y, ...from) {
    add(
      key,
      "Compressor",
      name,
      { volume, threshold, slope, attack, release, mode: "peak", sideChainInput },
      ink,
      x,
      y,
      ...from,
    );
  }
  place("out", { name: "Output", flags: { exists: true, output: true }, color: ink }, 1870, 740);
  const hits = kit();
  place("kick", { ...hits.kick, color: red }, 0, 50);
  place("skin", { ...hits.skin, color: orange }, 0, 190);
  place("tin", { ...hits.tin, color: yellow }, 0, 330);
  place("wind", { ...hits.wind, color: blue }, 0, 470);
  add(
    "big",
    "Kicker",
    "Shrine quake",
    { waveform: "sin", volume: 68, release: 54, boost: 144, acceleration: 350, polyphony: 1, noClick: "on" },
    red,
    0,
    610,
  );
  for (const [tag, y] of Object.entries({ oni: 760, pad: 910, koto: 1060, fox: 1210, chip: 1360 })) {
    // Embed the exact exported instrument body, then trim with the external mix.
    const file = resolve(assetRoot, instruments.outputs[tag].file);
    const { module } = parseContainer(readFileSync(file));
    delete module.flags.selected;
    place(tag, module, 0, y);
  }
  place("crowd", { ...hits.crowd, color: mint }, 0, 1510);
  add(
    "repeat",
    "Loop",
    "Broken drum",
    {
      length: 6,
      channels: "stereo",
      repeat128Endless: 0,
      mode: "pingPong",
      lengthUnit: "tick",
      maxBufferSize: 2,
      onNoteOn: "restart",
    },
    orange,
    250,
    190,
    "skin",
  );
  room("room", "Shrine steps", 25, 152, 11, 510, 260, "repeat", "tin");
  add(
    "crush",
    "Distortion",
    "Broken radio",
    { type: "saturation3", power: 55, volume: 29, bitDepth: 10, freq: 20100, interpolation: "linear" },
    orange,
    480,
    85,
    "repeat",
  );
  add("drumBus", "EQ", "Snap", { low: 255, middle: 243, high: 267 }, orange, 855, 213, "room", "crush");
  add("subBus", "EQ", "Throat EQ", { low: 257, middle: 220, high: 207 }, red, 388, 760, "oni");
  add(
    "air",
    "Filter Pro",
    "No mud",
    { type: "hp", freq: 225, q: 11700, rolloff: "db24", mode: "stereoSmoothing" },
    violet,
    330,
    910,
    "pad",
  );
  add("widen", "Amplifier", "Lanterns", { volume: 135, stereoWidth: 200 }, violet, 570, 910, "air");
  comp("pump", "Kick sidechain", 229, 51, 87, 2, 96, 1, 910, 765, "kick", "subBus", "widen");
  add(
    "orbit",
    "LFO",
    "Lantern orbit",
    { type: "panning", amplitude: 94, freq: 72, frequencyUnit: "tick", waveform: "sin", channels: "stereo" },
    yellow,
    310,
    1060,
    "koto",
    "chip",
  );
  add(
    "tape",
    "Echo",
    "3 against 4",
    {
      dry: 235,
      wet: 61,
      feedback: 109,
      delay: 18,
      delayUnit: "tick",
      rightChannelOffset: "on",
      rightChannelOffsetValue: 10923,
      filter: "lp6db",
      filterFreq: 4300,
    },
    yellow,
    555,
    1060,
    "orbit",
  );
  add("reed", "Amplifier", "Fox trim", { volume: 181, stereoWidth: 150 }, orange, 320, 1210, "fox");
  add(
    "radio",
    "Loop",
    "Stolen voice",
    {
      length: 5,
      repeat128Endless: 0,
      mode: "normal",
      lengthUnit: "tick",
      channels: "stereo",
      maxBufferSize: 2,
      onNoteOn: "restart",
    },
    mint,
    310,
    1510,
    "crowd",
  );
  add(
    "pitch",
    "Pitch shifter",
    "Mirror voice",
    { volume: 69, pitch: 480, feedback: 14, grainSize: 50, mode: "hq" },
    mint,
    511,
    1640,
    "radio",
  );
  add(
    "throw",
    "Echo",
    "Spirit throw",
    {
      dry: 252,
      wet: 40,
      feedback: 97,
      delay: 30,
      delayUnit: "tick",
      rightChannelOffset: "on",
      rightChannelOffsetValue: 19700,
      filter: "lp6db",
      filterFreq: 3980,
    },
    orange,
    775,
    1290,
    "reed",
    "radio",
    "pitch",
  );
  room("cloud", "Paper sky", 42, 198, 39, 1050, 1135, "throw", "tape");
  add(
    "mix",
    "Filter Pro",
    "Portal",
    { type: "lp", freq: 21000, q: 12300, response: 505, mode: "stereoSmoothing", rolloff: "db24" },
    blue,
    1300,
    750,
    "kick",
    "big",
    "drumBus",
    "pump",
    "cloud",
    "wind",
  );
  add(
    "brake",
    "Pitch shifter",
    "Tape brake",
    {
      volume: 256,
      pitch: 600,
      pitchScale: 100,
      grainSize: 91,
      mode: "hq",
      feedback: 0,
      bypassIfPitch0: "fastTransition",
    },
    blue,
    1480,
    750,
    "mix",
  );
  comp("master", "Red seal", 207, 166, 98, 1, 89, 0, 1670, 750, "brake");
  modules[0].inputs = [{ module: id.master, slot: 0 }];

  const { patterns } = score(id);
  return {
    format: TEXT_FORMAT,
    magic: "SVOX",
    headerTailHex: "00000000",
    project: {
      version: 0x02010400,
      baseVersion: 0x02010400,
      name: "YOKAI OVERDRIVE",
      flags: {},
      syncFlags: { midiStartStopContinue: true, otherStartStopContinue: true },
      bpm: 180,
      speed: 1,
      globalVolume: 256,
      timeline: { grid: 24, grid2: 4 },
      view: { moduleScale: 256, moduleZoom: 101, xOffset: -170, yOffset: -330 },
      restartPosition: 0,
      selectedModule: id.oni,
      lastSelectedGenerator: id.oni,
      currentPattern: 0,
      currentPatternTrack: 0,
      currentPatternLine: 0,
    },
    patterns,
    modules,
    trailingChunks: [],
  };
}

/** @satisfies {import("../../../tools/sunvox-music-recipe.d.ts").SunVoxMusicRecipe} */
export const recipe = {
  schemaVersion: 1,
  issue: 112,
  tags: ["research:generated-music", "style:breakcore"],
  outputs: {
    full: {
      title: "YOKAI OVERDRIVE",
      file: "generated/music/yokai-overdrive.sunvox",
      summaryFile: "var/music-recipe/yokai-overdrive.summary.json",
      params: { bpm: 180, bars: 82, key: "G minor", meters: ["4/4", "7/8", "5/8"] },
      verification: {
        // 82 bars minus two shortened pairs (4 beats), plus 8 beats for decay.
        durationSeconds: (82 * 4 - 4 + 8) * 60 / 180,
        requireAudio: true,
        maxClippedSamples: 0,
        maxLeadingSilenceSeconds: 0.02,
      },
      buildDocument,
    },
  },
};

export default recipe;
