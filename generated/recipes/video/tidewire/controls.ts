import type { Film, Variant } from "../../../../video/scene-contract.ts";
import type { ChapterVariant, ControlSpec, Track } from "../../../../video/control-contract.ts";

import { flatCuts, rideCuts } from "./journey.mjs";

// Tidewire authoring adapter. Reuse the two real edits and transition IDs.
// This runs when describing the work, never in the players' UI code.
function chapterList(items: readonly ChapterVariant["items"][number][]): ChapterVariant["items"] {
  if (!items.length) throw Error("Missing Tidewire chapters");
  return [items[0], ...items.slice(1)];
}

export function tidewireControls(
  film: Extract<Film, { kind: "scene" }>,
  labels: Readonly<Record<string, string>>,
  sections: readonly ChapterVariant["items"][number][],
): ControlSpec {
  const flat = film.views.find(v => v.id === "flat");
  const ride = film.views.find(v => v.id === "ride");
  const ids = ride?.choices?.transition;
  if (!flat || !ride || !ids || !film.audio || !sections.length) throw Error("Incomplete Tidewire package");
  const item = (id: string) => ({ id, label: labels[id] });
  const picture = (view: Variant, label: string): Track => ({
    id: view.id, label, source: view.id, timeline: "show",
  });
  return {
    version: 1, work: film.id,
    timelines: [{ id: "show", duration: film.duration, seek: "reconstruct" }],
    chapterSets: [
      {
        id: "scenes", label: "沿線の風景", role: "scenes", timeline: "show",
        variants: [
          { track: flat.id, items: chapterList(flatCuts) },
          { track: ride.id, items: chapterList(rideCuts), pausedOffset: 1 },
        ],
      },
      {
        id: "music", label: "楽曲の構成", role: "sections", timeline: "show",
        variants: [{ items: chapterList(sections) }],
      },
    ],
    groups: [
      {
        id: "picture", label: "映像", kind: "video", role: "main",
        selection: "one", initial: [flat.id], quick: true,
        tracks: [
          { ...picture(flat, "2D"), actionLabel: "平面版で見る" },
          {
            ...picture(ride, "3D"), actionLabel: "3D で見る",
            choices: [{
              id: "transition", label: "場面転換", shortLabel: "転換", group: "appearance",
              quick: true, queryKey: "transition",
              default: ids[0], values: [item(ids[0]), ...ids.slice(1).map(item)],
            }],
            reviewActions: [{
              id: "preview-transition", label: "次の切替を再生", role: "preview", relatedTo: "transition", quick: true,
            }],
          },
        ],
      },
      {
        id: "sound", label: "音声", kind: "audio", role: "main",
        selection: "one", initial: ["music"],
        tracks: [{ id: "music", label: "主音声", source: "audio", timeline: "show" }],
      },
    ],
  };
}
