import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { BuildCache } from "../tools/build-cache.mjs";

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), "player-build-cache-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test("cache keys include content, options, code and logical path, not just timestamps", async t => {
  const dir = await fixture(t);
  const dependency = join(dir, "renderer.js");
  await writeFile(dependency, "v1");
  const start = (level = 9) => new BuildCache(dir).group("test", [dependency], { level });
  let count = 0;
  const draw = () => Buffer.from([++count]);
  const compute = async (fn, id = "a", inputs = ["abc", "d"]) => (await fn(id, inputs, draw))[0];
  const cache = await start();
  assert.equal(await compute(cache), 1);
  assert.equal(await compute(await start()), 1);
  assert.equal(await compute(cache, "b"), 2);
  assert.equal(await compute(cache, "a", ["ab", "cd"]), 3);
  assert.equal(await compute(cache, "b"), 2);
  await writeFile(dependency, "v2");
  assert.equal(await compute(await start(), "b"), 4);
  assert.equal(await compute(await start(5), "b"), 5);
  assert.equal((await readdir(join(dir, "test"))).length, 2);
});

test("bad cache data is rebuilt, failed transforms never replace a valid record", async t => {
  const dir = await fixture(t);
  const cache = await new BuildCache(dir).group("test", []);
  const read = () => cache("card", ["one"], () => Buffer.from("result"));
  await read();
  await assert.rejects(cache("card", ["two"], async () => { throw Error("interrupt"); }), /interrupt/);
  assert.equal((await cache("card", ["one"], () => assert.fail())).toString(), "result");
  const [record] = await readdir(join(dir, "test"));
  const file = join(dir, "test", record);
  const damaged = await readFile(file);
  damaged[damaged.length - 1] ^= 1;
  await writeFile(file, damaged);
  assert.equal((await read()).toString(), "result");
  await writeFile(file, "truncated");
  assert.equal((await read()).toString(), "result");
});
