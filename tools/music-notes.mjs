import { readdir, readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readGeneratedManifest } from "./build-generated-assets.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

// The note header has just one field, a block list of unquoted project paths.
// Keep the Markdown (including its heading) intact for a future renderer.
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
export async function readMusicNotes(root = ROOT) {
  const directory = resolve(root, "music-notes");
  const [files, originals, manifest] = await Promise.all([
    readdir(directory),
    readdir(resolve(root, "music"), { recursive: true, withFileTypes: true }),
    readGeneratedManifest(root),
  ]);
  const known = new Set(manifest.assets.map((asset) => asset.path));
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
  return byProject;
}
