import assert from "node:assert/strict";

export async function checkVideoLoops(page, site, shot) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const repeat = page.locator(".bar [data-repeat]");
  const mode = () => repeat.getAttribute("data-repeat");
  const ready = () => page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.movie?.read().ready);
  const playingFromStart = () => page.waitForFunction(() => {
    const state = document.querySelector("iframe")?.contentWindow.movie?.read();
    return state?.playing && state.time > .12 && state.time < 3;
  });
  const seek = (seconds) => page.locator(".progress input").evaluate((el, time) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, String(time));
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, seconds);

  // Verify that the native loop on the 15 s title uses one uninterrupted
  // source, including when disabled after the first wrap.
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.playedSources = [];
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.playedSources.push(this);
      return start.apply(this, args);
    };
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(site + "/video/double-take/?t=14.55");
  await ready();
  const historySize = () => page.evaluate(() => history.length);
  const initialSize = await historySize();
  assert.equal(await mode(), "off");
  await page.getByRole("switch").click();
  await button("ミュート").click();
  await repeat.click();
  assert.equal(await mode(), "all");
  await repeat.click();
  assert.equal(await mode(), "one");
  await button("再生").click();
  await playingFromStart();
  const sources = () => page.evaluate(() => document.querySelector("iframe").contentWindow.playedSources.map((s) => s.loop));
  assert.deepEqual(await sources(), [true]);
  assert.equal(await historySize(), initialSize);
  await shot("loop-one");
  await repeat.click();
  assert.equal(await mode(), "off");
  assert.equal(await page.getByRole("switch").getAttribute("aria-checked"), "true");
  assert.deepEqual(await sources(), [false]);
  await seek(14.55);
  await button("もう一度再生").waitFor();
  assert.match(page.url(), /double-take/);
  console.log("One continuous Double Take source, loop off and previous autoplay restored");

  // Start from the last video with autoplay off, then wrap the list in
  // fullscreen. Automatic passes must not add history entries.
  await page.getByRole("switch").click();
  await repeat.click();
  await seek(14.5);
  const full = await page.evaluate(() => document.fullscreenEnabled);
  if (full) await button("全画面").click();
  await button("再生").click();
  await page.waitForURL(site + "/video/tidewire/");
  await ready();
  await playingFromStart();
  assert.equal(await mode(), "all");
  assert.equal(await historySize(), initialSize);
  if (full) {
    assert.ok(await page.evaluate(() => !!document.fullscreenElement));
    await page.keyboard.press("f");
    await page.waitForFunction(() => !document.fullscreenElement);
  }
  // Exiting fullscreen can leave the mouse outside the smaller player.
  await page.locator(".surface").hover();
  await button("一時停止").click();
  await button("ミュート解除").waitFor();
  await shot("loop-all");
  // A paused seek all the way to the end must not trigger autoplay.
  await seek(116);
  await button("もう一度再生").waitFor();
  await seek(115.4);
  await page.keyboard.press("r");
  assert.equal(await mode(), "one");
  await button("再生").click();
  await playingFromStart();
  assert.equal(page.url(), site + "/video/tidewire/");
  assert.ok(!await page.locator(".surface").evaluate((el) => el.classList.contains("idle")),
    "waiting for audio should not consume the transport's visible time");
  await button("一時停止").click();
  await button("ループを解除").click();
  assert.equal(await mode(), "off");
  assert.equal(await page.getByRole("switch").getAttribute("aria-checked"), "false");
  await repeat.click();
  await seek(115.6);
  await button("再生").click();
  await page.waitForURL(site + "/video/double-take/");
  await ready();
  await playingFromStart();
  assert.equal(await historySize(), initialSize);
  assert.equal(await mode(), "all");
  await button("一時停止").click();
  await page.setViewportSize({ width: 320, height: 800 });
  await repeat.click();
  assert.equal(await mode(), "one");
  assert.ok(await page.locator(".bar").evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await shot("loop-mobile");
  console.log("TIDEWIRE repeat, playlist wrap in fullscreen, history and mobile controls OK");
}
