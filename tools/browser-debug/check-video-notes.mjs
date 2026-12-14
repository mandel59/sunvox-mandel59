import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export async function checkVideoNotes(page, site) {
  const info = page.locator("#notes");
  const fontLicense = await readFile("generated/recipes/video/lettering/OFL.txt", "utf8");
  async function checkFontCredits() {
    const links = info.locator("#materials .credit-license a");
    assert.equal(await links.count(), 2);
    for (const link of await links.all()) {
      assert.equal(await link.innerText(), "SIL Open Font License 1.1");
      const response = await page.request.get(await link.evaluate(a => a.href));
      assert.equal(response.status(), 200);
      assert.equal(await response.text(), fontLicense);
    }
  }
  const cue = (time) => info.locator(`.note-body a[data-seconds="${time}"]`);
  const playbackAt = (time) => page.waitForFunction((t) => {
    const movie = document.querySelector("iframe")?.contentWindow.movie?.read();
    return movie?.ready && !movie.playing && Math.abs(movie.time - t) < .001;
  }, time);
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(site + "/video/double-take/#notes");
  await playbackAt(0);
  await info.locator(".note-body").waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const frame = await page.locator(".surface iframe").elementHandle();
  await info.locator('.credit-links a[href="#agents"]').click();
  await page.waitForURL(site + "/video/double-take/#agents");
  assert.match(await info.locator("#agents").innerText(), /Codex[\s\S]*GPT-6\.3 Astra xhigh/);
  assert.match(await info.locator("#materials").innerText(), /Bowlby One/);
  await checkFontCredits();
  assert.equal(await info.locator("#materials .credit-link").first().getAttribute("href"), "/play/double-take-15s/");
  assert.ok(await frame.evaluate(el => el.isConnected));
  for (const time of [1.5, 1.59]) {
    await cue(time).click();
    await playbackAt(time);
    assert.ok(await frame.evaluate((el) => el.isConnected));
    assert.ok(await page.locator(".surface").evaluate((el) => el.getBoundingClientRect().top >= -1));
    await info.getByRole("button", { name: "読んでいた箇所に戻る" }).click();
    assert.ok(await cue(time).evaluate((el) => el === document.activeElement));
  }
  await page.getByRole("button", { name: "ミュート", exact: true }).click();
  await page.getByRole("button", { name: "再生", exact: true }).click();
  await page.waitForFunction(() => document.querySelector("iframe").contentWindow.movie.read().time > 1.75);
  const target = await cue(5.41).elementHandle();
  await cue(5.41).click();
  await page.waitForFunction(() => {
    const movie = document.querySelector("iframe").contentWindow.movie.read();
    return movie.playing && movie.time >= 5.5 && movie.time < 8;
  });
  assert.ok(await target.evaluate(el => el.isConnected), "Playback replaced the article");
  await page.locator(".surface").hover();
  await page.getByRole("button", { name: "一時停止", exact: true }).click();
  await cue(1.59).click();
  await playbackAt(1.59);
  await info.locator("summary").press("Space");
  assert.equal(await info.evaluate((el) => el.open), false);
  await playbackAt(1.59);
  await page.locator(".playlist a").first().click();
  await playbackAt(0);
  assert.equal(await info.evaluate((el) => el.open), false);
  await info.locator("summary").click();
  await cue(8.8).click();
  await playbackAt(8.8);
  assert.equal(await cue(103.5).getAttribute("href"), "/video/tidewire/?t=103.5");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // Following a section link in the current film must keep its playback position.
  await info.locator('.credit-links a[href="#materials"]').click();
  await page.waitForURL(site + "/video/tidewire/#materials");
  await playbackAt(8.8);
  // Loading that URL as a fresh document opens the same section at the start.
  await page.reload();
  await playbackAt(0);
  await info.locator("#materials").waitFor();
  assert.match(await info.locator("#materials").innerText(), /しっぽりアンチックB1/);
  await checkFontCredits();
  assert.match(await info.locator("#tools").innerText(), /FontTools 4\.60\.1/);
  assert.match(await info.locator("#agents").innerText(), /GPT-6\.3 Astra xhigh/);
  assert.doesNotMatch(await info.locator("#materials").innerText(), /Bowlby One|generated\//);
  const material = info.locator('#materials a[data-seconds="8.8"]');
  await material.click();
  await playbackAt(8.8);
  await info.getByRole("button", { name: "読んでいた箇所に戻る" }).click();
  assert.ok(await material.evaluate(el => el === document.activeElement));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("Video notes, credits, subsecond seeking, focus, and per-video disclosure OK");
}
