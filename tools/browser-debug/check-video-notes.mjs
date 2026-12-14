import assert from "node:assert/strict";

export async function checkVideoNotes(page, site) {
  const info = page.locator("#notes");
  const cue = (time) => info.locator(`a[data-seconds="${time}"]`);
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
  console.log("Video notes, subsecond seeking, focus, and per-video disclosure OK");
}
