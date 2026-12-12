// DOUBLE TAKE / 二度見. At speed 1 each sixteenth is six lines (19.53 ms per line).
// The pattern note field uses 1 for C0, which corresponds to MIDI note 12.
export const coral = "#ff576d", gold = "#ffb84c", mint = "#2ddbb7", blue = "#61aeff", pink = "#ff72db";
const lanes = [
  ["Beat", coral],
  ["Tops", gold],
  ["Bass", mint],
  ["Keys", blue],
  ["Hook", pink],
  ["Reply", "#aa93ff"],
  ["FX", "#94e4ff"],
];

// The first number is the bass note. The rest are the voicing above it.
const chords = {
  "Dmaj9": [38, 54, 57, 61, 64],
  "E6add9": [28, 56, 59, 61, 66],
  "C#m7": [37, 52, 56, 59, 64],
  "F#m9": [30, 52, 57, 61, 68],
  "Bm9": [35, 54, 57, 61, 62],
  "C#7b9": [37, 53, 56, 59, 62],
  "Amaj9": [33, 52, 56, 59, 61],
  "A7/C#": [37, 52, 55, 57, 64],
  "F#7": [30, 52, 58, 61, 64],
  "Gmaj9": [31, 54, 57, 59, 62],
  "Esus4add9": [28, 54, 57, 59, 64],
  "Aadd9/C#": [37, 52, 57, 59, 64],
  "C#7sus4": [37, 54, 56, 59, 61],
  "Dm6add9": [38, 53, 57, 59, 64],
};
const chorus = ["Dmaj9", "E6add9", "C#m7", "F#m9", "Dmaj9", "E6add9", "Bm9", "C#7b9"];
const verse = ["F#m9", "C#m7", "Dmaj9", "Amaj9", "Bm9", "C#m7", "Dmaj9", "C#7b9"];
const climb = ["Bm9", "C#m7", "Dmaj9", "C#7sus4"];
const bridge = ["Gmaj9", "Esus4add9", "Amaj9", "A7/C#", "Dmaj9", "Dm6add9", "Aadd9/C#", "F#7"];
export const form = [
  ["Flash", chorus.slice(0, 4)],
  ["Street", verse.slice(0, 4)],
  ["Steps", verse.slice(4)],
  ["Lift", climb],
  ["Double", chorus.slice(0, 4)],
  ["Take", chorus.slice(4)],
  ["Skip", ["F#m9", "E6add9", "Dmaj9", "C#7b9"]],
  ["Answer", ["F#m9", "A7/C#", "Dmaj9", "E6add9"]],
  ["Float", bridge.slice(0, 4)],
  ["Blue", bridge.slice(4)],
  ["Rise", ["Bm9", "C#m7", "Dmaj9", "F#7"]],
  ["Rush", climb],
  ["Double+", chorus.slice(0, 4)],
  ["Take+", chorus.slice(4)],
  ["Higher", ["Dmaj9", "E6add9", "C#m7", "F#7"]],
  ["Last", ["Bm9", "E6add9", "Amaj9", "C#7b9"]],
  ["Blink", ["F#m9", "F#m9"]],
];

// [onset, MIDI, gate, articulation]. A clipped DO is answered by a bent YA.
const hook = [
  [[0, 76, 1.5], [3, 76, 1.33], [6, 73, 2.5, 1], [9, 69, 1.5], [11, 71, 1.33], [13, 73, 2.67, 1]],
  [[0, 71, 5, 1], [10, 68, 1.5], [12, 69, 1.33], [14, 71, 1.5]],
  [[0, 76, 1.5], [3, 76, 1.33], [6, 73, 2.33, 1], [9, 68, 1.33], [11, 71, 1.5], [13, 76, 2.67, 1]],
  [[0, 73, 5, 1], [7, 69, 2], [10, 68, 1.33], [12, 66, 2.67, 1]],
  [[0, 78, 1.5], [3, 78, 1.33], [6, 76, 2.5, 1], [9, 73, 1.5], [11, 69, 1.33], [13, 73, 2.5, 1]],
  [[0, 71, 3, 1], [5, 73, 1.5], [7, 76, 2, 1], [10, 78, 1.66], [13, 80, 2.66, 1]],
  [[0, 81, 3.67, 1], [5, 80, 1.33], [7, 78, 2.33, 1], [10, 76, 1.33], [12, 73, 1.33], [14, 69, 1.5]],
  [[0, 68, 3.66, 1], [6, 73, 1.33], [8, 73, 1.33], [10, 71, 1.5, 1]],
];
const last = [
  [[0, 76, 1.5], [3, 76, 1.5], [6, 78, 4.5, 1], [12, 76, 1.5], [14, 73, 1.5]],
  [[0, 71, 2.5, 1], [3, 73, 1.5], [6, 76, 3, 1], [10, 78, 1.33], [12, 80, 3.5, 1]],
  [[0, 80, 1.5], [3, 80, 1.5], [6, 76, 3, 1], [10, 73, 2], [13, 71, 2.5, 1]],
  [[0, 70, 5, 1], [7, 73, 1.5], [10, 76, 2, 1], [13, 78, 2.67, 1]],
  hook[4],
  hook[5],
  [[0, 81, 5, 1], [7, 80, 1.33], [9, 76, 2, 1], [12, 73, 3.33, 1]],
  [[0, 71, 1.33], [2, 71, 1.33], [4, 68, 3, 1], [8, 65, 1.33], [10, 68, 1.33], [12, 73, 2, 1]],
];
// Less dense lines let the keys and the drum fills carry the middle sections.
const themes = {
  street: [
    [[2, 73, 3], [6, 69, 1.5], [9, 68, 2], [12, 66, 3]],
    [[3, 64, 1.5], [6, 68, 3], [12, 71, 1.5], [14, 73, 1.5]],
    [[0, 69, 4], [7, 66, 1.5], [10, 69, 1.5], [13, 73, 2]],
    [[0, 71, 3], [5, 69, 2.5], [10, 64, 4]],
    [[0, 66, 1.5], [3, 69, 2], [6, 73, 4], [12, 74, 2]],
    [[0, 73, 3], [5, 71, 1.33], [7, 68, 1.67], [11, 64, 2]],
    [[2, 66, 2], [5, 69, 2], [8, 73, 2], [11, 76, 4]],
    [[0, 77, 3.5], [6, 76, 1.5], [8, 74, 1.5], [10, 73, 4]],
  ],
  lift: [
    [[0, 66, 3], [4, 69, 2], [7, 71, 5], [14, 73, 1.5]],
    [[0, 68, 3], [4, 71, 2], [7, 73, 5], [14, 76, 1.5]],
    [[0, 69, 3], [4, 73, 2], [7, 76, 3], [11, 78, 4]],
    [[0, 80, 4], [5, 78, 1.33], [7, 77, 3]],
  ],
  skip: [
    [[0, 78, 1.5], [3, 81, 1.5], [6, 80, 1.5], [9, 76, 4]],
    [[2, 73, 1.5], [4, 71, 2], [7, 68, 2], [11, 71, 1.5], [14, 73, 1.5]],
    [[0, 76, 2], [4, 73, 1.5], [6, 69, 1.5], [9, 66, 4]],
    [[2, 68, 1.5], [4, 71, 2], [7, 73, 2.5], [12, 77, 3.5]],
    [[0, 78, 1.5], [3, 81, 1.5], [6, 80, 1.5], [9, 76, 4]],
    [[0, 79, 3], [5, 76, 2], [9, 73, 2], [12, 69, 3]],
    [[0, 66, 3], [5, 69, 2], [9, 73, 2], [12, 76, 3]],
    [[0, 78, 3], [5, 76, 1.5], [7, 73, 1.5], [9, 71, 4]],
  ],
  rise: [
    [[2, 74, 1.33], [5, 73, 1.33], [8, 71, 3.5], [14, 66, 1.33]],
    [[2, 76, 1.33], [5, 73, 1.33], [8, 71, 3.5], [14, 68, 1.33]],
    [[2, 78, 1.33], [5, 76, 1.33], [8, 73, 3.5], [13, 69, 2.5]],
    [[0, 70, 3], [4, 73, 2], [7, 76, 3], [11, 78, 3.5]],
  ],
  float: [
    [[0, 71, 6], [7, 69, 1.67], [10, 66, 4]],
    [[0, 64, 4], [7, 66, 2], [10, 69, 4]],
    [[0, 73, 6], [7, 71, 1.5], [10, 68, 4]],
    [[0, 67, 7], [9, 69, 1.5], [12, 73, 3.5]],
    [[0, 76, 6], [7, 73, 1.5], [10, 69, 3]],
    [[0, 71, 2], [3, 69, 2], [6, 65, 5], [12, 64, 3]],
    [[0, 64, 4], [6, 69, 3], [10, 73, 4]],
    [[0, 76, 4], [5, 73, 1.5], [7, 70, 4], [12, 68, 3]],
  ],
};

export function section(index, x, id) {
  const [name, changes] = form[index];
  const length = changes.length * 96;
  const parts = lanes.map(([label, color], i) => ({
    name: name + " / " + label,
    position: { x, y: i * 32 },
    lines: length,
    tracks: 1,
    background: color,
    foreground: "#191333",
    events: [],
  }));
  const busy = lanes.map(() => []);
  for (let j = 0; j < changes.length; j++) {
    // All sections except the two-bar ending contain four bars. Keep the original
    // bar numbers for the loop, which reuses sections 4 and 5 at timeline offset 0.
    const b = index * 4 + j;
    const k = b % 8;
    const [root, ...voicing] = chords[changes[j]];
    const drop = (b >= 16 && b < 24) || (b >= 48 && b < 64);
    const first = b < 4;
    const build = index === 3 || index === 10 || index === 11;
    const half = index === 8 || index === 9;
    const cut = [3, 15, 23, 31, 47, 55, 63].includes(b);
    const end = index === 16;
    const stop = b === 47 ? 8 : cut ? (b === 63 ? 9 : 12) : 16;
    function note(lane, key, t, pitch, gate, velocity, offset = 0) {
      const line = 96 * j + Math.round(6 * t) + offset;
      const off = Math.min(length - 1, line + Math.round(gate * 6));
      const pattern = parts[lane];
      if (line < 0 || line >= length || (gate && off <= line)) throw new Error("Check " + key + " in bar " + b);
      const free = busy[lane];
      let track = free.findIndex((until) => until < line);
      if (track < 0) track = free.length;
      free[track] = gate ? off : line + (pitch === 49 || key === "fx" ? 96 : 12);
      pattern.tracks = Math.max(pattern.tracks, track + 1);
      const module = id[key];
      pattern.events.push({ line, track, module, note: pitch - 11, velocity: Math.round(velocity) });
      if (gate) pattern.events.push({ line: off, track, module, note: "noteOff" });
    }
    const chord = (key, t, len, vel, notes = voicing) =>
      notes.forEach((n, i) => note(3, key, t, n, len, vel - (i === 1 ? 6 : 0), key === "keys" && i > 1 ? 1 : 0));
    const reply = (t, n, g, v, key = "glass") => note(5, key, t, n, g, v);
    const fx = (t, n, v) => note(6, "fx", t, n, 0, v);
    const hit = (t, n, v, late = 0) => {
      if (t >= stop) return;
      const m = n === 36 ? "kick" : n < 42 ? "snare" : "tops";
      note(n < 42 ? 0 : 1, m, t, n, 0, v, late);
    };

    if (end) {
      if (!j) {
        hit(0, 36, 120);
        hit(0, 49, 64);
        fx(0, 61, 71);
        note(2, "bass", 0, 30, 6.5, 104);
        chord("keys", 0, 12, 94, [52, 57, 61, 68, 73]);
        chord("pad", 0, 10, 75);
        note(4, "ya", 0, 66, 4.5, 111);
        reply(6, 78, 1.33, 86);
        reply(9, 78, 2, 75);
        fx(6, 63, 70);
        fx(9, 63, 52);
      }
      continue;
    }
    if ([0, 16, 24, 48, 56].includes(b)) {
      fx(0, 63, 101);
      fx(3, 63, 81);
    }
    if (b === 0) {
      hit(0, 40, 83);
      hit(3, 40, 62);
      hit(6, 36, 123);
      hit(10, 36, 102);
      hit(12, 38, 108);
      hit(6, 49, 64);
      fx(6, 61, 63);
    } else if (index === 10) {
      if (j === 0 || j === 3) hit(0, 36, 112);
      hit(8, 40, 102, 1);
      if (j === 3) { for (const t of [10, 12, 14, 15]) hit(t, 38, 42 + 4 * t); }
    } else if (b === 47) {
      hit(0, 36, 121);
      hit(4, 38, 109);
      for (const t of [1, 2, 3, 5, 5.5, 6, 6.5, 7, 7.5]) hit(t, 38, 48 + 7 * t);
    } else if (half) {
      for (const t of (j % 2 ? [0, 6, 11] : [0, 10])) hit(t, 36, t ? 80 : 105);
      hit(8, b < 36 ? 40 : 38, 92, 1);
      if (j % 2) hit(14, 40, 59, 1);
    } else {
      const kicks = drop
        ? [[0, 4, 8, 12], [0, 4, 8, 11, 14], [0, 4, 8, 12], [0, 4, 7, 10, 14]]
        : [[0, 7, 10], [0, 6, 11, 14], [0, 7, 10, 15], [0, 6, 10]];
      for (const t of build ? (b === 15 ? [0, 4] : [0, 4, 8, 12]) : kicks[j]) {
        hit(t, 36, t === 0 ? 125 : t % 4 ? 95 : 113);
      }
      for (const t of [4, 12]) hit(t, b >= 4 && b < 8 ? 40 : 38, t === 4 ? 108 : 116, 1);
      if (j % 2) hit(9, 40, 48, 1);
      if (j === 2) hit(15, 38, 44, 1);
      if (b === 14 || b === 46) {
        for (const t of [6, 8, 10, 13, 14, 15]) hit(t, 38, 30 + 4 * t);
      } else if (b === 15) {
        for (const t of [0, 2, 5, 6, 7, 8, 8.5, 9, 9.5, 10, 10.5, 11]) hit(t, 38, 46 + 5 * t);
      } else if (j === 3 && !cut) {
        for (const t of [13.5, 14, 15]) hit(t, 40, 36 + (t - 13) * 15);
      }
    }
    for (const t of [2, 6, 10, 14]) {
      if (index === 10 && (j < 2 || t < 6)) continue;
      if ((b === 0 && t < 6) || (half && t === 6)) continue;
      hit(t, (drop || b % 2 && !half) && t !== 6 ? 46 : 42, half ? 41 : t === 14 ? 89 : 76);
    }
    if (b && !half && index !== 10) {
      for (const t of [1, 3, 7, 9, 11, 15]) {
        if ((b < 8 || build) && t % 4 !== 3) continue;
        hit(t, 44, t % 4 === 3 ? 59 : 36, 1);
      }
      if (drop || index === 7) {
        for (const t of [0, 4, 8, 12]) hit(t, 42, 48);
        if (j === 1 || b >= 56) { for (const t of [5, 5.5, 13, 13.5]) hit(t, 42, t % 1 ? 38 : 52); }
      }
    }
    if ([4, 8, 16, 24, 32, 40, 48, 56, 60].includes(b)) {
      hit(0, 49, drop ? 91 : 60);
      fx(0, 61, drop ? 89 : 52);
    }
    if ([3, 11, 15, 19, 27, 31, 39, 43, 46, 51, 59].includes(b)) fx(0, 60, cut ? 78 : 54);
    if ([3, 15, 23, 55].includes(b)) fx(12, 62, b === 23 || b === 55 ? 64 : 75);

    if (b === 47) fx(8, 62, 97);

    // Offbeat bass articulations and occasional octave slides.
    const bassLine = b === 0
      ? [[6, 2.5], [10, 1.5, 12], [12, 2.8]]
      : index === 10
      ? (j < 3 ? [[0, 9]] : [[0, 4], [6, 2], [10, 4]])
      : half
      ? [[0, 6.5], [10, 3.5, j % 2 ? 7 : 0]]
      : drop
      ? [
        [[0, 3.5], [5.5, 1.8], [8, 2.4], [11, 1, 12], [13.5, 2]],
        [[0, 3], [3.5, 1, 12], [6, 2], [9, 1.5], [11, 2.4], [14, 1.5, 7]],
        [[0, 3.6], [5.5, 1.9], [8, 2.6, 12], [11, 1.5], [14, 1.5]],
        [[0, 3.5], [5.5, 1.4], [7, 2], [10, 1.5, 12], [13, 2.5]],
      ][j]
      : build
      ? [[0, 5.5], [6, 1.5, 12], [8, 3.5], [12, 3]]
      : j % 2
      ? [[0, 3], [5, 1.5, 7], [7, 2], [10, 2.7], [14, 1.5, 12]]
      : [[0, 4.5], [6, 1, 12], [7.5, 2.5], [11, 2.5], [14, 1.5, 7]];
    for (const [t, d, interval = 0] of bassLine) {
      if (t >= stop) continue;
      const slide = t === 13 && drop && !cut;
      note(
        2,
        slide ? "slide" : "bass",
        t,
        root + interval,
        Math.min(d, stop - t - .16),
        (half ? 94 : drop ? 116 : 103) - (interval ? 15 : 0),
      );
    }
    if (first || drop) {
      for (
        const [t, d, v] of (j % 2
          ? [[0, 2.7, 81], [5.5, 1.5, 69], [9, 2.6, 89], [14, 1.44, 69]]
          : [[0, 1.8, 82], [3, 1.33, 64], [6, 3, 91], [10.5, 1.5, 73], [13, 2, 79]])
      ) {
        if (t < stop && (b || t >= 6)) {
          chord("saw", t, Math.min(d, stop - t - .17), first ? v * .87 : v);
        }
      }
      if (b && !cut) {
        chord("pad", 0, 14, drop ? 68 : 44);
      }
      if (b >= 48) {
        chord("keys", 0, 5, 74);
        for (const t of [2, 5, 8, 11, 14]) {
          if (t >= stop) {
            continue;
          }
          reply(t, voicing[[0, 2, 3, 1, 2][(t - 2) / 3]] + 12, 1.33, t === 8 ? 72 : 54);
        }
      }
    } else if (build) {
      chord("pad", 0, stop - 1, 76);
      chord("keys", 0, 6, 88);
      if (j === 3 && b !== 47) chord("keys", 8, 3, 90, chords["C#7b9"].slice(1));
      if (index !== 10) { for (const t of [2, 6, 10, 14]) if (t < stop) chord("saw", t, 1.45, 48 + j * 8); }
      for (let t = 0; t < stop; t += 2) {
        const n = voicing[[0, 2, 1, 3, 1, 2, 3, 2][t / 2]];
        reply(t, n + 12, 1.25, 40 + 2 * (t % 4) + 4 * j);
      }
    } else if (half) {
      chord("pad", 0, 15, 84);
      chord("keys", 0, 9, 92);
      chord("keys", 10, 4, 70, voicing.map((n, i) => i === 0 ? n + 12 : n));
      for (const t of [3, 6, 11, 14]) reply(t, voicing[t % 4] + 12, 1.67, t === 6 ? 49 : 36);
    } else {
      chord("keys", 0, 3.75, 91);
      chord("keys", 6, 1.83, 82);
      chord("keys", j % 2 ? 10 : 11, cut ? .8 : 3, 73);
      if (index !== 1) chord("pad", 0, stop - 2, 59);
      if (index === 6 || index === 7) {
        for (const t of [3, 7, 10, 14]) if (t < stop) chord("saw", t, 1.33, 71);
      }
    }

    if (first || drop) {
      const melody = b >= 56 ? last[k] : hook[k];
      for (const [t, n, d, bend] of melody) {
        const v = t === 0 ? 121 : t === 3 ? 101 : bend ? 116 : 103;
        note(4, bend ? "ya" : "do", t, n, d, v);
        if ((!j || j === 2) && t < 4) reply(t, n + 12, 1.17, 64);
        if (b >= 48 && bend) {
          // Lower harmony follows the nearest supporting chord tone, not a fixed interval.
          const harmony = [...voicing, ...voicing.map((x) => x + 12)].filter((x) => x <= n - 3);
          reply(t, Math.max(...harmony), Math.min(3, d), 88, "air");
        }
        if (b >= 56 && d >= 3) reply(t, n + 12, 1.5, 51);
      }
      if (k === 1) {
        reply(5, 80, 1.4, 92, "air");
        reply(7, 78, 2, 107, "air");
        reply(9, 76, 1.5, 87, "air");
      }
      if (k === 3 && !cut) {
        reply(4, 76, 1.4, 84);
        reply(6, 73, 1.66, 82);
        reply(8, 69, 2, 75);
      }
      if (k === 7 && b !== 63) {
        reply(3, 77, 1.5, 92, "air");
        reply(5, 80, 1.5, 85, "air");
      }
    } else {
      const tune = index === 10
        ? themes.rise[j]
        : build
        ? themes.lift[j]
        : half
        ? themes.float[k]
        : b >= 24
        ? themes.skip[k]
        : themes.street[b - 4];
      for (const [t, n, d] of tune) {
        const sound = index === 10
          ? "air"
          : build
          ? (d > 2 ? "ya" : "do")
          : half
          ? "air"
          : b >= 24
          ? (d > 2 ? "ya" : "glass")
          : b < 8
          ? "glass"
          : "do";
        note(4, sound, t, n, d, half ? 122 : d > 2 ? 108 : 93);
        if ((b >= 36 && half || index === 11) && d > 2) reply(t, n + 12, 1.67, 60);
      }
      if ([5, 9, 25, 29, 32, 34, 40, 41].includes(b)) {
        const n = voicing[2] + 12;
        reply(0, n, 1.33, half ? 61 : 73, "do");
        reply(3, n, 1.33, half ? 52 : 65, "do");
      }
      if (b === 47) {
        fx(12, 63, 117);
        fx(15, 63, 89);
      } else if (b === 15) {
        reply(12, 76, 1.17, 95, "do");
        reply(14, 76, 1.17, 81, "do");
      }
    }
  }
  return parts.filter((part) => part.events.length);
}
