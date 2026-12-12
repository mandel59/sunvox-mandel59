// Five instruments for YOKAI OVERDRIVE. Controllers are exposed in performance order.
const out = "generated/instruments";
const names = {
  oni: "Oni Throat",
  fox: "Foxfire Reed",
  koto: "Wire Koto",
  pad: "Paper Moon",
  chip: "Glitch Cicada",
};

function voice(id, color, volume, build) {
  const name = names[id];
  return {
    kind: "sunsynth",
    file: out + "/" + name + ".sunsynth",
    create: { module: "MetaModule", name, volume, bpm: 180, tpl: 1, color },
    apply(s) {
      const p = s.embeddedProject();
      const sink = p.setOutput({ name: "Output", position: { x: 1050, y: 400, z: 0 } });
      function node(type, name, controllers, x, y, ...sources) {
        const mod = p.addModule(type, { name, color, position: { x, y, z: 0 }, controllers });
        sources.forEach((v, slot) => p.connect(v, mod, { slot }));
        return mod;
      }
      const input = node("MultiSynth", "Notes", {}, 0, 400);
      function finish(...parts) {
        parts.forEach((part, slot) => p.connect(part, sink, { slot }));
      }
      const osc = (label, c, y, bus = input) =>
        node(
          "Analog generator",
          label,
          { attack: 1, release: 15, mode: "hq", osc2Volume: 0, polyphony: 6, ...c },
          280,
          y,
          bus,
        );
      build({ node, input, osc, finish, expose: (k, m, c) => s.expose(k, m, c) });
    },
  };
}

const oni = voice("oni", "#fd365c", 210, ({ node, input, osc, finish, expose }) => {
  // Keep the sine floor steady while the upper harmonics speak.
  const sine = osc("Seismic", { waveform: "sin", volume: 105, release: 10, polyphony: 2, mode: "hqMono" }, 180);
  const jaw = osc("Split reed", {
    waveform: "saw",
    volume: 122,
    osc2Volume: 22800,
    osc2Pitch: 990,
    dutyCycle: 398,
    filter: "lp12db",
    filterFreq: 8200,
    filterExpFreq: "off",
    polyphony: 2,
    mode: "hqMono",
    release: 9,
  }, 400);
  const snarl = node(
    "FM",
    "Bronze",
    {
      cVolume: 59,
      mVolume: 76,
      mSelfModulation: 40,
      cFreqRatio: 2,
      mFreqRatio: 3,
      cAttack: 0,
      cDecay: 24,
      cSustain: 98,
      cRelease: 9,
      mAttack: 0,
      mDecay: 46,
      mSustain: 66,
      mRelease: 9,
      polyphony: 2,
    },
    280,
    620,
    input,
  );
  const drive = node("Distortion", "Fangs", { type: "saturation3", power: 114, volume: 164 }, 470, 510, jaw, snarl);
  const mouth = node(
    "Vocal filter",
    "A E I O U",
    {
      volume: 432,
      intensity: 173,
      formantWidth: 117,
      voiceType: "bass",
      vowelPosition: 20,
      formants: 4,
      channels: "mono",
    },
    670,
    510,
    drive,
  );
  const teeth = node(
    "Filter Pro",
    "Bite",
    { type: "lp", freq: 4600, q: 12500, mode: "monoSmoothing", response: 260, rolloff: "db24" },
    870,
    510,
    mouth,
  );
  finish(sine, teeth);
  expose("Vowel", mouth, "vowelPosition");
  expose("Snarl", snarl, "mVolume");
  expose("Bite", teeth, "freq");
  expose("Sub", sine, "volume");
  expose("Talk", mouth, "volume");
});

const fox = voice("fox", "#ff9146", 212, ({ node, input, osc, finish, expose }) => {
  const core = osc("Nasal pulse", {
    waveform: "square",
    volume: 46,
    dutyCycle: 303,
    osc2Pitch: 1006,
    osc2Volume: 11300,
    attack: 1,
    release: 13,
    filter: "lp24db",
    filterFreq: 4100,
    filterExpFreq: "off",
    filterResonance: 140,
  }, 235);
  const air = osc("Bamboo", { waveform: "sin", volume: 50, noise: 5, attack: 2, release: 20 }, 420);
  const over = node(
    "FM",
    "Reed chirp",
    {
      cVolume: 44,
      mVolume: 37,
      cFreqRatio: 2,
      mFreqRatio: 3,
      cAttack: 1,
      cDecay: 14,
      cSustain: 14,
      cRelease: 13,
      mAttack: 0,
      mDecay: 18,
      mSustain: 3,
      mRelease: 9,
      mode: "hq",
    },
    280,
    615,
    input,
  );
  const vib = node("Vibrato", "Finger bend", { amplitude: 3, freq: 392, channels: "mono" }, 540, 400, core, air, over);
  const spread = node(
    "Delay",
    "Twin flame",
    { dry: 256, wet: 48, delayUnit: "ms", delayL: 11, delayR: 18, volumeL: 195, volumeR: 230, feedback: 400 },
    793,
    400,
    vib,
  );
  finish(spread);
  expose("Reed width", core, "dutyCycle");
  expose("Brightness", core, "filterFreq");
  expose("Vibrato", vib, "amplitude");
  expose("Octave", over, "cVolume");
  expose("Breath", air, "noise");
});

function op(volume, freqMul, decay, extra = {}) {
  return {
    volume,
    attack: 1,
    decay,
    sustainLevel: 0,
    release: 115,
    attackCurve: "negExp1",
    decayCurve: "exp2",
    releaseCurve: "exp1",
    sustain: "off",
    waveform: "sin",
    freqMul,
    volumeScaling: 128,
    velocitySensitivity: 192,
    ...extra,
  };
}
const koto = voice("koto", "#ffd64c", 220, ({ node, input, osc, finish, expose }) => {
  const wire = node(
    "FMX",
    "Steel strings",
    {
      volume: 14600,
      polyphony: 10,
      sampleRate: "native",
      channels: "stereo",
      adsrSmoothTransitions: "restartVolumeChange",
      noiseFilter: 32768,
      envelopeGain: 1000,
      operators: [
        op(9700, 7490, 140, { outputMode: 8 }),
        op(20950, 2995, 510, { outputMode: 8, selfMod: 860 }),
        op(23800, 1000, 1850, { outputMode: 1 }),
        op(11400, 2003, 820, { outputMode: 1 }),
        op(5300, 4031, 320),
      ],
    },
    270,
    285,
    input,
  );
  const nail = osc("Plectrum", {
    waveform: "violetNoise",
    volume: 24,
    attack: 0,
    release: 5,
    sustain: "off",
    filter: "bp12db",
    filterFreq: 5200,
  }, 555);
  const wood = node(
    "Filter Pro",
    "Resonator",
    { type: "lp", freq: 8200, q: 11100, mode: "stereoSmoothing", response: 240 },
    525,
    400,
    wire,
    nail,
  );
  const doubled = node(
    "Delay",
    "Hands",
    { dry: 245, wet: 65, delayUnit: "ms", delayL: 27, delayR: 42, feedback: 1800 },
    775,
    400,
    wood,
  );
  finish(doubled);
  expose("Wood", wood, "freq");
  expose("Pluck", nail, "volume");
  expose("Strings", wire, "volume");
  expose("Width", doubled, "wet");
});

const pad = voice("pad", "#a488ff", 218, ({ node, osc, finish, expose }) => {
  const string = (side, pan, detune, y) =>
    osc(side, {
      waveform: "saw",
      volume: 46,
      panning: pan,
      attack: 9,
      release: 72,
      osc2Volume: 23800,
      osc2Pitch: detune,
      polyphony: 12,
    }, y);
  const left = string("Paper", 46, 986, 180), right = string("Lantern", 210, 1010, 400);
  const halo = osc("Core", { waveform: "triangle", volume: 36, attack: 5, release: 81, polyphony: 12 }, 620);
  const bloom = node(
    "Filter Pro",
    "Tide",
    {
      type: "lp",
      freq: 6400,
      q: 13200,
      mode: "stereoSmoothing",
      rolloff: "db24",
      response: 118,
      lfoFreq: 19,
      lfoAmp: 490,
    },
    532,
    400,
    left,
    right,
    halo,
  );
  const flange = node(
    "Flanger",
    "Milk glass",
    { dry: 221, wet: 73, feedback: 71, delay: 275, response: 4, lfoFreq: 6, lfoAmp: 84, lfoWaveform: "sin" },
    790,
    400,
    bloom,
  );
  finish(flange);
  expose("Tide", bloom, "freq");
  expose("Resonance", bloom, "q");
  expose("Swirl", flange, "wet");
  expose("Left detune", left, "osc2Pitch");
  expose("Right detune", right, "osc2Pitch");
});

const chip = voice("chip", "#3cf8bc", 192, ({ node, input, osc, finish, expose }) => {
  const wing = osc("Broken wing", {
    waveform: "square",
    volume: 35,
    dutyCycle: 178,
    osc2Pitch: 1499,
    osc2Volume: 18200,
    osc2Mode: "mul",
    release: 14,
    sustain: "off",
  }, 280);
  const tine = node(
    "FM",
    "Needle",
    {
      cVolume: 125,
      mVolume: 64,
      cFreqRatio: 1,
      mFreqRatio: 7,
      mSelfModulation: 17,
      cAttack: 0,
      cDecay: 60,
      cSustain: 0,
      cRelease: 13,
      mAttack: 1,
      mDecay: 22,
      mSustain: 0,
      mRelease: 5,
      mode: "hq",
    },
    280,
    535,
    input,
  );
  const low = node(
    "Distortion",
    "Packet loss",
    { type: "clipping", power: 12, volume: 104, bitDepth: 6, freq: 15500, interpolation: "linear" },
    515,
    400,
    wing,
    tine,
  );
  const ping = node(
    "Filter Pro",
    "Shell",
    { type: "bpConstPeakGain", freq: 2580, q: 6500, mix: 16500, mode: "stereoSmoothing" },
    773,
    400,
    low,
  );
  finish(ping);
  expose("Crush", low, "freq");
  expose("Bell", tine, "mVolume");
  expose("Wing", wing, "dutyCycle");
  expose("Shell", ping, "freq");
});
/** @satisfies {import("../../../tools/sunvox-edit-recipe.d.ts").SunVoxEditRecipe} */
export const recipe = { schemaVersion: 1, issue: 112, outputs: { oni, fox, koto, pad, chip } };

export default recipe;
