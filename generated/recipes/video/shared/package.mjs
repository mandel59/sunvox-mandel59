import { stripTypeScriptTypes } from "node:module";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export async function copySceneFile(recipe, file, output) {
  if (file === "scene-controls.mjs") {
    const source = await readFile(resolve("video/scene-controls.ts"), "utf8");
    return writeFile(join(output, file), stripTypeScriptTypes(source));
  }
  const from = file === "scene-runtime.mjs" || file === "scene-audio.mjs" ? resolve("video", file) :
    file === "mesh.mjs" || file === "player.js" ? join(import.meta.dirname, file) : join(recipe, file);
  return copyFile(from, join(output, file));
}
