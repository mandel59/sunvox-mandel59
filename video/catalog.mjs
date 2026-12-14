export const review = [
  {
    slug: "tidewire",
    title: "潮待ち線",
    subtitle: "TIDEWIRE",
    description: "夜のホームから潮待隧道を抜け、朝の海でクジラとすれ違う列車の旅。",
    imageAlt: "朝焼けの空を跳ぶクジラと海の上の橋を渡る列車。潮待ち線 / TIDEWIRE",
    project: "generated/music/tidewire.sunvox",
    artist: "Ryusei Yamaguchi",
    duration: 116,
    kind: "sunvox",
    files: ["portal.sunvox", "scene.wasm", "sunvox.wasm", "sound-worker.js"],
    theme: { background: "#160f20", glow: "#833955", accent: "#ff98ba", secondary: "#ffca8c" },
    // Each named SunVox section begins on the same line in the MV edit.
    chapters: [
      [0, "雨の車窓"], [8, "潮待駅"], [16, "夜の鉄橋"], [24, "橋上の列車"],
      [32, "車輪のリズム"], [40, "回転する鉄橋"], [48, "潮待隧道"], [56, "出口の光"],
      [64, "朝の海"], [72, "クジラの跳躍"], [80, "尾灯を追って"], [88, "朝の高架橋"],
      [96, "クジラの瞳"], [104, "帰りの窓"],
    ],
  },
  {
    slug: "double-take",
    title: "二度見",
    subtitle: "DOUBLE TAKE",
    description: "黒猫と白猫が二度見する、32拍で一周する縦長のモーションポスター。",
    imageAlt: "青い市松模様の床で踊る黒猫と白猫。二度見 / DOUBLE TAKE",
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

// An entry in review alone never authorizes publication.
export const published = ["tidewire", "double-take"].map((slug) => {
  const video = review.find((item) => item.slug === slug);
  if (!video) throw new Error("Unknown published video: " + slug);
  return video;
});
