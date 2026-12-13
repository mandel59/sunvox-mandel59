import { createHash } from "node:crypto";

// The full site index remains available to tooling. A phone only needs the
// catalogue and the inspector for the currently opened file.
export function playerFiles({ projects }) {
  const files = new Map();
  const library = projects.map(({ note, ...item }) => {
    const content = JSON.stringify(item);
    const key = createHash("sha256").update(content).digest("hex").slice(0, 24);
    const detail = `site-data/project-${key}.json`;
    files.set(detail, content);
    const { path, title, type, createdOn, duration, project, synth, catalog, sourceRecipe } = item;
    const positions = new Set(item.modules.filter((m) => m.position).map((m) => m.index));
    return {
      path,
      bytes: item.bytes,
      title,
      type,
      createdOn,
      duration,
      note,
      generationTools: item.generationTools,
      detail,
      project: project && { bpm: project.bpm },
      synth: synth && { type: synth.type },
      sourceRecipe: sourceRecipe ?? catalog?.sourceRecipe,
      hasGraph: item.links.some((link) => positions.has(link.from) && positions.has(link.to)),
      hasScore: item.patterns.length > 0,
      hasEmbedded: item.embedded.length > 0,
    };
  });
  files.set("site-data/library.json", JSON.stringify({ projects: library }));
  return files;
}
