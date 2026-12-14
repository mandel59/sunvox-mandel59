#!/usr/bin/env node
import { createHash } from "node:crypto";
import { cp, copyFile, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadEditRecipe, runEditRecipe } from "./sunvox-edit-recipe.mjs";
import { loadMusicRecipe, runMusicRecipe } from "./sunvox-music-recipe.mjs";

export const GENERATED_MANIFEST_DIRECTORY = "generated/manifests";
const ASSET_DIRECTORIES = ["instruments", "music"];

export function assetDigest(bytes) {
  return { sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length };
}

export function isMusicCreationDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateManifest(manifest) {
  if (manifest?.schemaVersion !== 1 || !Array.isArray(manifest.assets) || !manifest.assets.length) {
    throw new Error("Expected a non-empty generated manifest with schemaVersion 1");
  }
  const paths = new Set();
  const outputs = new Set();
  for (const asset of manifest.assets) {
    if (typeof asset?.path !== "string") throw new Error(`Invalid generated asset: ${JSON.stringify(asset)}`);
    const music = /^generated\/music\/[^/]+\.sunvox$/u.test(asset.path);
    const synth = /^generated\/instruments\/[^/]+\.sunsynth$/u.test(asset.path);
    const recipePattern = music
      ? /^generated\/recipes\/music\/[\w-]+\.mjs$/u
      : /^generated\/recipes\/sunvox-edit\/[\w-]+\.mjs$/u;
    if ((!music && !synth) || asset.path.includes("\\") || typeof asset.recipe !== "string" || !recipePattern.test(asset.recipe) ||
        typeof asset.outputId !== "string" || !asset.outputId ||
        !/^[a-f0-9]{64}$/u.test(asset.sha256) || !Number.isSafeInteger(asset.bytes) || asset.bytes <= 0) {
      throw new Error(`Invalid generated asset: ${JSON.stringify(asset)}`);
    }
    if (asset.createdOn !== undefined && !isMusicCreationDate(asset.createdOn)) {
      throw new Error(`Invalid createdOn for ${asset.path}: expected a valid date in YYYY-MM-DD format`);
    }
    const output = `${asset.recipe}:${asset.outputId}`;
    if (paths.has(asset.path) || outputs.has(output)) throw new Error(`Duplicate generated asset: ${asset.path}`);
    paths.add(asset.path);
    outputs.add(output);
  }
  return manifest;
}

function manifestEntryPath(assetPath) {
  const output = assetPath.slice("generated/".length).replace(/\.(sunvox|sunsynth)$/u, ".json");
  return `${GENERATED_MANIFEST_DIRECTORY}/${output}`;
}

async function readManifestEntries(root, directory) {
  const entryDirectory = `${GENERATED_MANIFEST_DIRECTORY}/${directory}`;
  let filenames;
  try { filenames = await readdir(resolve(root, entryDirectory)); }
  catch (error) { if (error.code === "ENOENT") return []; throw error; }
  const entries = [];
  for (const filename of filenames.filter((name) => name.endsWith(".json")).sort()) {
    const entryPath = `${entryDirectory}/${filename}`;
    const contents = await readFile(resolve(root, entryPath), "utf8");
    let asset;
    try { asset = JSON.parse(contents); }
    catch (error) { throw new Error(`Invalid JSON in ${entryPath}: ${error.message}`, { cause: error }); }
    if (typeof asset?.path !== "string" || manifestEntryPath(asset.path) !== entryPath) {
      throw new Error(`Manifest entry ${entryPath} does not match its output path: ${asset?.path}`);
    }
    entries.push(asset);
  }
  return entries;
}

export async function readGeneratedManifest(root = process.cwd()) {
  const entries = await Promise.all(ASSET_DIRECTORIES.map((directory) => readManifestEntries(root, directory)));
  return validateManifest({ schemaVersion: 1, assets: entries.flat() });
}

async function writeManifestUpdates(root, assets) {
  if (!assets.length) return;
  const staging = await mkdtemp(resolve(root, GENERATED_MANIFEST_DIRECTORY, ".update-"));
  try {
    const updates = [];
    for (const [index, asset] of assets.entries()) {
      const draft = join(staging, `${index}.json`);
      await writeFile(draft, `${JSON.stringify(asset, null, 2)}\n`);
      updates.push({ draft, destination: resolve(root, manifestEntryPath(asset.path)) });
    }
    for (const { draft, destination } of updates) await rename(draft, destination);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

function assertDigest(asset, bytes) {
  const actual = assetDigest(bytes);
  if (actual.sha256 !== asset.sha256 || actual.bytes !== asset.bytes) {
    throw new Error(`Generated asset hash/size mismatch: ${asset.path}; expected ${asset.sha256} (${asset.bytes}), got ${actual.sha256} (${actual.bytes}). Review the change before --update-manifest.`);
  }
}

async function restorePlan(root, manifest) {
  const outputs = [];
  const instruments = new Map();
  for (const asset of manifest.assets) {
    let bytes;
    try { bytes = await readFile(resolve(root, asset.path)); }
    catch (error) {
      if (error.code !== "ENOENT") throw error;
      outputs.push(asset);
      continue;
    }
    assertDigest(asset, bytes);
    if (asset.path.endsWith(".sunsynth")) instruments.set(asset.path, bytes);
  }
  return { outputs, instruments };
}

async function removeStaleOutputs(root, manifest) {
  const keep = new Set(manifest.assets.map(asset => asset.path));
  for (const name of ASSET_DIRECTORIES) {
    const directory = `generated/${name}`;
    let files;
    try { files = await readdir(resolve(root, directory)); }
    catch (error) { if (error.code === "ENOENT") continue; throw error; }
    for (const file of files) {
      if (/\.(sunvox|sunsynth)$/u.test(file) && !keep.has(`${directory}/${file}`)) {
        await rm(resolve(root, directory, file));
      }
    }
  }
}

async function buildRecipeGroup(root, staging, recipePath, assets) {
  const music = assets[0].path.endsWith(".sunvox");
  const absoluteRecipe = resolve(root, recipePath);
  const recipe = await (music ? loadMusicRecipe : loadEditRecipe)(absoluteRecipe);
  for (const asset of assets) {
    const output = recipe.outputs[asset.outputId];
    if (!output) throw new Error(`Unknown output ${asset.outputId} in ${recipePath}`);
    const path = typeof output.file === "string" ? output.file : "";
    const relativePath = relative(staging, resolve(staging, path));
    if (!path || isAbsolute(path) || relativePath === ".." || relativePath.startsWith("../") || relativePath.startsWith("..\\")) {
      throw new Error(`Recipe output escapes staging: ${recipePath}`);
    }
  }
  const options = { outDir: staging, assetRoot: staging, outputIds: assets.map((asset) => asset.outputId) };
  await (music ? runMusicRecipe : runEditRecipe)(absoluteRecipe, options);
  for (const asset of assets) {
    const output = resolve(staging, recipe.outputs[asset.outputId].file);
    const destination = resolve(staging, asset.path);
    if (output !== destination) {
      await mkdir(dirname(destination), { recursive: true });
      await copyFile(output, destination);
    }
  }
}

export async function buildGeneratedAssets({ root = process.cwd(), outDir = root, ifMissing = false, updateManifest = false } = {}) {
  root = resolve(root);
  outDir = resolve(outDir);
  const manifest = await readGeneratedManifest(root);
  if (ifMissing && updateManifest) throw new Error("--if-missing and --update-manifest cannot be combined");
  const { outputs, instruments } = ifMissing
    ? await restorePlan(outDir, manifest)
    : { outputs: manifest.assets };
  if (!outputs.length) {
    await removeStaleOutputs(outDir, manifest);
    return manifest;
  }
  const staging = await mkdtemp(join(tmpdir(), "sunvox-generated-"));
  try {
    // Human-authored instrument inputs also belong to the isolated build root.
    try { await cp(resolve(root, "instruments"), resolve(staging, "instruments"), { recursive: true }); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
    // Restore verified dependencies into staging without running their recipes again.
    if (instruments?.size) {
      await mkdir(resolve(staging, "generated/instruments"), { recursive: true });
      await Promise.all([...instruments].map(([path, bytes]) => writeFile(resolve(staging, path), bytes)));
    }
    // Instruments precede music. Music reads dependencies only from staging.
    const groups = new Map();
    const ordered = [...outputs].sort((a, b) => Number(a.path.endsWith(".sunvox")) - Number(b.path.endsWith(".sunvox")));
    for (const asset of ordered) {
      if (!groups.has(asset.recipe)) groups.set(asset.recipe, []);
      groups.get(asset.recipe).push(asset);
    }
    for (const [recipe, assets] of groups) await buildRecipeGroup(root, staging, recipe, assets);
    const manifestUpdates = [];
    for (const asset of outputs) {
      const bytes = await readFile(resolve(staging, asset.path));
      if (!updateManifest) {
        assertDigest(asset, bytes);
        continue;
      }
      const digest = assetDigest(bytes);
      if (digest.sha256 !== asset.sha256 || digest.bytes !== asset.bytes) {
        Object.assign(asset, digest);
        manifestUpdates.push(asset);
      }
    }
    // Publish only after every build and hash check passes.
    await removeStaleOutputs(outDir, manifest);
    for (const name of ASSET_DIRECTORIES) await mkdir(resolve(outDir, "generated", name), { recursive: true });
    for (const asset of outputs) await copyFile(resolve(staging, asset.path), resolve(outDir, asset.path));
    await writeManifestUpdates(root, manifestUpdates);
    return manifest;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  const flags = process.argv.slice(2);
  if (flags.some((flag) => !["--if-missing", "--update-manifest"].includes(flag))) {
    console.error("Usage: node tools/build-generated-assets.mjs [--if-missing | --update-manifest]");
    process.exitCode = 1;
  } else {
    try {
      const manifest = await buildGeneratedAssets({ ifMissing: flags.includes("--if-missing"), updateManifest: flags.includes("--update-manifest") });
      console.log(`Verified ${manifest.assets.length} generated assets against ${GENERATED_MANIFEST_DIRECTORY}/`);
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
