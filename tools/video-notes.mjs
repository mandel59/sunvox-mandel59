import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import MarkdownIt from "markdown-it";
import { playPath } from "../src/play-routes.js";
import { videoPath } from "../video/routes.js";

function cue(video, time) {
  const match = /^(\d+):([0-5]\d(?:\.\d+)?)$/.exec(time);
  const at = match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
  if (!(at >= 0 && at < video.duration)) {
    throw new Error(`Invalid timecode in ${video.slug} notes: ${time}`);
  }
  return { time, seconds: at, href: videoPath(video) + "?t=" + at };
}

// Keep the Markdown readable in the repository. Only the build turns the
// timecodes into links, using the current site's base URL for shared scenes.
const markdown = new MarkdownIt("zero").enable(["heading", "backticks"]);
markdown.renderer.rules.code_inline = (tokens, index, options, video) => {
  const { time, seconds, href } = cue(video, tokens[index].content);
  return `<a href="${href}" data-seconds="${seconds}" aria-label="${time} の場面へ">${time}</a>`;
};

export function renderVideoNote(video, source) {
  const text = source.replaceAll("\r\n", "\n").trim();
  const [, title] = /^# (.+)\n/.exec(text) || [];
  const body = text.slice(text.indexOf("\n") + 1).trim();
  if (!title?.trim() || !body) throw new Error("Missing title or body in " + video.slug + " notes");
  return { title: title.trim(), html: markdown.render(body, video) };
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

export function withVideoNote(root, video) {
  const base = resolve(root, "video-notes", video.slug);
  const path = base + ".credits.json";
  const credits = existsSync(path) ? videoCredits(root, video, JSON.parse(readFileSync(path, "utf8"))) : {};
  const article = base + ".md";
  const hasArticle = existsSync(article);
  if (!hasArticle && !Object.keys(credits).length) return video;
  const note = hasArticle
    ? renderVideoNote(video, readFileSync(article, "utf8"))
    : { title: "制作クレジット", html: "" };
  return { ...video, note: { ...note, credits } };
}
