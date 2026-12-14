import assert from "node:assert/strict";

export async function checkMobileInstrument(browser, url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.setDefaultTimeout(8500);
  page.on("pageerror", (error) => errors.push(error.message));

  try {
    await page.addInitScript(() => {
      window.bufferTargets = [];
      window.noteEvents = [];
      const connect = AudioWorkletNode.prototype.connect;
      AudioWorkletNode.prototype.connect = function(...args) {
        window.instrumentContext = this.context;
        return connect.apply(this, args);
      };
      const post = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function(message, ...args) {
        if (message.payload?.type === "engineStartAudio") window.bufferTargets.push(message.payload.bufferFrames);
        for (const { method, args } of message.payload?.commands ?? []) {
          if (method === "sv_send_event") window.noteEvents.push(args[2]);
        }
        return post.call(this, message, ...args);
      };
    });
    await page.goto(new URL("#file=instruments%2Fmandel59%20SuperSaw.sunsynth", url).href);
    const download = page.getByRole("link", { name: "ダウンロード 26.7 KB" });
    await download.locator("small").waitFor();
    assert.equal(new URL(page.url()).pathname, "/play/instruments/mandel59-supersaw/");
    assert.equal(new URL(page.url()).hash, "");
    assert.equal(await download.getAttribute("href"), "/instruments/mandel59 SuperSaw.sunsynth");
    const stable = page.getByRole("checkbox", { name: "安定優先" });
    const shared = await page.evaluate(() => crossOriginIsolated && typeof SharedArrayBuffer === "function");
    if (shared) {
      await stable.waitFor();
      assert.equal(await stable.isChecked(), false);
      assert.equal(await page.evaluate(() => window.bufferTargets.at(-1)), 1024);
      await stable.tap();
      await page.reload();
      await stable.waitFor();
      assert.equal(await stable.isChecked(), true);
      assert.equal(await page.evaluate(() => window.bufferTargets.at(-1)), 2048);
    }
    const keyboard = page.locator(".virtual-keyboard");
    const status = page.locator(".instrument-status output");
    const active = page.locator(".piano-key.is-active");
    const detune = page.getByRole("slider", { name: "Detune 1 controller" });
    const value = page.getByLabel("Detune 1 の値");
    const original = await value.inputValue();
    await page.waitForFunction(() => document.querySelectorAll(".piano-key").length === 13);
    await page.evaluate(() => {
      const play = window.playSynthNote;
      window.testNotes = [];
      window.playSynthNote = (...args) => {
        window.testNotes.push(args.slice(1));
        return play(...args);
      };
    });

    // Keep two fingers down on the keys and use a third to adjust the sound.
    const client = await page.context().newCDPSession(page);
    const touch = (type, ...touchPoints) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
    async function keyPoint(id, note) {
      const box = await page.locator('[data-note="' + note + '"]').boundingBox();
      return { id, x: box.x + box.width / 2, y: box.y + box.height * .85 };
    }
    const c = await keyPoint(1, 48);
    const e = await keyPoint(2, 52);
    // On Android, the first press can leave audio suspended until pointerup.
    await page.waitForFunction(() => window.getPlayerState().ready);
    await page.evaluate(async () => {
      const ctx = window.instrumentContext;
      await ctx.suspend();
      const allowed = Promise.withResolvers();
      document.addEventListener("pointerup", () => {
        ctx.resume = () => AudioContext.prototype.resume.call(ctx).then(allowed.resolve);
      }, { capture: true, once: true });
      ctx.resume = () => allowed.promise;
      window.noteEvents = [];
    });
    await touch("touchStart", e);
    await active.waitFor();
    await touch("touchCancel");
    await active.waitFor({ state: "hidden" });
    await touch("touchStart", c);
    await active.waitFor();
    await touch("touchEnd");
    await page.waitForFunction(() => window.noteEvents.includes(128));
    assert.deepEqual(await page.evaluate(() => window.noteEvents), [49, 128]);
    await page.evaluate(() => {
      delete window.instrumentContext.resume;
      window.testNotes = [];
    });
    if (shared) {
      assert.equal(await page.evaluate(() => window.bufferTargets.at(-1)), 2048);
      await stable.tap();
      assert.equal(await stable.isChecked(), false);
    }

    const rail = await detune.locator(".fader-rail").boundingBox();
    const finger = { id: 3, x: rail.x + rail.width * .25, y: rail.y + rail.height / 2 };
    await touch("touchStart", c);
    await touch("touchStart", c, e);
    await touch("touchStart", c, e, finger);
    await touch("touchMove", c, e, { ...finger, x: rail.x + rail.width * .8, y: finger.y + 10 });
    await page.waitForFunction(() => document.querySelector('[aria-label="Detune 1 controller"]').ariaValueNow > 24576);
    assert.equal(await active.count(), 2);
    await touch("touchEnd");
    await page.locator(".piano-key.is-active").waitFor({ state: "hidden" });

    // Engage Hold with another finger while C is still down. Browsers may suppress click.
    const hold = page.locator(".hold");
    const pedal = await hold.boundingBox();
    await touch("touchStart", c);
    await touch("touchStart", c, { id: 2, x: pedal.x + pedal.width / 2, y: pedal.y + pedal.height / 2 });
    await touch("touchEnd");
    assert.equal(await hold.getAttribute("aria-pressed"), "true");
    await page.waitForFunction(() => document.querySelector(".instrument-status output").textContent === "C4");
    if (shared) assert.equal(await page.evaluate(() => window.bufferTargets.at(-1)), 1024);
    await value.fill("12345");
    await value.press("Enter");
    assert.equal(await detune.getAttribute("aria-valuenow"), "12345");
    assert.equal(await active.count(), 1);
    await page.getByLabel("Detune 1 を初期値に戻す").tap();
    assert.equal(await value.inputValue(), original);

    const next = page.getByLabel("次の設定");
    const velocity = page.getByLabel("Velocity の値");
    const keysBefore = await keyboard.boundingBox();
    for (let i = 0; i < 10 && !await velocity.isVisible(); i++) await next.tap();
    assert.deepEqual(await keyboard.boundingBox(), keysBefore);
    await velocity.fill("77");
    await velocity.press("Enter");
    await page.touchscreen.tap(e.x, e.y);
    assert.deepEqual(await page.evaluate(() => window.testNotes.at(-1)), [52, 77]);
    assert.equal(await active.count(), 2);
    await page.touchscreen.tap(c.x, c.y);
    assert.equal(await active.count(), 1);
    await page.locator('[data-panel="info"]').tap();
    await page.locator("#properties-heading").waitFor();
    assert.equal(await active.count(), 0);
    await page.locator('[data-panel="instrument"]').tap();
    assert.equal(await velocity.inputValue(), "77");
    await hold.tap();
    assert.equal(await hold.getAttribute("aria-pressed"), "true");
    await hold.press("Space");
    assert.equal(await hold.getAttribute("aria-pressed"), "false");
    await page.locator(".reset-all").tap();
    assert.equal(await velocity.inputValue(), "128");

    const expand = page.locator(".expand-instrument");
    const title = page.locator(".patch-title");
    await expand.tap();
    for (const [width, height] of [[390, 844], [568, 320], [844, 390], [1366, 900]]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(
        (count) => document.querySelectorAll(".piano-key").length === count,
        width <= 568 ? 13 : 25,
      );
      const origin = await title.boundingBox();
      assert.ok(Math.abs(origin.x + origin.width / 2 - width / 2) < 1);
      const icon = await page.locator(".instrument-status svg").boundingBox();
      const checkbox = shared ? await stable.boundingBox() : null;
      assert.ok(icon && icon.width > 0 && (!shared || icon.x + icon.width <= checkbox.x));
      await page.keyboard.down("s");
      await page.waitForFunction(() => document.querySelector(".instrument-status output").textContent === "C#4");
      assert.deepEqual(await title.boundingBox(), origin);
      if (shared) assert.deepEqual(await stable.boundingBox(), checkbox);
      await page.keyboard.down("d");
      await page.keyboard.down("g");
      await page.waitForFunction(() =>
        document.querySelector(".instrument-status output").textContent === "C#4 D#4 F#4"
      );
      assert.deepEqual(await title.boundingBox(), origin);
      if (shared) assert.deepEqual(await stable.boundingBox(), checkbox);
      for (const key of ["s", "d", "g"]) await page.keyboard.up(key);
      assert.equal(await status.textContent(), "演奏待機");
      if (shared) assert.deepEqual(await stable.boundingBox(), checkbox);
    }
    await page.keyboard.press("Escape");
    assert.equal(await title.count(), 0);

    for (const [width, height] of [[320, 568], [390, 844], [568, 320], [844, 390], [1024, 768]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const overflow = await page.evaluate(() =>
        Array.from(document.querySelectorAll("html,.details,.instrument,.key-strip,.instrument-controls"))
          .filter((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1).map((el) =>
            el.className
          )
      );
      assert.deepEqual(overflow, [], "instrument at " + width);
      assert.ok(await download.locator("small").isVisible(), "download size at " + width);
    }
    assert.deepEqual(errors, []);
    return { multiTouch: true, fixedTitle: true, errors };
  } finally {
    await page.close();
  }
}
