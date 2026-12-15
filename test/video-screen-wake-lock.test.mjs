import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { keepScreenAwake } from "../video/screen-wake-lock.js";

function tab(initial = "visible") {
  const page = new EventTarget();
  page.visibilityState = initial;
  page.show = state => {
    page.visibilityState = state;
    page.dispatchEvent(new Event("visibilitychange"));
  };
  return page;
}

test("background playback only keeps the screen on when the tab is visible", async () => {
  const page = tab("hidden");
  const events = [];
  const stop = keepScreenAwake(page, {
    async request(type) {
      events.push(type);
      return { async release() { events.push("release"); } };
    },
  });
  assert.deepEqual(events, []);
  page.show("visible");
  page.show("visible");
  assert.deepEqual(events, ["screen"]);
  page.show("hidden");
  await setImmediate();
  assert.deepEqual(events, ["screen", "release"]);
  page.show("visible");
  stop();
  await setImmediate();
  page.show("hidden");
  page.show("visible");
  assert.deepEqual(events, ["screen", "release", "screen", "release"]);
});

test("late grants after hiding or pausing cannot outlive their own playback", async () => {
  const page = tab();
  const first = Promise.withResolvers(), second = Promise.withResolvers();
  const pending = [first, second];
  const released = [];
  const stop = keepScreenAwake(page, { request: () => pending.shift().promise });
  page.show("hidden");
  page.show("visible");
  first.resolve({ async release() { released.push(1); } });
  await setImmediate();
  assert.deepEqual(released, [1]);
  stop();
  second.resolve({ async release() { released.push(2); } });
  await setImmediate();
  assert.deepEqual(released, [1, 2]);
});

test("an unsupported or denied lock never blocks playback or triggers a retry loop", async () => {
  const page = tab();
  assert.equal(keepScreenAwake(page, null), undefined);
  let attempts = 0;
  const stop = keepScreenAwake(page, {
    async request() {
      attempts++;
      throw new DOMException("Power saving", "NotAllowedError");
    },
  });
  await setImmediate();
  assert.equal(attempts, 1);
  page.show("hidden");
  page.show("visible");
  assert.equal(attempts, 2);
  stop();
});
