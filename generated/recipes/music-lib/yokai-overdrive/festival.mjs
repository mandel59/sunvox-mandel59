// Matsuri percussion and call-outs. Only isolated one-shots go in the Samplers.
// No loops, imported recordings or pre-rendered music.
const rate = 33452, tau = 2 * Math.PI;
const { sin, cos, exp, tanh, abs, min, max, pow } = Math;
const d = (t, l) => exp(-t / l);
const ramp = (t) => max(0, min(t, 1));
const ease = (t) => ramp(t) ** 2 * (3 - 2 * ramp(t));
function random(seed) {
  let state = seed;
  return () => {
    state = Math.imul(state, 1664525) + 1013904223 | 0;
    return state / 2147483648;
  };
}
function band(freq, q) {
  const f = tau * freq / rate, a = sin(f) / (2 * q), b = 2 * cos(f);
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
function hit(root, name, duration, gen, channels = 1) {
  const frames = Math.round(rate * duration), samples = new Float32Array(frames * channels);
  let peak = 0;
  for (let c = 0; c < channels; ++c) {
    const render = gen(random(57937 * root + 123 + 34521 * c), c ? 1 : -1);
    let dc = 0;
    for (let i = 0; i < frames; ++i) {
      const x = render(i / rate);
      dc += .002 * (x - dc);
      const y = (x - dc) * ramp(i / 6) * ramp((frames - i - 1) / 385);
      samples[i * channels + c] = y;
      peak = max(peak, abs(y));
    }
  }
  const pcm = Buffer.alloc(samples.length * 2);
  if (!Number.isFinite(peak) || peak === 0) throw Error("bad sample: " + name);
  samples.forEach((x, i) => pcm.writeInt16LE(Math.round(x * 31000 / peak), 2 * i));
  return { root, name, channels, frames, pcm };
}

function instrument(name, volume, polyphony, files) {
  const sampleMap = Array.from(
    { length: 128 },
    (_, n) => files.reduce((best, s, i) => abs(s.root - 12 - n) < abs(files[best].root - 12 - n) ? i : best, 0),
  );
  const dataChunks = [{
    index: 0,
    instrument: {
      name,
      signature: 0x53414d50,
      samples: files.length,
      version: 6,
      maxVersion: 6,
      sampleMap,
      legacySampleMap: sampleMap.slice(0, 96),
    },
  }];
  files.forEach(({ name, root, frames, channels, pcm }, i) => {
    dataChunks.push({
      index: i * 2 + 1,
      sample: {
        name,
        length: frames,
        volume: 64,
        panning: 128,
        relativeNote: 84 - root,
        type: { loop: "off", reserved3: 2, stereo: channels === 2 ? "on" : "off" },
      },
    }, {
      index: i * 2 + 2,
      bytesBase64: pcm.toString("base64"),
      sampleRate: rate,
      flags: { format: "int16", channelsMinusOne: channels - 1 },
    });
  });
  dataChunks.push({ index: 257, options: { frequencyAccuracy: true, fitToPattern: 0 } });
  return {
    type: "Sampler",
    name,
    dataChunks,
    controllers: {
      volume,
      panning: 128,
      sampleInterpolation: "spline",
      envelopeInterpolation: "linear",
      polyphony,
      recordThreshold: 4,
      tickLength: 128,
      record: "stop",
      reverse: "off",
      attack: 0,
      release: 32768,
    },
  };
}

function kick(r) {
  const point = band(4800, 1.3);
  return (t) => {
    const f = tau * (49 * t + 3.23 * (1 - d(t, .025)) + .84 * (1 - d(t, .0031)));
    return tanh(2.9 * (sin(f) + .22 * sin(2 * f - .55) * d(t, .06)) * d(t, .102) + 1.48 * point(r()) * d(t, .007)) *
      d(t, .205);
  };
}
function snare(root, high) {
  return hit(root, high ? "Cracked rim" : "Thunderclap", .366, (r, side) => {
    const lo = band(1160 + side * 42, 1.37), hi = band(high ? 7900 : 5900, .8), mid = band(high ? 3300 : 2360, 1.14);
    const f0 = high ? 285 : 192;
    return (t) => {
      const f = tau * (f0 * t + .77 * (1 - d(t, .008)));
      const x = r();
      let snap = .87 * d(t, .012);
      for (const delay of [.008, .013 + side * .0008, .020]) {
        if (t > delay) snap += .63 * d(t - delay, delay === .020 ? .063 : .006);
      }
      return tanh(
        (sin(f) * 1.35 + .36 * sin(f * 1.55)) * d(t, high ? .022 : .052) +
          (lo(x) + 1.12 * hi(x) + 1.05 * mid(x)) * snap * 1.45 + .35 * x * d(t, .004),
      ) * d(t, .234);
    };
  }, 2);
}
function drum(root, hz, name) {
  return hit(root, name, .68, (r) => {
    const wood = band(750, 2.6), whip = band(2230, .86);
    return (t) => {
      const x = r(), ph = tau * (hz * t + 1.09 * (1 - d(t, .024)));
      return tanh(
        1.3 * (sin(ph) + .59 * sin(ph * 1.51) * d(t, .082) + .32 * sin(ph * 1.928) * d(t, .06) +
              .17 * sin(ph * 3.06) * d(t, .139)) *
            d(t, .158) + 1.25 * wood(x) * d(t, .044) + 1.22 * whip(x) * d(t, .009),
      ) * d(t, .49);
    };
  });
}
function stick(root, name, f) {
  return hit(
    root,
    name,
    .16,
    (r) => (t) =>
      tanh(
        sin(tau * t * f) * d(t, .026) + .73 * sin(tau * t * f * 1.81) * d(t, .019) +
          .63 * sin(tau * t * f * 2.62) * d(t, .011) + 1.3 * r() * d(t, .0045),
      ),
  );
}
function cymbal(root, name, dec, crash = false) {
  return hit(root, name, dec * 6, (r, side) => {
    const edge = band(crash ? 5300 : 8650 + side * 390, .87),
      tops = band(10330, 1.15),
      tin = band(crash ? 3490 : 6870, 1.8);
    let last = 0;
    return (t) => {
      const x = r(), freq = crash ? 3450 : 4470;
      const y = .33 * (x - last) + edge(x) + .85 * tops(x) + .72 * tin(x) +
        .12 * sin(tau * (freq + 20 * side) * t + 5 * sin(tau * 6741 * t)) +
        .09 * sin(tau * 8930 * t + 2 * sin(tau * 1290 * t));
      last = x;
      return tanh(y) * (.67 * d(t, dec) + .33 * d(t, .009));
    };
  }, 2);
}
function gong(r, side) {
  const fizz = band(3690, 1.2);
  return (t) => {
    const a = tau * ((292 + side * 1.1) * t + 3 * (1 - d(t, .28)));
    return tanh(
      (.7 * sin(a + .52 * sin(3.32 * a)) + .38 * sin(2.714 * a) + .41 * sin(4.092 * a) * d(t, .45) +
            .2 * sin(8.27 * a) * d(t, .14)) * d(t, .41) + 1.32 * fizz(r()) * d(t, .039),
    );
  };
}

// A tiny three-person festival chorus. A changing harmonic source excites vowel
// formants, with unvoiced consonants in the first few milliseconds.
const vowels = {
  a: [804, 1260, 2710, 3540],
  i: [318, 2220, 3010, 3710],
  o: [490, 906, 2524, 3300],
  u: [305, 980, 2150, 3310],
};
function shout(root, label, initial, final, length, f0) {
  return hit(root, label, length, (r, side) => {
    const singers = [-.78, .05, .67].map((v, k) => {
      const formants = vowels[initial].map((f, i) => [f, vowels[final][i]]);
      const ratios = [1, .69, .31, .108], bandwidth = [105, 138, 190, 240];
      let phase = 0, env = [], gains = [];
      const delay = .009 + .019 * k + side * v * .007;
      let j = 0;
      return (t) => {
        t -= delay;
        if (t < 0) return 0;
        const pos = t / (length - .046);
        const hz = f0 *
          (1 + .096 * v + .036 * sin(tau * t * (7 + v)) - .18 * d(t, .023) + .24 * ease(t / .092) -
            .43 * ease((pos - .35) / .58));
        phase += tau * hz / rate;
        if (j++ % 32 === 0) {
          env = formants.map(([a, b]) => (a + (b - a) * ease((pos - .15) / .64)) * (1 + .073 * v));
          gains = Array.from({ length: 24 }, (_, i) =>
            .013 / (i + 1) + env.reduce((s, f, n) =>
                s +
                ratios[n] * exp(-.5 * ((hz * (i + 1) - f) / bandwidth[n]) ** 2), 0) / (i + 1) ** .45);
        }
        let x = 0;
        for (let i = 0; i < 24; i++) x += gains[i] * sin((i + 1) * phase + (i % 3) * .23);
        return (.77 * x * (1 + .08 * r()) * ease(t / .035) + r() * (.32 * d(t, .041) + .04)) *
          ease(t / .008) * (1 - ease((pos - .56) / .44)) * (1 + side * v * .4);
      };
    });
    return (t) => tanh(.99 * singers.reduce((v, s) => v + s(t), 0));
  }, 2);
}
function sweep(root, rise) {
  return hit(root, rise ? "Suction" : "Aftershock", rise ? 2.667 : 1.7, (r, side) => {
    let phase = 0, lo = 0, prev = 0;
    return (t) => {
      const x = r(), u = rise ? t / 2.667 : 1 - t / 1.7;
      lo += max(.008, u * u * .75) * (x - lo);
      phase += tau * (100 + side * 6) * 2 ** (u * 4) / rate;
      const y = lo - prev;
      prev += .095 * y;
      return (.38 * sin(phase + .4 * sin(phase * 1.5)) * (rise ? .6 : 0) + y) * u ** 2;
    };
  }, 2);
}
export function kit() {
  return {
    kick: instrument("Iron geta", 173, 2, [hit(36, "Kick", .36, kick)]),
    skin: instrument("Matsuri", 124, 12, [
      snare(38, false),
      snare(40, true),
      drum(43, 98, "Odaiko"),
      drum(45, 146.83, "Chudaiko"),
      drum(47, 196, "Shime"),
      stick(50, "Ka", 830),
      stick(52, "Ki", 1273),
    ]),
    tin: instrument("Clockwork", 59, 16, [
      cymbal(54, "Tik", .021),
      cymbal(56, "Tss", .062),
      cymbal(58, "Open", .127),
      cymbal(60, "Crash", .325, true),
      hit(62, "Gong", 1.4, gong, 2),
    ]),
    crowd: instrument("Yoi ha", 123, 6, [
      shout(65, "Yoi", "i", "o", .398, 236),
      shout(67, "Hai", "a", "i", .252, 289),
      shout(69, "Ha", "a", "a", .21, 192),
      shout(71, "Uo", "u", "o", .51, 149),
    ]),
    wind: instrument("Spirit wind", 83, 4, [sweep(72, true), sweep(74, false)]),
  };
}
