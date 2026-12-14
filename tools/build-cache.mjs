import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Length prefixes keep adjacent inputs unambiguous, including binary data.
function digest(...parts) {
  const hash = createHash("sha256");
  for (const part of parts) hash.update(Buffer.byteLength(part) + ":").update(part);
  return hash.digest();
}

// One replaceable record per logical output, outside the deployment tree.
// A partial write or a stale checksum is a miss, never a publishable result.
export class BuildCache {
  constructor(directory) {
    this.directory = directory;
    this.stats = {};
  }

  async group(name, dependencies, settings = {}) {
    const dir = join(this.directory, name);
    const sources = await Promise.all(dependencies.map(file => readFile(file)));
    const salt = digest(process.version, process.platform, process.arch, JSON.stringify(settings), ...sources);
    const stats = this.stats[name] = { hits: 0, misses: 0 };
    await mkdir(dir, { recursive: true });
    return async (id, inputs, produce) => {
      const key = digest(salt, id, ...inputs);
      const file = join(dir, digest(id).toString("hex"));
      let record;
      try {
        record = await readFile(file);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      if (record && record.subarray(0, 32).equals(key)) {
        const result = record.subarray(64);
        if (digest(result).equals(record.subarray(32, 64))) {
          stats.hits++;
          return result;
        }
      }
      stats.misses++;
      const result = await produce();
      const temp = file + "." + randomUUID();
      try {
        await writeFile(temp, Buffer.concat([key, digest(result), result]));
        await rename(temp, file);
      } catch (error) {
        await rm(temp, { force: true });
        throw error;
      }
      return result;
    };
  }
}

export async function batches(items, size, action) {
  const results = [];
  for (let i = 0; i < items.length; i += size) {
    results.push(...await Promise.all(items.slice(i, i + size).map(action)));
  }
  return results;
}
