// TIDEWIRE / 潮待ち線 — production #115, distribution review #116.
import { readFile } from "node:fs/promises";
import { banks, buildVorbisProject, durationSeconds } from "../music-lib/tidewire.mjs";

async function buildDocument() {
  const pages = new Map(await Promise.all(banks.map(async ({ name }) => {
    const file = new URL("../../../recipes/samples/tidewire/" + name + ".ogg", import.meta.url);
    return [name, await readFile(file)];
  })));
  return buildVorbisProject(pages);
}

export const recipe = {
  schemaVersion: 1,
  issue: 115,
  tags: ["research:generated-music", "research:sampler"],
  outputs: {
    full: {
      title: "TIDEWIRE / 潮待ち線",
      file: "generated/music/tidewire.sunvox",
      summaryFile: "var/music-recipe/tidewire.summary.json",
      params: { bpm: 120, bars: 58, clips: 55, format: "Ogg Vorbis" },
      verification: { durationSeconds, requireAudio: true, maxClippedSamples: 0, maxLeadingSilenceSeconds: 0.02 },
      buildDocument,
    },
  },
};
export default recipe;
