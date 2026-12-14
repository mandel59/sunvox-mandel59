// Only entries explicitly selected for publication go into the normal site build.
// The local review build has its own media directory and output directory.
export const published = [];

export const review = [
  {
    slug: "tidewire",
    title: "潮待ち線",
    subtitle: "TIDEWIRE",
    project: "generated/music/tidewire.sunvox",
    artist: "Ryusei Yamaguchi",
    duration: 116,
    kind: "sunvox",
    files: ["portal.sunvox", "scene.wasm", "sunvox.wasm", "sound-worker.js"],
    theme: { background: "#160f20", glow: "#833955", accent: "#ff98ba", secondary: "#ffca8c" },
    chapters: [
      [0, "雨の車窓"], [10, "潮待ち駅"], [25, "夜の鉄橋"], [44, "潮待隧道"],
      [72, "朝の海"], [81, "追走"], [97, "クジラの瞳"], [104.2, "帰りの窓"],
    ],
  },
  {
    slug: "double-take",
    title: "二度見",
    subtitle: "DOUBLE TAKE",
    project: "generated/music/double-take-15s.sunvox",
    artist: "Ryusei Yamaguchi",
    duration: 15,
    kind: "sunvox",
    files: ["player.js", "scene.js", "graphics.js", "atlas.js", "sound-worker.js"],
    portrait: true,
    theme: { background: "#0b112c", glow: "#3c43c9", accent: "#dbff48", secondary: "#76e5ff" },
    chapters: [],
  },
];
