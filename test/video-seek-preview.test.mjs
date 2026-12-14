import assert from "node:assert/strict";
import test from "node:test";
import { seekPreview } from "../video/seek-preview.js";

function simulation() {
  let now = 0, drawTime = 0, pending = null;
  const frames = [];
  const preview = seekPreview(time => {
    frames.push(time);
    now += drawTime;
  }, {
    performance: { now: () => now },
    requestAnimationFrame(callback) {
      assert.equal(pending, null, "only one frame may be queued");
      pending = callback;
      return 0;
    },
    cancelAnimationFrame() { pending = null; },
  });
  function tick(at, cost = 1) {
    now = at;
    drawTime = cost;
    const callback = pending;
    pending = null;
    callback?.(at);
  }
  return { preview, frames, tick };
}

test("fast scrubbing draws the newest position at every refresh, even at 120 Hz", () => {
  const { preview, frames, tick } = simulation();
  for (let i = 0; i < 10; i++) {
    preview.move(i + .1);
    preview.move(i);
    tick(i * 1000 / 120);
  }
  preview.move(9);
  tick(100);
  preview.finish(9);
  assert.deepEqual(frames, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test("expensive draws leave room for input and recover after a cheap frame", () => {
  const { preview, frames, tick } = simulation();
  preview.move(1);
  tick(0, 14);
  preview.move(2);
  tick(16);
  assert.deepEqual(frames, [1]);
  preview.move(3);
  tick(32);
  preview.move(4);
  tick(48);
  assert.deepEqual(frames, [1, 3, 4]);
});

test("release draws the exact target immediately and disposal cancels pending work", () => {
  const { preview, frames, tick } = simulation();
  preview.move(12);
  tick(0, 25);
  preview.move(20);
  preview.finish(20.01);
  assert.deepEqual(frames, [12, 20.01]);
  tick(80);
  assert.deepEqual(frames, [12, 20.01]);

  const other = simulation();
  other.preview.move(2);
  other.preview.cancel();
  other.tick(100);
  assert.deepEqual(other.frames, []);
});
