import assert from "node:assert/strict";
import { test } from "node:test";
import { SceneAudio } from "../video/scene-audio.mjs";

// Virtual clock and buffers. The numbers describe ranges only, no sound is rendered.
function fixture(duration = 116, span = 1280) {
  const nodes = [], pulls = [];
  const scene = { film: { duration, audio: { sampleRate: 1000 } } };
  const clock = new SceneAudio(scene, error => assert.ok(!error), .8, async () => {
    let start = 0;
    return {
      async next() {
        const frames = Math.min(span, duration * 1000 - start);
        const left = { length: frames + (frames === span ? 2 : 0) };
        const block = { start, frames, left, right: left };
        start += frames;
        pulls.push(start);
        return block;
      },
      dispose() {},
    };
  });
  clock.context = {
    state: "running", currentTime: 0, sampleRate: 48000, resume() {},
    createBuffer: (_, length) => ({ length, copyToChannel() {} }),
    createBufferSource() {
      const node = {
        connect() {}, disconnect() {},
        start(when, offset) { Object.assign(this, { when, offset, count: pulls.length }); },
        stop(end) { this.end = end; },
      };
      nodes.push(node);
      return node;
    }
  };
  return { clock, nodes, pulls };
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test("start after one slice, bound lookahead and exclude resampler padding", async () => {
  const { clock, nodes, pulls } = fixture();
  await clock.play();
  await settle();
  assert.equal(nodes[0].count, 1);
  assert.equal(clock.buffered, 6.4);
  assert.equal(pulls.length, 5);
  assert.equal(nodes[0].buffer.length, 1282);
  for (let i=1; i<nodes.length; i++) assert.equal(nodes[i-1].end, nodes[i].when);
  clock.context.currentTime = nodes[0].end;
  nodes[0].onended();
  await settle();
  assert.equal(clock.buffered, 7.68);
  clock.pause();
  assert.equal(clock.time, 1.28);
  assert.ok(nodes.slice(1).every(n => n.onended === null));
});

test("seek into an unfinished scene then return using the same cached prefix", async () => {
  const { clock, nodes, pulls } = fixture();
  await clock.play();
  await settle();
  clock.seek(75.3);
  await settle();
  const at = nodes.find(n => n.count > 5);
  assert.equal(at.count, 60);
  assert.equal(at.offset, 1.06);
  const count = pulls.length;
  clock.seek(.25);
  await settle();
  assert.equal(pulls.length, count);
  assert.equal(clock.time, .25);
  clock.pause();
  clock.seek(116);
  assert.equal(clock.wanted, false);
  assert.equal(clock.time, 116);
});

test("pause cancels a pending start and a late block cannot resume it", async () => {
  const { clock, nodes } = fixture();
  const { promise, resolve } = Promise.withResolvers();
  clock.open = async () => ({ next: () => promise, dispose() {} });
  const playing = clock.play();
  await settle();
  clock.pause();
  resolve({ start: 0, frames: 1280, left: { length: 1280 }, right: { length: 1280 } });
  await playing;
  await settle();
  assert.equal(nodes.length, 0);
  assert.equal(clock.time, 0);
});

test("a short film keeps its single native loop when the view changes", async () => {
  const { clock, nodes } = fixture(15, 16000);
  clock.setLoop(true);
  await clock.play();
  clock.use(clock.scene);
  assert.equal(nodes.length, 1);
  assert.equal(nodes[0].loop, true);
  clock.context.currentTime = 15.548;
  clock.setLoop(false);
  assert.equal(nodes[0].loop, false);
  assert.ok(Math.abs(clock.time - .5) < .0001);
});

test("seeking during a pull retargets the same reader and never starts the obsolete position", async () => {
  const { clock, nodes, pulls } = fixture();
  const open = clock.open;
  const gate = Promise.withResolvers();
  let readers = 0;
  clock.open = async () => {
    readers++;
    const source = await open();
    return { ...source, async next() { await gate.promise; return source.next(); } };
  };
  const started = clock.play();
  await settle();
  clock.seek(75.3);
  clock.seek(2.5);
  await settle();
  assert.equal(nodes.length, 0);
  gate.resolve();
  await started;
  await settle();
  assert.equal(readers, 1);
  assert.equal(nodes[0].count, 3);
  assert.equal(nodes[0].offset, 1.22);
  assert.equal(clock.time, 2.5);
  assert.equal(pulls.at(-1), 8960);
});

test("changing titles aborts an in-flight reader while a view switch preserves it", async () => {
  const { clock, nodes } = fixture();
  const original = clock.scene, open = clock.open;
  const gate = Promise.withResolvers();
  let signal;
  clock.open = async (scene, abort) => {
    if (scene !== original) return open();
    signal = abort;
    return { next: () => gate.promise, dispose() {} };
  };
  const started = clock.play();
  await settle();
  clock.use(original);
  assert.equal(signal.aborted, false);
  clock.use({ film: { duration: 15, audio: { sampleRate: 1000 } } });
  assert.equal(signal.aborted, true);
  await started;
  await settle();
  const count = nodes.length;
  assert.ok(count > 0);
  gate.resolve({ start: 0, frames: 1280, left: { length: 1280 }, right: { length: 1280 } });
  await settle();
  assert.equal(nodes.length, count);
  assert.equal(clock.time, 0);
  assert.equal(clock.buffered, 6.4);
});

test("a long film reaches the exact end and repeats from the retained prefix", async () => {
  const { clock, nodes, pulls } = fixture();
  clock.seek(115.8);
  clock.setLoop(true);
  await clock.play();
  await settle();
  assert.equal(nodes.length, 1);
  const last = nodes[0], count = pulls.length;
  assert.equal(clock.buffered, 116);
  clock.context.currentTime = last.end;
  last.onended();
  await settle();
  assert.equal(clock.time, 0);
  assert.ok(clock.source && clock.wanted);
  assert.equal(nodes[1].offset, 0);
  assert.equal(pulls.length, count);
  clock.setLoop(false);
  clock.seek(115.8);
  await settle();
  nodes.at(-1).onended();
  assert.equal(clock.time, 116);
  assert.equal(clock.wanted, false);
  assert.equal(clock.source, false);
});
