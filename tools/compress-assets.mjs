import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { batches } from "./build-cache.mjs";

const gzipAsync = promisify(gzip);

export async function compressSunVoxAssets(directory, cache) {
  const cached = await cache?.group("gzip", [new URL(import.meta.url)], { zlib: process.versions.zlib });
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  const targets = entries.filter(entry => entry.isFile() && /\.(sunvox|sunsynth)$/u.test(entry.name));
  const results = await batches(targets, 4, async (entry) => {
    const path = join(entry.parentPath, entry.name);
    const raw = await readFile(path);
    const compress = async () => {
      const bytes = await gzipAsync(raw, { level: 9 });
      return bytes.length < raw.length ? bytes : Buffer.alloc(0);
    };
    const compressed = cached ? await cached(relative(directory, path), [raw], compress) : await compress();
    if (compressed.length) {
      await writeFile(path + ".gz", compressed);
      return { path, bytes: raw.length, gzipBytes: compressed.length };
    }
    await rm(path + ".gz", { force: true });
    return null;
  });
  return results.filter(Boolean);
}
