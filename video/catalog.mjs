import { flatCuts } from "../generated/recipes/video/tidewire/journey.mjs";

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
    posterTime: 75.3,
    kind: "sunvox",
    scene: "film.json",
    files: [
      "player.js", "scene-runtime.mjs", "scene-audio.mjs", "scene-controls.mjs", "film.json",
      "audio.mjs", "portal.sunvox", "sunvox.wasm", "sound-worker.js",
      "flat.mjs", "scene.wasm", "picture.mjs", "print.mjs", "title.mjs",
      "ride.mjs", "journey.mjs", "mesh.mjs", "ride.webp",
      "tide-light.mjs", "tide-route.mjs", "tide-model.mjs", "tide-wheels.mjs",
      "tide-bridge.mjs", "tide-interior.mjs", "tide-mesh.mjs",
    ],
    theme: { background: "#160f20", glow: "#833955", accent: "#ff98ba", secondary: "#ffca8c" },
    chapters: flatCuts.map(({ at, label }) => [at, label]),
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
    scene: "film.json",
    files: [
      "player.js", "scene-runtime.mjs", "scene-audio.mjs", "scene-controls.mjs", "film.json", "audio.mjs", "sound-worker.js",
      "flat.mjs", "scene.js", "graphics.js", "atlas.js",
      "cats.mjs", "dance.mjs", "stage.mjs", "mesh.mjs", "cats.webp",
    ],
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
