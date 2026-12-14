import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import MarkdownIt from "markdown-it";
import { videoPath } from "../video/routes.js";

// Keep the Markdown readable in the repository. Only the build turns the
// timecodes into links, using the current site's base URL for shared scenes.
const markdown = new MarkdownIt("zero").enable(["heading", "backticks"]);
markdown.renderer.rules.code_inline = (tokens, index, options, video) => {
  const time = tokens[index].content;
  const match = /^(\d+):([0-5]\d(?:\.\d+)?)$/.exec(time);
  const at = match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
  if (!(at >= 0 && at < video.duration)) {
    throw new Error(`Invalid timecode in ${video.slug} notes: ${time}`);
  }
  return `<a href="${videoPath(video)}?t=${at}" data-seconds="${at}" aria-label="${time} の場面へ">${time}</a>`;
};

export function renderVideoNote(video, source) {
  const text = source.replaceAll("\r\n", "\n").trim();
  const [, title] = /^# (.+)\n/.exec(text) || [];
  const body = text.slice(text.indexOf("\n") + 1).trim();
  if (!title?.trim() || !body) throw new Error("Missing title or body in " + video.slug + " notes");
  return { title: title.trim(), html: markdown.render(body, video) };
}

export function withVideoNote(root, video) {
  const path = resolve(root, "video-notes", video.slug + ".md");
  if (!existsSync(path)) return video;
  return { ...video, note: renderVideoNote(video, readFileSync(path, "utf8")) };
}
