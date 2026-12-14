import MarkdownIt from "markdown-it";
import { playLink, playerRoutes, readPlayUrl } from "../src/play-routes.js";
import { readdir, readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readGeneratedManifest } from "./build-generated-assets.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

// The note header has just one field, a block list of unquoted project paths.
// Keep the Markdown (including its heading) intact for the site renderer.
export function parseMusicNote(path, text) {
  const source = text.replace(/^\uFEFF/u, "").replaceAll("\r\n", "\n");
  const header = /^---\nprojects:\n([\s\S]*?)\n---(?:\n|$)/u.exec(source);
  if (!header) throw new Error(`${path}: expected a projects list between --- lines`);

  const projects = header[1].split("\n").map((line) => {
    const entry = /^  - ((?:generated\/)?music\/.+\.sunvox)$/u.exec(line);
    if (!entry) throw new Error(`${path}: expected "  - music/…sunvox" or "  - generated/music/…sunvox", got ${line}`);
    return entry[1];
  });
  const markdown = source.slice(header[0].length).trimStart();
  const heading = /^# (.+)\n/u.exec(markdown);
  const title = heading?.[1].trim();
  if (!title || !markdown.slice(heading[0].length).trim()) {
    throw new Error(`${path}: expected a # title and a note body`);
  }
  return { path, title, projects, markdown };
}

// Generated binaries may be absent in a fresh checkout. Use their distribution
// records and match the exact repository paths used by the project index.
export async function readMusicMetadata(root = ROOT) {
  const directory = resolve(root, "music-notes");
  const [files, originals, manifest] = await Promise.all([
    readdir(directory),
    readdir(resolve(root, "music"), { recursive: true, withFileTypes: true }),
    readGeneratedManifest(root),
  ]);
  const known = new Set(manifest.assets.filter(asset => asset.path.startsWith("generated/music/")).map(asset => asset.path));
  for (const entry of originals) {
    if (entry.isFile() && entry.name.endsWith(".sunvox")) {
      known.add(relative(root, resolve(entry.parentPath, entry.name)).replaceAll("\\", "/"));
    }
  }

  const byProject = new Map();
  for (const file of files.sort()) {
    if (!file.endsWith(".md") || file === "README.md" || file === "TEMPLATE.md") continue;
    const path = `music-notes/${file}`;
    const note = parseMusicNote(path, await readFile(resolve(directory, file), "utf8"));
    for (const project of note.projects) {
      if (!known.has(project)) throw new Error(`${path}: unknown music project ${project}`);
      const previous = byProject.get(project);
      if (previous) throw new Error(`${path}: ${project} already listed in ${previous.path}`);
      byProject.set(project, note);
    }
  }
  const tools = new Map();
  if (files.includes("tools.json")) {
    const data = JSON.parse(await readFile(resolve(directory, "tools.json"), "utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("music-notes/tools.json: expected a project map");
    for (const [path, list] of Object.entries(data)) {
      const at = "music-notes/tools.json: " + path;
      if (!known.has(path)) throw new Error(at + " is not a known music project");
      if (!Array.isArray(list) || !list.length) throw new Error(at + " requires at least one tool");
      const names = new Set();
      for (const tool of list) {
        if (typeof tool?.name !== "string" || !tool.name.trim() || names.has(tool.name.trim())) {
          throw new Error(at + " requires unique, non-empty tool names");
        }
        names.add(tool.name.trim());
        if (tool.role !== undefined && (typeof tool.role !== "string" || !tool.role.trim())) {
          throw new Error(at + " has an invalid tool role");
        }
        if (tool.url !== undefined && (typeof tool.url !== "string" || !URL.canParse(tool.url) || new URL(tool.url).protocol !== "https:")) {
          throw new Error(at + " requires an HTTPS tool URL");
        }
      }
      tools.set(path, list);
    }
  }
  return { notes: byProject, tools, manifest };
}

export async function readMusicNotes(root = ROOT) {
  return (await readMusicMetadata(root)).notes;
}

// Only the build step renders repository-authored Markdown. Keep raw HTML and
// embedded media disabled and resolve source links independently of the player URL.
const markdown = new MarkdownIt({ html: false }).disable("image");
markdown.renderer.rules.link_open = (tokens, index, options, env, renderer) => {
  const token = tokens[index];
  const href = token.attrGet("href");
  const url = new URL(href, new URL(env.path, "https://github.com/mandel59/sunvox-mandel59/blob/main/"));
  const legacy = url.hash.startsWith("#file=");
  if (url.origin === "https://sunvox-projects.ryusei.dev" && (legacy || url.pathname.startsWith("/play/"))) {
    const point = readPlayUrl(url, env.routes);
    const seconds = (legacy ? new URLSearchParams(url.hash.slice(1)) : url.searchParams).get("t");
    if (!point?.path || !/^\d+(?:\.\d+)?$/u.test(seconds) || !Number.isFinite(Number(seconds))) {
      throw new Error(`${env.path}: invalid project or timestamp in ${href}`);
    }
    token.attrSet("href", playLink(point.path, point.seconds));
    token.attrSet("class", "cue");
  } else if (url.protocol === "https:" || url.protocol === "http:") {
    token.attrSet("href", url.href);
    token.attrSet("target", "_blank");
    token.attrSet("rel", "noopener noreferrer");
  } else {
    token.attrs = [];
  }
  return renderer.renderToken(tokens, index, options);
};

export function renderMusicNote({ path, title, projects, markdown: source }) {
  const body = source.slice(source.indexOf("\n") + 1);
  return { path, title, html: markdown.render(body, { path, routes: playerRoutes(projects) }) };
}
