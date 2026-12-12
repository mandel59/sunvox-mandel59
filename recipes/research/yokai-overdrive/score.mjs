// One step is a sixteenth; six ticks let the break swing, drag or snap to a triplet.
// Pitches in this score use MIDI numbering, not the raw pattern byte.
const chords = {
  g: [31, 46, 53, 57, 62],
  e: [39, 46, 50, 55, 57],
  d: [38, 48, 51, 54, 57],
  s: [38, 48, 55, 57, 62],
  f: [29, 48, 51, 57, 60],
  c: [36, 46, 51, 55, 62],
  b: [34, 48, 50, 53, 57],
  a: [33, 48, 51, 55, 60],
  x: [32, 48, 51, 55, 58],
  l: [30, 46, 50, 53, 58],
  m: [36, 48, 52, 55, 58],
  t: [35, 47, 50, 56, 59],
  h: [43, 46, 50, 55, 62],
  j: [37, 47, 50, 53, 56],
  z: [31, 43, 50, 55, 62],
};
// A broken shrine procession in G minor. The last pair gives the bell room to ring.
const form = [
  ["Gate", "gged", "sign"],
  ["Lantern Run", "gefd", "hook"],
  ["Foxfire", "ecad", "hook"],
  ["Pickpocket", "ggfd", "chase"],
  ["Crossing", "ecld", "chase"],
  ["Cut Wire", "casd", "build"],
  ["Oni", "ggxd", "half"],
  ["Answer", "gecd", "half"],
  ["Stampede", "ggdd", "splice"],
  ["River", "ebfc", "dream"],
  ["Paper Moon", "ebcd", "dream"],
  ["Fuse", "casd", "build"],
  ["Skybridge", "befg", "flight"],
  ["Blue Flame", "cead", "flight"],
  ["Jawbreaker", "ggxd", "half"],
  ["Trap Door", "gxfd", "splice"],
  ["Return", "gefd", "hook"],
  ["Kitsune", "ecad", "hook"],
  ["Overclock", "gfed", "climax"],
  ["Hyakki", "ecad", "climax"],
  ["Last Call", "gz", "last"],
];
const lanes = [
  ["Kick", "#fd325d"],
  ["Break", "#fa7040"],
  ["Brass", "#ffc342"],
  ["Taiko", "#ff9f45"],
  ["Oni", "#d558f8"],
  ["Silk", "#8d9bff"],
  ["Koto", "#ffdd71"],
  ["Reed", "#ff76c2"],
  ["Glitch", "#23efce"],
  ["Crowd", "#62cef7"],
  ["Mouth", "#ae82ec"],
  ["Machines", "#77e6f7"],
];
// The reed calls twice on D, sidesteps to Eb, then falls into the G minor triad.
const refrain = [
  [[0, 74, 1.6], [2, 74, .7], [3, 75, 1.5], [5, 74, .68], [6, 70, 2.5], [9, 67, 1.5], [11, 69, .65], [12, 70, 1.4], [
    14,
    74,
    1.58,
  ]],
  [[0, 79, 3.5], [4, 77, 1.4], [6, 75, 2.4], [10, 74, 1.4], [12, 70, 1.6], [14, 69, 1.5]],
  [[0, 72, 1.55], [2, 72, .68], [3, 74, 1.5], [5, 72, .68], [6, 69, 2.4], [9, 65, 1.3], [11, 67, .7], [12, 69, 1.6], [
    14,
    72,
    1.6,
  ]],
  [[0, 78, 2.7], [3, 75, 1.55], [5, 74, .75], [6, 72, 2.5], [10, 69, 1.5], [12, 66, 1.7], [14, 69, 1.35]],
  [[0, 70, 1.6], [2, 70, .7], [3, 74, 1.5], [5, 75, .68], [6, 79, 2.4], [9, 77, 1.5], [11, 75, .7], [12, 74, 1.55], [
    14,
    70,
    1.5,
  ]],
  [[0, 72, 4.6], [5, 74, .7], [6, 75, 2.45], [9, 70, 1.55], [11, 72, .7], [12, 67, 3.4]],
  [[0, 69, 1.6], [2, 72, .65], [3, 75, 2.5], [6, 79, 1.6], [8, 81, 2.5], [11, 79, .66], [12, 75, 1.5], [14, 72, 1.4]],
  [[0, 74, 2.4], [3, 69, 1.6], [5, 66, .66], [6, 63, 1.6], [8, 62, 3.6], [13, 66, .75], [14, 67, 1.6]],
];
const moon = [
  [[0, 67, 5.3], [6, 70, 1.5], [8, 74, 3.4], [12, 75, 3.5]],
  [[0, 77, 7.5], [8, 74, 2.6], [11, 72, 2.6], [14, 70, 1.4]],
  [[0, 69, 5.5], [6, 72, 1.5], [8, 77, 3.5], [12, 79, 3.6]],
  [[0, 75, 5.7], [6, 74, 3.5], [10, 72, 4.8]],
  [[0, 70, 3.6], [4, 74, 1.6], [6, 75, 3.4], [10, 77, 1.5], [12, 79, 3.5]],
  [[0, 81, 6.4], [7, 79, .6], [8, 77, 3.6], [12, 74, 3.55]],
  [[0, 75, 2.5], [3, 74, 2.5], [6, 72, 3.5], [10, 67, 3.5], [14, 63, 1.6]],
  [[0, 66, 5.6], [6, 69, 1.5], [8, 72, 2.5], [11, 75, 1.5], [13, 74, 2.4]],
];
const flight = [
  [[0, 74, 2.6], [3, 77, 2.45], [6, 82, 3.5], [10, 81, 1.6], [12, 77, 2.5]],
  [[0, 79, 2.5], [3, 75, 2.5], [6, 74, 1.55], [8, 70, 4.6], [13, 74, .6], [14, 75, 1.55]],
  [[0, 77, 3.5], [4, 72, 1.5], [6, 69, 2.4], [9, 72, 2.5], [12, 74, 1.5], [14, 77, 1.5]],
  [[0, 79, 4.6], [5, 77, .7], [6, 74, 2.5], [10, 70, 1.6], [12, 67, 3.5]],
  [[0, 67, 1.4], [2, 72, .7], [3, 75, 1.45], [5, 79, .7], [6, 82, 2.5], [9, 79, 2.6], [12, 75, 3.5]],
  [[0, 74, 2.4], [3, 75, 1.5], [5, 77, .7], [6, 79, 2.4], [9, 82, 1.5], [11, 81, .7], [12, 79, 2.6]],
  [[0, 81, 3.4], [4, 75, 2.4], [7, 72, .7], [8, 69, 1.7], [10, 72, 1.4], [12, 75, 3.4]],
  [[0, 78, 4.8], [6, 81, 1.5], [8, 75, 2.4], [11, 74, .68], [12, 69, 3.55]],
];
const barks = [
  [[0, 0, 2.4], [3, 12, .8], [4, 0, 3.3], [9, 7, 1.4], [11, 0, .75], [12, 1, 2.5], [15, 12, .7]],
  [[0, 0, 5.5], [6, 7, .8], [7, 6, .75], [10, 12, 2.5], [13, 10, .8], [14, 7, 1.6]],
  [[0, 0, 2.5], [3, 12, 1.6], [5, 0, .7], [6, 0, 1.5], [9, 12, 1.4], [11, 0, 2.5], [14, 7, 1.55]],
  [[0, 0, 5.5], [6, 0, 1.4], [10, 0, .75], [11, 1, .75], [12, 0, 2.45]],
];
const swing = [0, 1, 0, 0, 0, 1, 0, 1];
const hatVel = [98, 40, 77, 52, 80, 47, 91, 46, 90, 49, 76, 60, 90, 46, 88, 58];

export function score(id) {
  const patterns = [], plan = [];
  let bar = 0, start = 0;
  for (const [ix, [title, changes, style]] of form.entries()) {
    const sizes = [...changes].map((_, i) => [22, 62].includes(bar + i) ? 14 : [23, 63].includes(bar + i) ? 10 : 16);
    const lines = sizes.reduce((s, x) => s + x * 6, 0) + (style === "last" ? 192 : 0);
    const sheet = lanes.map(([label, color], i) => ({
      name: String(ix + 1).padStart(2, "0") + " " + title + " / " + label,
      position: { x: start, y: i * 32 },
      background: color,
      foreground: "#181119",
      lines,
      tracks: 1,
      events: [],
    }));
    const busy = sheet.map(() => []);
    const occupied = sheet.map(() => new Set());
    const reserve = (lane, line, last) => {
      let track = busy[lane].findIndex((stop) => stop < line);
      if (track < 0) track = busy[lane].length;
      busy[lane][track] = last;
      return track;
    };
    function write(lane, event) {
      if (event.line < 0 || event.line >= lines) return;
      const cell = event.line * 64 + event.track;
      if (occupied[lane].has(cell)) throw Error("duplicate " + ix + " " + lane + " " + cell);
      occupied[lane].add(cell);
      sheet[lane].tracks = Math.max(sheet[lane].tracks, event.track + 1);
      sheet[lane].events.push(event);
    }
    let offset = 0;
    for (const [j, symbol] of [...changes].entries()) {
      const b = bar + j, size = sizes[j], k = b % 8, q = b % 4;
      const [root, ...ch] = chords[symbol];
      const hook = style === "hook",
        dream = style === "dream",
        half = style === "half",
        build = style === "build",
        sign = style === "sign",
        chase = style === "chase",
        glitch = style === "splice",
        flying = style === "flight",
        peak = style === "climax",
        last = style === "last";
      const refrainPart = hook || peak || flying;
      const silent = [11, 19, 23, 31, 35, 47, 55, 59, 63, 71, 79].includes(b);
      const stop = b === 60
        ? 13
        : b === 61
        ? 10
        : b === 63
        ? 4
        : b === 81
        ? 1
        : b === 80
        ? 12
        : b === 47
        ? 10
        : b === 23
        ? size - 3
        : silent
        ? 12
        : size;
      const tick = (t) => offset + Math.round(6 * t);
      // Tracker controller values are normalized to 0..8000h. Keep automation
      // independent from note tracks so multiple gestures can cross.
      const ctl = (key, controller, t, value) => {
        const line = tick(t);
        if (t < 0 || t >= size) return;
        const lane = key === "oni" ? 10 : 11;
        const channel = key + ":" + controller;
        const row = sheet[lane];
        row.channels ??= new Map();
        if (!row.channels.has(channel)) row.channels.set(channel, row.channels.size);
        write(lane, {
          line,
          track: row.channels.get(channel),
          module: id[key],
          controller,
          parameter: Math.round(32768 * Math.max(0, Math.min(value, 1))),
        });
      };
      function note(lane, key, t, n, g, vel, fx, shift = 0) {
        if (t < 0 || t >= stop || vel <= 0) return;
        const line = tick(t) + shift, off = Math.min(tick(stop) - 1, lines - 1, line + Math.round(g * 6));
        if (line < offset || line >= tick(stop) || g && off <= line) return;
        const track = reserve(lane, line, g ? off : line + 1);
        const module = id[key];
        write(lane, { line, track, note: n - 11, velocity: Math.min(128, Math.round(vel)), module });
        if (g) write(lane, { line: off, track, note: "noteOff", module });
        if (fx && off > line + 2) {
          const [effect, parameter, at] = fx;
          const atLine = line + Math.max(1, Math.floor((off - line) * (at || .5)));
          if (atLine < off) write(lane, { line: atLine, track, module, effect, parameter });
        }
      }
      const fall = (speed = 54) => ["portamentoDown", { speed }, .61];
      const lift = (speed = 32) => ["portamentoUp", { speed }, .59];
      const shake = ["vibrato", { speed: 12, amplitude: 18 }, .38];
      const drum = (t, n, v, shift = 0) =>
        note(
          n === 36 ? 0 : n >= 54 ? 2 : n === 38 || n === 40 ? 1 : 3,
          n === 36 ? "kick" : n >= 54 ? "tin" : "skin",
          t,
          n,
          0,
          v,
          null,
          shift,
        );
      const vox = (t, n, vel = 107) => note(9, "crowd", t, n, 0, vel);
      const ping = (t, n, g, v, fx) => note(8, "chip", t, n, g, v, fx);
      const pluck = (t, n, g, v, fx) => note(6, "koto", t, n, g, v, fx);
      const reed = (t, n, g, v, fx) => note(7, "fox", t, n, g, v, fx);
      const bass = (t, n, g, v, fx) => note(4, "oni", t, n, g, v, fx);
      const chord = (t, g, v, ns = ch) => ns.forEach((n, i) => note(5, "pad", t, n, g, v - i * 1.8));
      const big = (t, n = 31, v = 116) => note(3, "big", t, n, 1.55, v, fall(86));

      // The floor opens in the last beat of the interrupted bars.
      ctl("mix", "freq", 0, sign && b === 0 ? .30 : dream ? .62 : 1);
      ctl(
        "master",
        "volume",
        0,
        (dream ? b < 40 ? 153 : 177 : build ? (q === 3 ? 164 : 182) : glitch ? 187 : chase ? 192 : 207) / 512,
      );
      // A pitch bend of the whole bus, including the delay returns, then a hard
      // snap back to pitch on the next downbeat. The second fall is two octaves.
      ctl("brake", "pitch", 0, .5);
      if (b === 22 || b === 62 || b === 35 || b === 75) {
        const from = b === 62 ? 4 : b === 22 ? 10 : 9;
        const span = b === 62 ? 10 : b === 22 ? 4 : 3;
        for (let i = 1; i < span * 6; i++) {
          const bend = (i / (span * 6 - 1)) ** 1.55;
          ctl("brake", "pitch", from + i / 6, .5 - bend * (b === 62 ? .2 : b === 75 ? -.05833 : .1));
        }
      }
      if (silent) {
        ctl("mix", "freq", stop - .66, .28);
        ctl("mix", "freq", stop - .33, .075);
        ctl("mix", "freq", stop + .55, .84);
      }
      ctl("throw", "wet", 0, (dream ? 83 : silent ? 69 : half ? 27 : 41) / 256);
      ctl("tape", "wet", 0, (chase ? 81 : dream ? 101 : glitch ? 19 : 52) / 256);
      ctl("cloud", "wet", 0, (dream ? 86 : half ? 27 : 41) / 256);
      ctl("fox", 5, 0, [.23, .37, .62, .18, .32, .41, .24, .34][k]);
      ctl("fox", 6, 0, dream ? .17 : peak ? .46 : .31);
      ctl("chip", 5, 0, glitch ? [.34, .18, .69, .095][q] : .4);
      ctl("pad", 5, 0, dream ? [.12, .29, .41, .18][q] : build ? .11 + q * .114 : .274);
      ctl("oni", 9, 0, (half ? 411 : dream ? 39 : sign ? 270 : glitch ? 378 : 186) / 512);
      ctl("oni", 7, 0, (half || glitch ? 5790 : dream ? 1850 : 3720) / 22000);
      ctl("oni", 6, 0, half ? [.54, .11, .48, .3][q] : .23);
      for (let t = 0; t < size; t += half || glitch ? .5 : 2) {
        const vowel = b >= 56 && b < 60
          ? (.5 + .45 * Math.sin(t * Math.PI * .75 + q))
          : half || glitch
          ? (.48 + .445 * Math.cos(t * Math.PI / (q % 2 ? 1.5 : 2.9) + q))
          : [.13, .38, .82, .22, .69, .27, .08, .46][Math.floor(t / 2)];
        ctl("oni", 5, t, vowel);
      }
      if (build || chase) { for (let t = 2; t < size; t += 2) ctl("pad", 5, t, .12 + (q * 16 + t) / 142); }
      for (const key of ["repeat", "radio"]) {
        const chop = key === "radio"
          ? [3, 17, 21, 27, 33, 46, 58, 60, 67, 74].includes(b)
          : [7, 15, 25, 32, 34, 46, 57, 61, 69, 78].includes(b);
        const at = key === "radio" ? 8 : 12;
        ctl(key, "repeat128Endless", 0, 0);
        if (chop) {
          ctl(key, "length", at - .5, (key === "radio" ? 7 : q % 2 ? 6 : 4) / 8192);
          ctl(key, "repeat128Endless", at, 3 / 128);
          ctl(key, "repeat128Endless", at + 3.75, 0);
        }
      }

      // Skin, sticks, machine breaks. Hand-played accents sit a tick behind the grid.
      if ([0, 4, 12, 24, 32, 36, 44, 48, 56, 64, 72, 76, 81].includes(b)) {
        drum(0, 60, dream ? 73 : 108);
        note(2, "wind", 0, 74, 0, dream ? 63 : 92);
      }
      if ([0, 8, 20, 24, 36, 48, 56, 64, 79, 81].includes(b)) drum(0, 62, sign ? 92 : 69);
      if ([2, 10, 18, 21, 30, 42, 46, 54, 58, 61, 70, 74, 78].includes(b)) {
        note(2, "wind", 0, 72, 0, b === 46 ? 88 : 54);
      }
      if (sign || last) {
        const hits = last
          ? (b === 81 ? [0] : [0, 3, 6, 8, 9, 11])
          : [[0, 3, 6, 10, 12], [0, 6, 8, 11, 14], [0, 3, 6, 8, 10, 13], [0, 2, 4, 5, 6, 8, 10, 12, 13, 14, 15]][q];
        for (const [u, t] of hits.entries()) {
          drum(t, [43, 47, 45, 43, 50, 47][u % 6], u === 0 ? 119 : 95);
          if (u % 2 === 0 || last) drum(t, 36, 115);
          if (t % 3 === 0) drum(t + .5, 50, 77);
        }
        if (b === 0 || last) big(0);
        if (b === 3) { for (const v of [12, 13, 14, 14.5, 15, 15.5]) drum(v, 40, 69 + (v - 12) * 14); }
      } else if (dream) {
        if (q === 0 || q === 2) big(0, root, 83);
        if (b >= 40) {
          for (const t of [0, 7, 10]) drum(t, 36, t ? 77 : 93);
          drum(8, 50, 93);
          drum(8, 40, 61);
          for (const t of [2, 6, 10, 13, 14, 15]) drum(t, t === 6 ? 58 : 54, t % 2 ? 38 : 68);
        }
        drum(11, 52, 40);
        drum(14, 50, 48);
      } else if (build) {
        for (const t of [0, 4, 8, 12]) {
          drum(t, 36, 115);
          drum(t + 2, 58, 76);
        }
        for (let t = 0; t < size; t += q < 1 ? 4 : q === 1 ? 2 : q === 2 ? 1 : .5) {
          drum(t, t % 4 ? 40 : 38, Math.min(105, 44 + q * 12 + t * 1.45));
          if (t % 2 === 0) drum(t, [43, 45, 47][(t / 2) % 3], 77);
        }
        if (q === 3) big(0, 38);
      } else {
        const rhythm = half
          ? [[0, 3, 7, 11, 14], [0, 6, 10, 13], [0, 3, 6, 11, 14], [0, 5, 10, 14]]
          : peak
          ? [[0, 4, 8, 12, 15], [0, 4, 8, 12], [0, 4, 7, 8, 12], [0, 3, 6, 10, 14]]
          : glitch
          ? [[0, 3, 6, 7, 10, 13], [0, 2, 6, 10, 11, 14], [0, 3, 7, 9, 10, 12], [0, 1.5, 3, 5, 6, 8]]
          : chase
          ? [[0, 3, 7, 10], [0, 6, 9, 11, 15], [0, 3, 6, 10, 14], [0, 6, 8, 11, 14]]
          : [[0, 6, 10], [0, 3, 6, 10, 14], [0, 6, 9, 11], [0, 3, 6, 10, 13, 14.5]];
        for (const t of rhythm[q]) drum(t, 36, t === 0 ? 125 : t % 2 === 0 ? 115 : 96);
        const back = half ? [8] : glitch ? (q % 2 ? [4, 7.5, 12] : [4, 9, 12]) : [4, 12];
        for (const t of back) {
          drum(t, 38, half ? 127 : 121);
          drum(t, 40, half ? 87 : 61, 1);
          if (half) drum(t, 45, 103, 1);
        }
        const ghosts = half
          ? [5.5, 7, 10.5, 15]
          : [[2.5, 7, 9.5, 14], [5.5, 7, 10.5, 13, 15], [3, 6.5, 8, 10, 15.5], [2, 5.5, 7, 11, 13.5, 15]][q];
        for (const [u, t] of ghosts.entries()) drum(t, u % 2 ? 40 : 38, glitch ? 80 : 38 + 11 * (u % 3), 1);
        for (let t = 0; t < size; t++) {
          if (half && t % 2 && t !== 7 && t < 13) continue;
          if (chase && [1, 4, 8, 11].includes(t)) continue;
          const open = t % 4 === 2 && (!glitch || t > 6);
          drum(
            t,
            open ? (peak || half ? 58 : 56) : 54,
            hatVel[(t + 2 * (j % 2)) % 16] * (half ? .83 : .93),
            t % 2 ? swing[(t + j) % 8] : 0,
          );
          if (t % 4 === 3 && (glitch || t === 15 || half && j % 2)) {
            drum(t + .333, 54, 51);
            drum(t + .666, 54, 64);
          }
        }
        if (half || q === 3 || chase) {
          for (const [u, t] of [0, 3, 6, 9, 11, 13, 15].entries()) {
            if ((!half || u % 2) && (half || q === 3 || u % 2)) {
              drum(t, [43, 50, 45, 47, 52, 45, 50][u], half ? 79 : 64);
            }
          }
        }
        if (glitch || q === 3) {
          const startRoll = silent ? 8 : 13;
          for (let step = 0; step < 8; step++) {
            drum(startRoll + step * .5, [47, 45, 50, 38, 40, 38, 47, 43][step], 69 + step * 6);
          }
        }
        if ((half || peak) && q === 0) big(0);
      }

      // Bass pitch and vowels use separate tracks.
      if (sign) {
        if (b !== 1) {
          for (const t of [[0, 3, 6, 10], [0], [0, 3, 6, 10], [0, 4, 8]][q]) {
            bass(t, root, t === 6 ? 3 : 1.6, 93, t === 6 ? fall() : null);
          }
        }
      } else if (half || glitch) {
        if (b >= 56 && b < 60) {
          for (const [i, t] of [0, 2.666, 5.333, 8, 9.333, 10.666, 12, 14.666].entries()) {
            bass(
              t,
              root + [0, 12, 7, 0, 1, 0, 12, 7][i],
              i < 3 || i === 6 ? 2.23 : 1.08,
              116,
              i % 2 ? fall(71) : lift(32),
            );
          }
        } else {for (const [t, n, g] of barks[q]) {
            bass(t, root + n, g, half ? 119 : 104, g > 3 ? fall(38) : t === 3 ? lift(64) : null);
          }}
      } else if (dream) {
        bass(0, root, 7.5, 71);
        bass(8, root + 7, 3.5, 52);
        bass(12, root, 3.55, 61);
      } else if (build) {
        for (const t of [0, 4, 8, 12]) bass(t, root, t === 0 ? 3.5 : 2.8, 91, q === 3 ? lift(58) : null);
      } else if (last) {
        if (b === 81) bass(0, 31, 1, 108);
        else for (const t of [0, 3, 6, 8, 9, 11]) bass(t, t >= 8 ? 43 : 31, 1.34, 106, fall(51));
      } else {
        const rhythm = peak ? [0, 2, 6, 10, 13, 14.5] : chase ? [0, 3, 5.5, 8, 11, 14] : [0, 3, 6, 9, 10.5, 14];
        for (const [u, t] of rhythm.entries()) {
          const g = (rhythm[u + 1] ?? 16) - t - .45;
          const delta = u === 3 ? 12 : u === 5 && q % 2 ? 7 : 0;
          bass(t, root + delta, g, delta ? 83 : 97, t === 6 && q === 3 ? fall(26) : null);
        }
      }

      if (refrainPart) {
        const tune = (flying ? flight : refrain)[(ix === 1 || ix === 12 || ix === 16 || ix === 18) ? q : q + 4];
        for (const [u, [t, n, g]] of tune.entries()) {
          const midi = peak && b === 73 && n === 79 ? 77 : n;
          if (peak && b === 75 && t >= 8) continue;
          const bend = peak && g >= 3
            ? ["arpeggio", { firstOffset: 7, secondOffset: 12 }, .24]
            : g > 3
            ? shake
            : g > 2.1 && u % 2 === 0
            ? fall(26)
            : q === 3 && u === 0
            ? lift(42)
            : null;
          reed(t, midi, g, (u === 0 ? 101 : t % 2 ? 77 : 90) + (peak ? 4 : 0), bend);
          if (peak || flying || b >= 64) pluck(t, midi - 12, g * .92, peak ? 73 : 59);
          if ((t === 0 || t === 6 || t === 12) && peak && b !== 76) ping(t + .166, midi + 12, 1.2, 69);
        }
        if (!peak && !flying && b < 64) {
          for (const t of [2, 5, 8, 11, 13, 15]) pluck(t, ch[(t + j) % 4] + 12, 1.26, t % 2 ? 51 : 71);
        }
        if (flying) chord(0, 15.33, 62);
        else for (const t of peak ? [0, 6, 10, 14] : [0, 6, 11]) chord(t, t === 0 ? 4.4 : 2.7, peak ? 61 : 55);
        if (q === 1 || q === 3) {
          for (const [u, t] of [8, 10, 11, 13, 14, 15].entries()) ping(t, ch[u % 4] + 12, .74, 49 + u * 4);
        }
      } else if (sign) {
        if (b === 0) {
          reed(0, 74, 1.65, 84);
          reed(3, 75, 1.55, 91);
          reed(6, 74, 3.7, 94, fall(25));
          vox(10, 65, 123);
          vox(14, 67, 114);
        }
        if (b === 1 || b === 2) {
          for (const [u, [t, n, g]] of refrain[b === 1 ? 0 : 4].entries()) {
            pluck(t, n, g, 96);
            if (u % 2 === 0) ping(t + .34, n - 12, 1.2, 72);
          }
        }
        if (b === 3) {
          reed(0, 66, 3.5, 84, lift(45));
          reed(4, 69, 3.5, 81, lift(59));
          vox(8, 67, 127);
          vox(13, 69, 113);
        }
      } else if (chase) {
        const seq = [0, 2, 3, 1, 0, 1, 3, 2];
        for (const [u, t] of [0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5, 12, 13, 14, 15].entries()) {
          const n = ch[seq[(u + q * 2) % 8]] + (u % 4 === 0 ? 0 : 12);
          pluck(t, n, 1.4, u % 2 ? 73 : 101);
          if (t % 3 === 0) ping(t + .5, n + 12, .8, 76);
        }
        chord(0, 5.7, 56);
        if (b >= 16) {
          for (const [t, n, g] of refrain[q + 4].slice(0, q === 2 ? 4 : 2)) reed(t, n - 12, g, 79, fall(26));
        }
        if (q % 2 === 1) vox(8, 65);
        else vox(12, 67, 84);
      } else if (build) {
        chord(0, stop - .33, 62);
        for (let i = 0; i < size; i += q === 3 ? .5 : 1) {
          const n = ch[(Math.round(i * 2) + Math.floor(i / 2)) % 4] + (i > 7 ? 24 : 12);
          ping(i, n, .68, 54 + q * 10);
        }
        const rise = [[67, 70, 72, 75], [69, 72, 75, 79], [69, 74, 75, 81], [74, 75, 78, 81]][q];
        rise.forEach((n, i) => {
          if (i % 2 === 0 || q > 1) reed(i * 4, n, 3.8, 67 + q * 6, lift(26));
        });
        if (q < 3) vox(8, 69, 84);
      } else if (half || glitch) {
        for (const t of [0, 6, 11]) chord(t, 1.8, half ? 47 : 39);
        // Replies between the bass stabs alternate membrane and metal.
        if (b === 60 || b === 61) {
          for (let i = 0; i < 12; i++) {
            const t = i * 4 / 3;
            const n = [79, 78, 75, 74, 72, 70, 69, 67, 66, 63, 62, 60][i];
            if (i % 2) {
              reed(t, n, .94, 93, fall(32));
              pluck(t, n - 12, 1, 91);
            } else vox(t, i % 4 === 0 ? 67 : 69, 89);
          }
        } else if (q === 0 || q === 2) {
          vox(7.5, q ? 67 : 65, 121);
          for (const [u, t] of [2, 5, 9, 10.5, 12, 13, 14.5].entries()) {
            const n = ch[(u * 3 + q) % 4] + 12;
            ping(t, n + 12, 1, 89);
            if (u % 2 === 0) pluck(t, n, 1.3, 79);
          }
        } else {
          for (const [t, n, g] of refrain[q === 1 ? 0 : 3].slice(q === 1 ? 3 : 0)) {
            reed(t, n, g, 84, g > 2 ? fall(41) : null);
          }
          vox(0, 71, 95);
          vox(8, 69, 125);
        }
        if (glitch) {
          for (let i = 0; i < size; i++) {
            ping(i + .5, ch[i % 4] + 12 * (1 + Number(i % 3 === 0)), .64, 55 + (i % 4) * 13);
          }
          if (q === 0) vox(12, 67, 109);
        }
      } else if (dream) {
        chord(0, 15.7, 71);
        for (const [t, n, g] of moon[b - 36]) {
          pluck(t, n, g, 91);
          if (b >= 40) reed(t, n - 12, g, 68, g > 3 ? shake : null);
        }
        const arp = [0, 2, 1, 3, 2, 1, 0, 3];
        for (const [u, i] of arp.entries()) pluck(2 * u + .16, ch[i], 1.8, 47 + 11 * (u % 3));
      } else if (last) {
        if (b === 80) {
          for (const [i, t] of [0, 3, 6, 8, 9, 11].entries()) {
            reed(t, [74, 75, 74, 70, 69, 67][i], 1.55, 95, i === 5 ? fall(112) : null);
            pluck(t, 67, 1.33, 93);
          }
        } else {
          chord(0, 1, 78);
          reed(0, 79, 1, 87, fall(41));
          vox(0, 69, 125);
          pluck(0, 67, 1, 105);
        }
      }
      if (b === 63) {
        write(9, { track: 5, line: tick(7.5), module: id.crowd, note: 67 - 11, velocity: 118 });
      }
      if (silent) {
        // The crowd owns the silence after each cut; deliberately leave the band out.
        const line = tick(stop) + 1;
        if (line < offset + size * 6) {
          write(9, {
            track: 4,
            line,
            module: id.crowd,
            note: (b === 63 ? 65 : [23, 47, 79].includes(b) ? 67 : 69) - 11,
            velocity: 114,
          });
        }
      }
      if ([4, 8, 12, 48, 52, 64, 68, 72, 76].includes(b)) vox(0, 69, 83);
      if ([7, 15, 35, 51, 67, 75].includes(b)) vox(8, 67, 94);
      offset += size * 6;
    }
    for (const p of sheet) {
      delete p.channels;
      if (p.events.length) patterns.push(p);
    }
    plan.push({ title, style, start: start / 72, end: (start + lines) / 72, sizes, firstBar: bar + 1 });
    bar += changes.length;
    start += lines;
  }
  return { patterns, plan };
}
