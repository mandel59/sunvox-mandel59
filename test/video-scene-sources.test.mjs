import assert from "node:assert/strict";
import { test } from "node:test";
import { SceneSources } from "../video/scene-sources.mjs";

function film(id, duration = 1) {
  return {
    url: new URL("https://example.test/" + id + "/film.json"),
    film: { id, duration, audio: { sampleRate: 4, features: { rate: 1, names: ["level"] } } },
  };
}

function fixture(limit) {
  const calls = [];
  const sources = new SceneSources(async (scene, signal) => {
    const call = { signal, count: 0, disposed: 0 };
    calls.push(call);
    return {
      async next() {
        const i = call.count++;
        return { start: i * 4, frames: 4, left: new Float32Array(4), right: new Float32Array(4),
          features: { start: i, values: new Float32Array([i]) } };
      },
      dispose() { call.disposed++; },
    };
  }, limit);
  const open = scene => sources.open(scene, new AbortController().signal);
  return { open, sources, calls };
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test("preparing fetches only the first block, and reopening a different frame reuses complete PCM", async () => {
  const { sources, open, calls } = fixture();
  const work = film("a", 2);
  sources.prepare(work);
  await settle();
  assert.equal(calls[0].count, 1);
  const first = open(work);
  const a = await first.next(), b = await first.next();
  first.dispose();
  assert.equal(calls[0].disposed, 1);
  const replay = open(film("a", 2));
  assert.equal(await replay.next(), a);
  assert.equal(await replay.next(), b);
  assert.equal(calls.length, 1);
  replay.dispose();
  const changed = open(film("a", 3));
  assert.notEqual(await changed.next(), a);
  assert.equal(calls.length, 2);
  changed.dispose();
  sources.clear();
});

test("an idle prefix survives a short work and resumes at the correct feature offset", async () => {
  const { sources, open, calls } = fixture();
  const long = open(film("long", 4));
  const initial = await long.next();
  long.dispose();
  const short = open(film("short"));
  const full = await short.next();
  short.dispose();
  const replay = open(film("long", 4));
  assert.equal(await replay.next(), initial);
  const second = await replay.next();
  assert.equal(second.start, 4);
  assert.equal(second.features.values[0], 1);
  replay.dispose();
  const again = open(film("short"));
  assert.equal(await again.next(), full);
  again.dispose();
  assert.equal(calls.length, 2);
  sources.clear();
  assert.ok(calls[0].signal.aborted);
});

test("eviction, cancelled setup and failed sources cannot leak a stale reader", async () => {
  const { sources, calls, open } = fixture(35);
  const large = open(film("large", 2));
  await large.next();
  large.dispose();
  assert.ok(calls[0].signal.aborted);
  sources.prepare(film("pending"));
  sources.prepare(film("other"));
  assert.ok(calls[1].signal.aborted);
  sources.clear();
  assert.ok(calls[2].signal.aborted);
  const failed = new SceneSources(async () => { throw Error("offline"); });
  const work = film("offline");
  failed.prepare(work);
  await settle();
  const source = failed.open(work, new AbortController().signal);
  await assert.rejects(source.next(), /offline/);
  source.dispose();
  assert.equal(failed.clip, undefined);
});
