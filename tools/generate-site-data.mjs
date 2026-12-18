#!/usr/bin/env node
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";

import { BuildCache } from "./build-cache.mjs";
import { readMusicMetadata, renderMusicNote } from "./music-notes.mjs";
import { analyzeSunsynthFile, parseProbe } from "./sunsynth-characterize.mjs";
import { withSunVoxSlot, loadProjectFromBuffer } from "./sunvox-node.mjs";
import { parseContainer } from "./sunvox-codec.mjs";
import { buildOutline } from "./sunvox-outline.mjs";
import { loadEditRecipe } from "./sunvox-edit-recipe.mjs";
import { loadMusicRecipe } from "./sunvox-music-recipe.mjs";
import { isMusicCreationDate } from "./build-generated-assets.mjs";

const WORKSPACE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function resolveWorkspacePath(pathValue) {
  if (!pathValue) {
    return pathValue;
  }
  if (isAbsolute(pathValue)) {
    return pathValue;
  }
  return resolve(WORKSPACE_ROOT, pathValue);
}

function relativeWorkspacePath(filePath) {
  return relative(WORKSPACE_ROOT, filePath).replaceAll("\\", "/");
}

export const DEFAULT_ROOTS = ["music", "instruments", "generated/music", "generated/instruments"];
const DEFAULT_EDIT_RECIPE_ROOTS = ["generated/recipes/sunvox-edit"];
const DEFAULT_MUSIC_RECIPE_ROOTS = ["generated/recipes/music"];
const DEFAULT_OUTPUT = "site-data/sunvox-projects.json";
const SUNVOX_EXTENSIONS = new Set([".sunvox", ".sunsynth"]);
const RECIPE_EXTENSIONS = new Set([".mjs"]);
const PATTERN_ICON_SIZE = 16;
const CATALOG_SCHEMA_VERSION = 1;
const CATALOG_PROBE = parseProbe("C4:96:0.25");
const CATALOG_RENDER_METHOD = "pattern-playback";
const DETAILED_CATALOG_RECIPE_PATH = "generated/recipes/sunvox-edit/scratch-fmx.mjs";

export function mergeRootLists(...rootLists) {
  const merged = [];
  const seen = new Set();
  for (const roots of rootLists) {
    for (const root of roots ?? []) {
      if (typeof root !== "string") {
        continue;
      }
      const trimmed = root.trim();
      if (!trimmed || seen.has(trimmed)) {
        continue;
      }
      seen.add(trimmed);
      merged.push(trimmed);
    }
  }
  return merged;
}

export function parsePreviewRoots(value) {
  if (typeof value !== "string") {
    return [];
  }
  return value
    .split(/[;\r\n]+/u)
    .map((root) => root.trim())
    .filter(Boolean);
}

export async function findSunVoxFiles(paths) {
  const files = [];
  for (const input of paths) {
    const path = resolveWorkspacePath(input);
    let entries;
    try {
      entries = await readdir(path, { withFileTypes: true });
    } catch {
      if (SUNVOX_EXTENSIONS.has(extname(path).toLowerCase())) {
        files.push(path);
      }
      continue;
    }
    for (const entry of entries) {
      files.push(...await findSunVoxFiles([join(path, entry.name)]));
    }
  }
  return files.sort((a, b) => a.localeCompare(b, "en"));
}

async function findRecipeFiles(paths) {
  const files = [];
  for (const input of paths) {
    const path = resolveWorkspacePath(input);
    let entries;
    try {
      entries = await readdir(path, { withFileTypes: true });
    } catch {
      if (RECIPE_EXTENSIONS.has(extname(path).toLowerCase())) {
        files.push(path);
      }
      continue;
    }
    for (const entry of entries) {
      files.push(...await findRecipeFiles([join(path, entry.name)]));
    }
  }
  return files.sort((a, b) => a.localeCompare(b, "en"));
}

function addRecipeSource(sources, recipePath, outputPath, issue) {
  const recipeSource = {
    path: recipePath,
    name: basename(recipePath),
    ...(issue !== undefined ? { issue } : {}),
  };
  const previous = sources.get(outputPath);
  if (previous) {
    throw new Error(
      `Duplicate generated output declaration ${outputPath}: ${previous.path} and ${recipePath}`,
    );
  }
  sources.set(outputPath, recipeSource);
}

async function collectGeneratedSourceRecipes({
  editRecipeRoots = DEFAULT_EDIT_RECIPE_ROOTS,
  musicRecipeRoots = DEFAULT_MUSIC_RECIPE_ROOTS,
} = {}) {
  const editRecipeFiles = await findRecipeFiles(editRecipeRoots);
  const musicRecipeFiles = await findRecipeFiles(musicRecipeRoots);
  const sources = new Map();
  for (const recipeFile of editRecipeFiles) {
    const recipe = await loadEditRecipe(recipeFile, { cacheBust: true });
    const recipePath = relativeWorkspacePath(recipeFile);
    for (const output of Object.values(recipe.outputs)) {
      if (output.kind !== "sunsynth" || extname(output.file).toLowerCase() !== ".sunsynth") {
        continue;
      }
      addRecipeSource(sources, recipePath, `generated/instruments/${basename(output.file)}`, recipe.issue);
    }
  }
  for (const recipeFile of musicRecipeFiles) {
    const recipe = await loadMusicRecipe(recipeFile, { cacheBust: true });
    const recipePath = relativeWorkspacePath(recipeFile);
    for (const output of Object.values(recipe.outputs)) {
      if (extname(output.file).toLowerCase() !== ".sunvox") {
        continue;
      }
      const outputPath = relativeWorkspacePath(resolveWorkspacePath(output.file));
      addRecipeSource(sources, recipePath, outputPath, recipe.issue);
    }
  }
  return sources;
}

function sourceRootForPath(path, roots) {
  return roots.find((root) => path === root || path.startsWith(`${root}/`));
}

function deploymentSummary(path, roots) {
  const defaultRoot = sourceRootForPath(path, DEFAULT_ROOTS);
  const sourceRoot = sourceRootForPath(path, roots);
  return {
    status: defaultRoot ? "deploy" : "preview-only",
    deploy: Boolean(defaultRoot),
    previewOnly: Boolean(sourceRoot && !defaultRoot),
    root: sourceRoot ?? defaultRoot,
  };
}

function finiteRounded(value, digits = 3) {
  return Number.isFinite(value) ? Number(value.toFixed(digits)) : undefined;
}

function roundedInteger(value) {
  return Number.isFinite(value) ? Math.round(value) : undefined;
}

function stripUndefinedEntries(value) {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined));
}

function catalogLoudness(features) {
  const activeRms = Math.max(features.loudness?.maxShortRms ?? 0, features.level.transientRms, features.level.bodyRms);
  const headroomDb = features.loudness?.headroomDb ?? (features.level.peak > 0 ? -20 * Math.log10(features.level.peak) : 120);
  const maxMomentaryLufs = features.loudness?.maxMomentaryLufs;
  if (
    features.loudness?.clippedSamples > 0 ||
    headroomDb < 1 ||
    (Number.isFinite(maxMomentaryLufs) && maxMomentaryLufs >= -13) ||
    activeRms >= 0.2 ||
    features.level.peak >= 0.8
  ) {
    return "loud";
  }
  if ((Number.isFinite(maxMomentaryLufs) && maxMomentaryLufs <= -24) || (activeRms < 0.06 && features.level.peak < 0.25)) {
    return "quiet";
  }
  return "medium";
}

function stableCatalogTags(tags, { detailed = false, loudness } = {}) {
  if (!detailed) {
    return loudness ? [loudness] : [];
  }
  const stableTags = tags.filter((tag) => !["quiet", "medium", "loud", "dark", "warm", "bright", "airy"].includes(tag));
  if (loudness) {
    stableTags.unshift(loudness);
  }
  return stableTags.length ? stableTags : tags.slice(0, 1);
}

function compactMeasurement(result, { detailed = false } = {}) {
  const { features, measurement } = result;
  const release = features.envelope.release;
  const loudness = catalogLoudness(features);
  const summary = {
    tool: "sunsynth-characterize",
    sourceFile: measurement.sourceFile.replaceAll("\\", "/"),
    renderMethod: measurement.renderMethod,
    input: {
      id: measurement.input.id,
      noteLabel: measurement.input.noteLabel,
      velocity: measurement.input.velocity,
      gateSeconds: measurement.input.requestedGateSeconds,
    },
    playback: {
      sampleRate: measurement.playback.sampleRate,
      channels: measurement.playback.channels,
      actualGateSeconds: finiteRounded(measurement.playback.actualGateSeconds, 6),
    },
    level: stripUndefinedEntries({
      loudness,
    }),
    tags: stableCatalogTags(features.tags, { detailed, loudness }),
  };
  if (!detailed) {
    return summary;
  }
  return {
    ...summary,
    level: stripUndefinedEntries({
      ...summary.level,
      rms: finiteRounded(features.level.rms, 2),
      peak: finiteRounded(features.level.peak, 2),
      activeRms: finiteRounded(features.loudness?.activeRms, 2),
      maxShortRms: finiteRounded(features.loudness?.maxShortRms, 2),
      activeLufs: finiteRounded(features.loudness?.activeLufs, 1),
      maxMomentaryLufs: finiteRounded(features.loudness?.maxMomentaryLufs, 1),
      headroomDb: finiteRounded(features.loudness?.headroomDb, 1),
      bodyRms: finiteRounded(features.level.bodyRms, 2),
      tailToBodyRatio: finiteRounded(features.level.tailToBodyRatio, 2),
    }),
    envelope: stripUndefinedEntries({
      attackMs: roundedInteger(features.envelope.attackMs),
      releaseStatus: release.status,
      releaseMs: roundedInteger(release.ms),
      tailDurationMs: roundedInteger(features.envelope.tailDurationMs),
    }),
    spectrum: stripUndefinedEntries({
      bodyCentroidHz: roundedInteger(features.spectrum.body.centroidHz),
      bodyInharmonicityCents: finiteRounded(features.spectrum.body.inharmonicityCents, 1),
      transientHighRatio: finiteRounded(features.spectrum.transient.highRatio, 2),
    }),
    stereo: stripUndefinedEntries({
      sideToMidRatio: finiteRounded(features.stereo.sideToMidRatio, 2),
    }),
    diagnosis: features.diagnosis,
  };
}

function shouldCatalogAsset(project) {
  return project.type === "synth";
}

export function analyzeCatalogSynth(file) {
  // SunVox seeds noise from Date.now(). Use the same seed on every catalog build.
  return analyzeSunsynthFile(file, CATALOG_PROBE, CATALOG_RENDER_METHOD, { fixedTimeMs: 0 });
}

async function generatedAssetCatalogEntry({ file, path, project, sourceRecipe, sourceRoots }) {
  if (!shouldCatalogAsset(project)) {
    return undefined;
  }
  const detailed = project.synth?.type === "FMX" && sourceRecipe?.path === DETAILED_CATALOG_RECIPE_PATH;
  const measurement = compactMeasurement(await analyzeCatalogSynth(file), { detailed });
  return {
    schemaVersion: CATALOG_SCHEMA_VERSION,
    path,
    title: project.title,
    type: project.type,
    synthType: project.synth.type,
    ...(sourceRecipe ? { sourceRecipe } : {}),
    deployment: deploymentSummary(path, sourceRoots),
    ...(measurement ? { measurement } : {}),
  };
}

function fileTitle(path, outline) {
  return outline.project?.name || outline.synth?.name || path.replace(/^.*[\\/]/u, "");
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data = Buffer.alloc(0)) {
  const typeBuffer = Buffer.from(type, "ascii");
  const chunk = Buffer.alloc(8 + data.length + 4);
  chunk.writeUInt32BE(data.length, 0);
  typeBuffer.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 8 + data.length);
  return chunk;
}

function rgbBytes(color, fallback) {
  const match = /^#?([0-9a-f]{6})$/iu.exec(color ?? "");
  const value = match?.[1] ?? fallback;
  return [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16));
}

function patternIconDataUrl(pattern) {
  if (pattern.flags?.noIcon || !pattern.iconBase64) {
    return undefined;
  }
  const iconBytes = Buffer.from(pattern.iconBase64, "base64");
  const expectedBytes = (PATTERN_ICON_SIZE * PATTERN_ICON_SIZE) / 8;
  if (iconBytes.length !== expectedBytes) {
    return undefined;
  }

  const rows = [];
  for (let y = 0; y < PATTERN_ICON_SIZE; y += 1) {
    const row = iconBytes.readUInt16LE(y * 2);
    rows.push(0);
    for (let x = 0; x < PATTERN_ICON_SIZE; x += 1) {
      const bit = (row >> (15 - x)) & 1;
      rows.push(bit);
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(PATTERN_ICON_SIZE, 0);
  header.writeUInt32BE(PATTERN_ICON_SIZE, 4);
  header[8] = 8;
  header[9] = 3;
  const palette = Buffer.from([
    ...rgbBytes(pattern.background, "ffffff"),
    ...rgbBytes(pattern.foreground, "000000"),
  ]);
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("PLTE", palette),
    pngChunk("IDAT", deflateSync(Buffer.from(rows))),
    pngChunk("IEND"),
  ]);
  return `data:image/png;base64,${png.toString("base64")}`;
}

function patternModuleReferences(pattern, modules) {
  const moduleByIndex = new Map(modules.map((module) => [module.index, module]));
  const references = new Map();
  for (const event of pattern.events ?? []) {
    if (event.module === undefined) {
      continue;
    }
    const module = moduleByIndex.get(event.module);
    const previous = references.get(event.module);
    references.set(event.module, {
      index: event.module,
      name: event._moduleName ?? module?.name ?? `#${event.module}`,
      ...(event._moduleType ?? module?.type ? { type: event._moduleType ?? module?.type } : {}),
      ...(module?.color ? { color: module.color } : {}),
      eventCount: (previous?.eventCount ?? 0) + 1,
    });
  }
  return [...references.values()].sort((a, b) => a.index - b.index);
}

function isClonePattern(pattern) {
  return pattern.infoFlags?.clone === true;
}

function patternSource(pattern, patternsByIndex) {
  if (!isClonePattern(pattern) || !Number.isInteger(pattern.parent)) {
    return pattern;
  }
  return patternsByIndex.get(pattern.parent) ?? pattern;
}

function patternSummary(pattern, modules, patternsByIndex) {
  const clone = isClonePattern(pattern);
  const source = patternSource(pattern, patternsByIndex);
  const iconDataUrl = patternIconDataUrl(pattern) ?? (clone ? patternIconDataUrl(source) : undefined);
  const lines = pattern.lines ?? (clone ? source.lines : undefined);
  const tracks = pattern.tracks ?? (clone ? source.tracks : undefined);
  return {
    index: pattern.index,
    ...(pattern.name ? { name: pattern.name } : {}),
    ...(pattern.position ? { position: pattern.position } : {}),
    ...(lines !== undefined ? { lines } : {}),
    ...(tracks !== undefined ? { tracks } : {}),
    ...(clone ? { infoFlags: { clone: true } } : {}),
    ...(pattern.parent !== undefined ? { parent: pattern.parent } : {}),
    ...(pattern.parentId !== undefined ? { parentId: pattern.parentId } : {}),
    ...(iconDataUrl ? { icon: { src: iconDataUrl, width: PATTERN_ICON_SIZE, height: PATTERN_ICON_SIZE } } : {}),
    eventCount: pattern.eventCount,
    moduleReferences: patternModuleReferences(source, modules),
  };
}

function isVisiblePattern(pattern) {
  return pattern.eventCount > 0 || Boolean(pattern.name?.trim()) || isClonePattern(pattern);
}

function siteControllerSummary(controller, { includeRanges = false } = {}) {
  if (includeRanges && typeof controller.value === "number") {
    return controller;
  }
  const { min, max, ...summary } = controller;
  return summary;
}

function moduleSummary(module, options = {}) {
  return {
    index: module.index,
    name: module.name,
    kind: module.kind,
    ...(module.type ? { type: module.type } : {}),
    ...(module.position ? { position: module.position } : {}),
    ...(module.scale !== undefined ? { scale: module.scale } : {}),
    ...(module.color ? { color: module.color } : {}),
    flags: module.flags,
    inputCount: module.inputs.length,
    outputCount: module.outputs.length,
    controllerCount: module.controllerCount,
    ...(module.controllers?.length
      ? { controllers: module.controllers.map((controller) => siteControllerSummary(controller, options)) }
      : {}),
    ...(module.userControllers?.length ? { userControllers: module.userControllers } : {}),
    dataChunkCount: module.dataChunkCount,
    ...(module.dataChunks?.length ? { dataChunks: module.dataChunks } : {}),
    embeddedCount: module.embeddedCount,
  };
}

function linkSummary(link) {
  return {
    from: link.from,
    to: link.to,
    kind: link.kind,
    ...(link.fromSlot !== undefined ? { fromSlot: link.fromSlot } : {}),
    ...(link.toSlot !== undefined ? { toSlot: link.toSlot } : {}),
    fromName: link._fromName,
    toName: link._toName,
    valid: link.valid,
  };
}

function outlineStats(outline) {
  const visiblePatterns = (outline.patterns ?? []).filter(isVisiblePattern);
  return {
    modules: outline.graph?.modules ?? outline.modules?.length ?? 0,
    activeModules: outline.graph?.activeModules ?? 0,
    links: outline.graph?.edges ?? outline.links?.length ?? 0,
    patterns: visiblePatterns.length,
    events: (outline.patterns ?? []).reduce((total, pattern) => total + pattern.eventCount, 0),
    embeddedContainers: outline.embedded?.length ?? 0,
  };
}

function embeddedSummary(embedded) {
  return {
    hostModule: embedded.hostModule,
    hostName: embedded.hostName,
    hostType: embedded.hostType,
    hostKind: embedded.hostKind,
    ...(embedded.hostColor ? { hostColor: embedded.hostColor } : {}),
    dataChunkIndex: embedded.dataChunkIndex,
    ...(embedded.dataChunkName ? { dataChunkName: embedded.dataChunkName } : {}),
    document: documentSummary(embedded.document, embedded.document.sourceName),
  };
}

function documentSummary(outline, path) {
  const modules = outline.modules ?? [];
  const visiblePatterns = (outline.patterns ?? []).filter(isVisiblePattern);
  const patternsByIndex = new Map((outline.patterns ?? []).map((pattern) => [pattern.index, pattern]));
  return {
    path,
    title: fileTitle(path, outline),
    magic: outline.magic,
    type: outline.magic === "SSYN" ? "synth" : "project",
    ...(outline.project ? { project: outline.project } : {}),
    ...(outline.synth ? { synth: moduleSummary(outline.synth, { includeRanges: true }) } : {}),
    stats: outlineStats(outline),
    modules: modules.filter((module) => module.kind !== "empty").map(moduleSummary),
    links: (outline.links ?? []).map(linkSummary),
    patterns: visiblePatterns.map((pattern) => patternSummary(pattern, modules, patternsByIndex)),
    embedded: (outline.embedded ?? []).map(embeddedSummary),
  };
}

function originalMusicDate(project) {
  if (!project.path.startsWith("music/")) return undefined;
  const dateInTitle = /^(\d{4}-\d{2}-\d{2})(?: \d{2}-\d{2})?$/u.exec(project.project?.name ?? "")?.[1];
  if (isMusicCreationDate(dateInTitle)) return dateInTitle;
  const dateInFilename = basename(project.path, extname(project.path));
  return isMusicCreationDate(dateInFilename) ? dateInFilename : undefined;
}

async function analyzeProject(file, path, bytes, sourceRecipe, sourceRoots) {
  const outline = buildOutline(parseContainer(bytes), { sourceName: path });
  const project = documentSummary(outline, path);
  project.bytes = bytes.byteLength;
  if (project.type === "project") {
    project.duration = await withSunVoxSlot({}, ({ module, slot, sampleRate }) => {
      loadProjectFromBuffer(module, bytes, { slot });
      return (module._sv_get_song_length_frames(slot) >>> 0) / sampleRate;
    });
  } else {
    project.catalog = await generatedAssetCatalogEntry({ file, path, project, sourceRecipe, sourceRoots });
  }
  return project;
}

const analysisDependencies = [
  "generate-site-data.mjs", "sunvox-codec.mjs", "sunvox-db/database.json", "sunvox-outline.mjs",
  "sunvox-node.mjs", "sunsynth-characterize.mjs",
  "../sunvox_lib/sunvox_lib/js/lib/sunvox.js", "../sunvox_lib/sunvox_lib/js/lib/sunvox.wasm",
].map(name => new URL(name, import.meta.url));

export async function collectSiteData(paths = DEFAULT_ROOTS, options = {}) {
  const [files, generatedSourceRecipes, { manifest, notes, tools }] = await Promise.all([
    findSunVoxFiles(paths),
    collectGeneratedSourceRecipes(options),
    readMusicMetadata(WORKSPACE_ROOT),
  ]);
  const musicDates = new Map(manifest.assets.map(({ path, createdOn }) => [path, createdOn]));
  const cached = await options.cache?.group("analysis", analysisDependencies);
  const projects = [];
  const catalogEntries = [];
  for (const file of files) {
    const path = relativeWorkspacePath(file);
    const bytes = await readFile(file);
    const sourceRecipe = generatedSourceRecipes.get(path);
    const analyze = () => analyzeProject(file, path, bytes, sourceRecipe, paths);
    const project = cached
      ? JSON.parse(await cached(path, [bytes, JSON.stringify([paths, sourceRecipe])],
        async () => Buffer.from(JSON.stringify(await analyze()))))
      : await analyze();
    // Notes, credits and dates may change without changing a single audio byte.
    if (project.type === "project") {
      if (tools.has(path)) project.generationTools = tools.get(path);
      if (notes.has(path)) project.note = renderMusicNote(notes.get(path));
      if (sourceRecipe) project.sourceRecipe = sourceRecipe;
      const createdOn = musicDates.get(path) ?? originalMusicDate(project);
      if (createdOn) project.createdOn = createdOn;
    }
    if (project.catalog) catalogEntries.push(project.catalog);
    projects.push(project);
  }
  return {
    schemaVersion: 2,
    sourceRoots: paths,
    assetCatalog: {
      schemaVersion: CATALOG_SCHEMA_VERSION,
      entries: catalogEntries,
    },
    projects,
  };
}

export async function writeSiteData(outputPath = DEFAULT_OUTPUT, paths = DEFAULT_ROOTS, options = {}) {
  const data = await collectSiteData(paths, options);
  const output = resolve(outputPath);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(data, null, 2)}\n`);
  return data;
}

async function main(argv) {
  const outputIndex = argv.indexOf("--output");
  const outputPath = outputIndex === -1 ? DEFAULT_OUTPUT : argv[outputIndex + 1];
  const roots = argv.filter((arg, index) => arg !== "--no-cache" && arg !== "--output" &&
    (outputIndex === -1 || index !== outputIndex + 1));
  const cache = argv.includes("--no-cache") || roots.length ? null : new BuildCache(resolveWorkspacePath("var/build-cache"));
  const data = await writeSiteData(outputPath, roots.length ? roots : DEFAULT_ROOTS, { cache });
  const bytes = (await readFile(resolve(outputPath))).byteLength;
  console.log(`Generated ${outputPath} with ${data.projects.length} SunVox entries (${bytes} bytes).`);
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
