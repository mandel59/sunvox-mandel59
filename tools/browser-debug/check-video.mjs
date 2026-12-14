import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const site = process.argv[2] || "http://127.0.0.1:4173";
const output = "var/video-preview/checks";
await mkdir(output, { recursive: true });
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser = await chromium.launch({
  executablePath: process.env.TEST_BROWSER || (existsSync(edge) ? edge : undefined),
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(13000);
  page.on("pageerror", (e) => { console.error(e.message); errors.push(e.message); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
  const shot = (name) => page.screenshot({ path: output + "/" + name + ".jpg", quality: 92, fullPage: true });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const video = page.locator(".surface video");
  const frame = page.locator(".surface iframe");
  const seek = page.getByRole("slider", { name: "再生位置" });
  const ready = () => page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.movie?.read().ready);
  const waitAt = (seconds) => page.waitForFunction((start) =>
    Number(document.querySelector(".progress input").value) >= start, seconds);
  const accent = () => page.locator(".brand span").evaluate((el) => getComputedStyle(el).color);
  const playback = () => page.locator(".surface").evaluate((el) => {
    const native = el.querySelector("video");
    if (native) return { playing: !native.paused, muted: native.muted, time: native.currentTime };
    return el.querySelector("iframe").contentWindow.movie.read();
  });
  assert.equal((await page.request.get(site + "/video/no-such-video/")).status(), 404);
  for (const slug of ["", "tidewire/", "double-take/"]) {
    const pageFile = await page.request.get(site + "/video/" + slug);
    assert.equal(pageFile.status(), 200);
    assert.match(await pageFile.text(), /video-root/);
  }
  await page.goto(site + "/video/tidewire/");
  await ready();
  await shot("tidewire");
  const pink = await accent();
  assert.equal(await page.locator(".chapters button").count(), 8);
  await button("ミュート").click();
  await button("再生").click();
  await waitAt(.35);
  assert.ok((await playback()).playing);
  await button("一時停止").click();
  await page.getByRole("button", { name: /朝の海/ }).click();
  await waitAt(72);
  assert.equal((await playback()).time, 72);
  await page.getByLabel("画質", { exact: true }).selectOption("1080");
  assert.equal(await page.frameLocator("iframe").locator("#art").evaluate((el) => el.width), 1920);
  const bar = await seek.boundingBox();
  await page.mouse.click(bar.x + bar.width * .25, bar.y + bar.height / 2);
  const afterSeek = await playback();
  assert.ok(afterSeek.time > 27 && afterSeek.time < 31, "seek failed: " + afterSeek.time);
  await button("シアターモード").click();
  await button("標準表示").click();
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await button("全画面").click();
    await button("全画面を終了").click();
  }
  console.log("SunVox playback, pause, chapter, seek, 1080p and theater OK");
  await button("再生").click();
  await waitAt(afterSeek.time + .25);
  await page.locator(".playlist a").last().click();
  await page.waitForURL(site + "/video/double-take/");
  await video.waitFor();
  assert.equal(await frame.count(), 0);
  await page.waitForFunction((color) => getComputedStyle(document.querySelector(".brand span")).color !== color, pink);
  const mid = await accent();
  await page.waitForFunction(() => document.querySelector("video").currentTime > .9);
  assert.ok((await playback()).muted);
  const lime = await accent();
  assert.notEqual(pink, lime);
  assert.notEqual(mid, lime);
  assert.notEqual(mid, pink);
  await button("一時停止").click();
  await page.getByLabel("再生速度", { exact: true }).selectOption("1.5");
  assert.equal(await video.evaluate((el) => el.playbackRate), 1.5);
  await shot("double-take");
  console.log("MP4 switch, playback, volume and theme", pink, mid, lime);
  await page.goBack();
  await ready();
  assert.equal(await video.count(), 0);
  await page.goForward();
  await video.waitFor();
  await page.reload();
  await video.waitFor();
  assert.match(await page.title(), /DOUBLE TAKE/);
  await page.goto(site + "/video/tidewire?t=115.15");
  await ready();
  await waitAt(115);
  await page.getByRole("switch").click();
  await button("ミュート").click();
  await button("再生").click();
  await page.waitForURL(site + "/video/double-take/");
  await page.waitForFunction(() => document.querySelector("video").currentTime > .15);
  console.log("Back, forward, reload, linked time and autoplay OK");
  await button("前の動画").click();
  await ready();
  await waitAt(.2);
  assert.ok((await playback()).playing);
  await button("一時停止").click();
  await page.goto(site + "/video/");
  await ready();
  for (const width of [1024, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 820 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "overflow at " + width);
    if (width === 390) await shot("mobile");
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button("次の動画").click();
  await video.waitFor();
  assert.equal(await accent(), lime);
  await shot("portrait");
  await page.goto(site + "/");
  await page.locator(".topbar .video-link").waitFor();
  assert.ok(await page.evaluate(() => {
    const head = document.querySelector(".topbar");
    return head.scrollWidth <= head.clientWidth;
  }), "mobile music header overflows");
  await page.locator(".topbar .video-link").click();
  await ready();
  await page.locator(".playlist a").first().click();
  await page.waitForURL(site + "/video/tidewire/");
  assert.equal(await page.locator(".actions a").getAttribute("href"), "/#file=generated/music/tidewire.sunvox");
  assert.deepEqual(errors, []);
  console.log("Responsive layout, reduced motion and console checks OK");
} finally {
  await browser.close();
}
