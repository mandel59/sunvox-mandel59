import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { playPath } from "../src/play-routes.js";
import { videoPath } from "../video/routes.js";

function cue(video, time) {
  const match = /^(\d+):([0-5]\d(?:\.\d+)?)$/.exec(time);
  const at = match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
  if (!(at >= 0 && at < video.duration)) {
    throw new Error(`Invalid timecode in ${video.slug} credits: ${time}`);
  }
  return { time, seconds: at, href: videoPath(video) + "?t=" + at };
}

const fields = {
  materials: ["source", "license", "time"],
  tools: ["version"],
  agents: ["model"],
};

export function videoCredits(root, video, data) {
  const name = video.slug + ".credits.json";
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(name + ": expected an object");
  const result = {};
  for (const [group, entries] of Object.entries(data)) {
    if (!Object.hasOwn(fields, group) || !Array.isArray(entries)) throw new Error(name + ": invalid " + group);
    if (!entries.length) continue;
    const allowed = ["name", "role", "url", "files", ...fields[group]];
    result[group] = entries.map((item, index) => {
      const where = `${name}: ${group}[${index}]`;
      if (!item || typeof item !== "object" || !item.name || !item.role) {
        throw new Error(where + ": name and role required");
      }
      // Source files document provenance in Git. Don't publish their paths.
      const { files = [], time, ...entry } = item;
      for (const [key, value] of Object.entries(item)) {
        if (!allowed.includes(key) || (key !== "files" && (typeof value !== "string" || !value.trim()))) {
          throw new Error(where + ": invalid " + key);
        }
      }
      if (!Array.isArray(files)) throw new Error(where + ": invalid files");
      for (const path of files) {
        if (typeof path !== "string" || /[:\\]/.test(path) || path.split("/").some(p => !p || p === "." || p === "..") ||
            !statSync(resolve(root, path), { throwIfNoEntry: false })?.isFile()) {
          throw new Error(where + ": invalid source file " + path);
        }
      }
      if (entry.url && !(video.project && entry.url === playPath(video.project))) {
        const url = URL.canParse(entry.url) && new URL(entry.url);
        if (!url || url.protocol !== "https:" || url.username || url.password) {
          throw new Error(where + ": expected HTTPS or the related track URL");
        }
        entry.url = url.href;
      }
      if (time) entry.cue = cue(video, time);
      return entry;
    });
  }
  return result;
}

// Only the structured credits belong in the player. Markdown stays in Git.
export function withVideoCredits(root, video) {
  const path = resolve(root, "video-notes", video.slug + ".credits.json");
  if (!existsSync(path)) return video;
  const credits = videoCredits(root, video, JSON.parse(readFileSync(path, "utf8")));
  return Object.keys(credits).length ? { ...video, credits } : video;
}
