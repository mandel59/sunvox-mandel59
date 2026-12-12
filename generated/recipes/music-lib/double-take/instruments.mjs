// Original one-shots and playable multisamples for DOUBLE TAKE.
// A SunVox Sampler plays C6 at 522.6875 * 2^6 frames/second.
// Our score and the multisample roots use MIDI numbering (middle C = 60).
const rate = 33452;
const tau = 2 * Math.PI;
const { sin, exp, tanh, abs, min, max } = Math;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const ramp = (x) => max(0, min(1, x));
const decay = (t, length) => exp(-max(0, t) / length);

function noiseSource(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed / 2147483648;
  };
}

function lowPass() {
  let y = 0;
  return (x, f) => y += (1 - exp(-tau * f / rate)) * (x - y);
}

function band(f, q) {
  const w = tau * f / rate;
  const a = sin(w) / (2 * q);
  const b = 2 * Math.cos(w);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => {
    const y = (a * (x - x2) + b * y1 - (1 - a) * y2) / (1 + a);
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

function sound(root, name, duration, channels, makeVoice) {
  const frames = Math.round(rate * duration);
  const wave = new Float32Array(frames * channels);
  let peak = 0;
  for (let c = 0; c < channels; ++c) {
    const seed = 0x589c2f ^ (root * 5879 + 13357 * c);
    const voice = makeVoice(noiseSource(seed), c ? 1 : -1);
    const dc = lowPass();
    for (let i = 0; i < frames; i++) {
      const x = voice(i / rate);
      const y = (x - dc(x, 12)) * ramp(i / 9) * ramp((frames - i - 1) / 320);
      wave[i * channels + c] = y;
      peak = max(peak, abs(y));
    }
  }
  if (!(peak > 0)) throw new Error("Invalid waveform: " + name);
  const pcm = Buffer.alloc(wave.length * 2);
  for (let i = 0; i < wave.length; i++) pcm.writeInt16LE(Math.round(31600 * wave[i] / peak), 2 * i);
  return { root, name, frames, channels, pcm };
}

// Store dry, individual notes. Every note, drum hit and chord is sequenced in SunVox.
function bank(name, volume, releaseTicks, samples, panning = 128) {
  const sampleMap = Array.from({ length: 128 }, (_, n) => {
    const distance = (i) => abs(samples[i].root - n - 12);
    return samples.reduce((best, _, i) => distance(i) < distance(best) ? i : best, 0);
  });
  const dataChunks = [{
    index: 0,
    instrument: {
      name,
      samples: samples.length,
      signature: 0x53414d50,
      version: 6,
      maxVersion: 6,
      sampleMap,
      legacySampleMap: sampleMap.slice(0, 96),
    },
  }];
  for (const [i, s] of samples.entries()) {
    dataChunks.push({
      index: 2 * i + 1,
      sample: {
        name: s.name,
        length: s.frames,
        relativeNote: 84 - s.root,
        volume: 64,
        panning: 128,
        // Sampler uses bits 4-5 of this field for PCM depth (01 = 16-bit).
        type: { loop: "off", reserved3: 2, stereo: s.channels === 2 ? "on" : "off" },
      },
    }, {
      index: 2 * i + 2,
      bytesBase64: s.pcm.toString("base64"),
      sampleRate: rate,
      flags: { format: "int16", channelsMinusOne: s.channels - 1 },
    });
  }
  dataChunks.push({ index: 257, options: { frequencyAccuracy: true, fitToPattern: 0 } });
  if (releaseTicks) {
    dataChunks.push({
      index: 258,
      envelope: {
        flags: { enabled: true, sustain: true },
        gain: 100,
        sustain: 1,
        pointCount: 3,
        points: [{ x: 0, value: 32768 }, { x: 1, value: 32768 }, { x: 1 + releaseTicks, value: 0 }],
      },
    });
  }
  return {
    name,
    type: "Sampler",
    controllers: {
      volume,
      panning,
      sampleInterpolation: "spline",
      envelopeInterpolation: "linear",
      polyphony: 16,
      recordThreshold: 4,
      tickLength: 128,
      record: "stop",
      reverse: "off",
      attack: 0,
      release: 32768,
    },
    dataChunks,
  };
}

function kick() {
  return sound(36, "Rubber 52", .37, 1, (noise) => {
    const snap = band(3150, 1);
    return (t) => {
      const phase = tau * (51.9 * t + 2.45 * (1 - decay(t, .026)) + .66 * (1 - decay(t, .0025)));
      const body = sin(phase) + .17 * sin(2 * phase - .28) * decay(t, .085);
      return tanh(1.8 * body * decay(t, .144) + .96 * snap(noise()) * decay(t, .005)) * decay(t, .235);
    };
  });
}

function clap() {
  return sound(38, "Peach clap", .36, 2, (noise, side) => {
    const mid = band(1340 + side * 90, 1.4), fizz = band(6940, .9), wood = band(740, 1.25);
    return (t) => {
      const x = noise();
      let env = 0;
      for (const start of [0, .009 + side * .001, .019 - side * .002, .031]) {
        if (t >= start) env += decay(t - start, start === .031 ? .061 : .004);
      }
      const body = sin(tau * (188 * t + .56 * (1 - decay(t, .007)))) * decay(t, .049);
      return tanh(1.85 * body + (1.95 * mid(x) + .92 * fizz(x) + .9 * wood(x)) * env);
    };
  });
}

function rim() {
  return sound(
    40,
    "Side stick",
    .16,
    1,
    (noise) => (t) =>
      .5 * sin(tau * 437 * t) * decay(t, .025) + .42 * sin(tau * 955 * t) * decay(t, .013) +
      .34 * sin(tau * 1740 * t) * decay(t, .012) + .62 * noise() * decay(t, .009),
  );
}

function metal(note, name, length, attack, stereo) {
  return sound(note, name, length * 6, stereo ? 2 : 1, (noise, side) => {
    const air = band(10200, 1.1), sizzle = band(7250 + side * 170, 1.7), body = band(4700, 1.3);
    return (t) => {
      const x = noise() + .2 * sin(tau * 9081 * t + 2 * sin(tau * 686 * t)) + .12 * sin(tau * 6412 * t);
      const y = air(x) + .52 * sizzle(x) + .25 * body(x);
      return tanh(y) * ramp(t / attack) * (.66 * decay(t, length) + .34 * decay(t, .009));
    };
  });
}

function sweep(up) {
  const d = 1.875;
  return sound(up ? 60 : 61, up ? "Inhale" : "Exhale", d, 2, (noise) => {
    const lo = lowPass(), hi = lowPass();
    return (t) => {
      const f = up ? t / d : 1 - t / d;
      const x = noise();
      return (lo(x, 330 + 10600 * f ** 2) - hi(x, 280 + 2000 * f ** 2)) * f ** 2 * ramp((d - t) / .042);
    };
  });
}

function shutter() {
  return sound(63, "Shutter", .201, 2, (noise, side) => {
    const hi = band(6450, 1.1), lo = band(1610, 1.4);
    return (t) => {
      let click = 0;
      for (const [a, force] of [[0, 1], [.012, .6], [.031, .38], [.086, .68], [.099, .37]]) {
        const dt = t - a * (1 + side * .019);
        if (dt >= 0) click += force * decay(dt, .007);
      }
      const n = noise();
      return (hi(n) + lo(n) + .38 * sin(tau * (1850 * t - 3350 * t * t))) * click;
    };
  });
}

function spin() {
  return sound(62, "Double exposure", .467, 2, (noise, side) => {
    const bp = band(2440, 2);
    let phase = 0;
    return (t) => {
      const p = t / .467;
      phase += tau * (148 + 1050 * (1 - p) ** 3 + 9 * side) / rate;
      return (sin(phase + 1.4 * sin(phase * 2.01)) + .4 * bp(noise())) * (1 - p) ** .75;
    };
  });
}

function bass(root, bend) {
  return sound(root, bend ? "Up an octave" : "Sub + tine", 1.24, 1, () => {
    const f = hz(root);
    let a = 0;
    return (t) => {
      const slide = bend ? 2 ** ramp((t - .066) / .129) : 1;
      a += tau * f * slide * (1 + .29 * decay(t, .009)) / rate;
      const bright = .14 + .86 * decay(t, .086);
      const top = sin(2 * a + .94 * bright * sin(3 * a)) + .24 * sin(3 * a);
      const sub = sin(a + .16 * bright * sin(2 * a));
      return tanh(1.33 * sub + (.245 + .75 * bright) * top) * ramp(t / .003) * (.45 + .55 * decay(t, .45));
    };
  });
}

// Moving vowel resonances, a little air and a short scoop into the note.
// Separate roots keep the formants in place across the register.
function voice(root, open) {
  return sound(root, (open ? "Ya " : "Do ") + root, .98, 2, (noise, side) => {
    const f = hz(root);
    const aspiration = band(5200, .8);
    const peaks = open ? [880, 1420, 2850] : [525, 1030, 2530];
    const harmonics = Array.from({ length: Math.floor(8400 / f) }, (_, i) => {
      const n = i + 1;
      const g = (center, width) => exp(-.5 * ((n * f - center) / width) ** 2);
      const at = (a, b, c) => (.14 + 1.3 * g(a, 195) + .86 * g(b, 215) + .47 * g(c, 300)) / n ** .74;
      return [n, at(370, 2100, 3020), at(...peaks), at(430, 950, 2430)];
    });
    let phase = 0;
    return (t) => {
      const onset = decay(t, open ? .041 : .012);
      const end = ramp((t - .15) / .24);
      const scoop = (open ? -2.35 : .68) * decay(t, .024) + .13 * decay(t, .08);
      const vib = .155 * sin(tau * (5.32 * t + .16)) * ramp((t - .10) / .21);
      phase += tau * f * 2 ** ((scoop + vib + side * .009) / 12) / rate;
      let y = 0;
      for (const [n, a, b, c] of harmonics) {
        const amp = (b + (c - b) * end) * (1 - onset) + a * onset;
        y += amp * sin(phase * n + .13 * n * n);
      }
      const breath = aspiration(noise()) * (.016 + .24 * decay(t, .013));
      const env = ramp(t / .007) * (.55 + .45 * decay(t, .145)) * ramp((.98 - t) / .41);
      return (tanh(1.36 * y) + breath + .24 * sin(phase)) * env;
    };
  });
}

function silk(root, pad) {
  return sound(root, pad ? "Afterglow" : "Blades", 1.95, 2, (_, side) => {
    const f = hz(root);
    const lo = lowPass(), lo2 = lowPass();
    const tones = [-.014, -.006, .003, .011].map((detune, i) => [f * (1 + side * detune), .193 * i]);
    return (t) => {
      const p = f * t;
      let y = .7 * sin(tau * p);
      for (const [freq, shift] of tones) {
        const u = freq * t + shift;
        y += (u - Math.floor(u) - .5) * 1.55;
      }
      const freq = pad ? 1080 + 580 * sin(tau * .59 * t) : 1010 + 7000 * decay(t, .104);
      const env = pad ? ramp(t / .18) : ramp(t / .005) * (.5 + .5 * decay(t, .28));
      return lo2(lo(y, freq), freq * 1.2) * env * ramp((1.95 - t) / .27);
    };
  });
}

function keys(root) {
  return sound(root, "Sugar EP", 1.86, 2, (_, side) => (t) => {
    const a = tau * hz(root) * t;
    const reed = sin(a + (.5 * decay(t, .25) + .16) * sin(a * 2.001));
    const ping = sin(3.994 * a + .74 * sin(2 * a)) * decay(t, .092);
    return (.63 * reed + .34 * sin(a * (1 + side * .003)) + .28 * ping) * decay(t, .62) * ramp(t / .002);
  });
}

function glass(root) {
  return sound(root, "Prism", 1.23, 2, (_, side) => (t) => {
    const a = tau * hz(root) * (t - .0025 * (1 - decay(t, .022)));
    const hit = sin(a + .86 * decay(t, .055) * sin(3.002 * a));
    return (hit + .39 * sin(a * (2 + .003 * side)) + .28 * sin(a * 4.006) * decay(t, .164)) * decay(t, .34) *
      ramp(t / .003);
  });
}

function whistle(root) {
  return sound(root, "Air", 1.21, 1, (noise) => {
    const air = band(3400, 1.25);
    let a = 0;
    return (t) => {
      a += tau * hz(root) * (1 - .13 * decay(t, .023) + .009 * sin(tau * 5.6 * t) * ramp(t / .21)) / rate;
      return (sin(a + .2 * sin(a)) + .14 * sin(3 * a) + .18 * air(noise())) * ramp(t / .017) * decay(t, .91);
    };
  });
}

export function instruments() {
  const vowels = [66, 70, 74, 78, 82];
  return {
    kick: bank("01 Rubber kick", 268, 0, [kick()]),
    snare: bank("02 Clap + rim", 199, 0, [clap(), rim()]),
    tops: bank("03 Chrome", 152, 0, [
      metal(42, "Tick", .023, .0005, false),
      metal(44, "Shaker", .035, .013, true),
      metal(46, "Open", .079, .001, true),
      metal(49, "Splash", .275, .002, true),
    ], 138),
    fx: bank("04 Rewind", 135, 0, [sweep(true), sweep(false), spin(), shutter()]),
    bass: bank("05 Tine bass", 202, 1, [bass(32, false), bass(39, false)]),
    slide: bank("06 Octave up", 174, 1, [bass(34, true)]),
    saw: bank("07 Blades", 121, 3, [55, 64, 72].map((n) => silk(n, false))),
    pad: bank("08 Afterglow", 70, 12, [58, 68].map((n) => silk(n, true))),
    keys: bank("09 Sugar EP", 96, 7, [52, 62, 72].map(keys)),
    do: bank("10 DO", 112, 2, vowels.map((n) => voice(n, false))),
    ya: bank("11 YA", 118, 3, vowels.map((n) => voice(n, true))),
    glass: bank("12 Prism", 80, 6, [69, 79, 89].map(glass), 103),
    air: bank("13 Air", 79, 3, [72, 82].map(whistle), 144),
  };
}
