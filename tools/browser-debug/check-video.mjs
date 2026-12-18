import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { checkPlayerInfo } from "./check-player-info.mjs";
import { checkVideoBackdrop } from "./check-video-backdrop.mjs";
import { checkVideoViews } from "./check-video-views.mjs";
import { checkVideoLoops } from "./check-video-loops.mjs";
import { checkVideoCredits } from "./check-video-credits.mjs";

const site = process.argv[2] || "http://127.0.0.1:4173";
const output = "var/video-preview/checks";
await mkdir(output, { recursive: true });
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser = await chromium.launch({
  ignoreDefaultArgs: ["--disable-back-forward-cache"],
  executablePath: process.env.TEST_BROWSER || (existsSync(edge) ? edge : undefined),
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(13000);
  // Neither MV may substitute the host's fonts for its embedded outlines.
  await page.addInitScript(() => {
    if (!location.pathname.startsWith("/video-media/")) return;
    for (const name of ["fillText", "strokeText", "measureText"]) {
      CanvasRenderingContext2D.prototype[name] = () => { throw Error("MV used " + name); };
    }
  });
  page.on("pageerror", (e) => { console.error(e.message); errors.push(e.message); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
  const shot = (name) => page.screenshot({ path: output + "/" + name + ".jpg", quality: 92, fullPage: true });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const requested = new Set();
  page.on("request", (req) => requested.add(new URL(req.url()).pathname));
  const frame = page.locator(".surface iframe");
  const seek = page.getByRole("slider", { name: "再生位置" });
  const ready = () => page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.movie?.read().ready);
  const waitAt = (seconds) => page.waitForFunction((start) =>
    Number(document.querySelector(".progress input").value) >= start, seconds);
  const accent = () => page.locator(".brand span").evaluate((el) => getComputedStyle(el).color);
  const checkHeader = async () => {
    const [border, gap] = await page.locator(".top").evaluate((header) => [
      getComputedStyle(header).borderBottomWidth,
      document.querySelector(".surface").getBoundingClientRect().top - header.getBoundingClientRect().bottom,
    ]);
    assert.equal(border, "0px");
    assert.ok(Math.abs(gap) < 1, "extra space below the header: " + gap);
  };
  const playback = () => page.locator(".surface").evaluate((el) => {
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
  await checkHeader();
  await shot("tidewire");
  const pink = await accent();
  const chapters = page.locator(".chapters button");
  const cuts = [0, 8, 16, 24, 32, 40, 44, 68, 80, 88, 96, 104, 108];
  assert.equal(await chapters.count(), cuts.length);
  const checkMarkers = async () => {
    const positions = await seek.evaluate(input => {
      const bar = input.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(input).getPropertyValue("--thumb-size"));
      return [...input.parentNode.querySelectorAll("i")].map(marker => {
        const rect = marker.getBoundingClientRect();
        const center = rect.left + rect.width / 2;
        return (center - bar.left - size / 2) / (bar.width - size) * input.max;
      });
    });
    assert.equal(positions.length, cuts.length - 1);
    positions.forEach((time, i) => assert.ok(Math.abs(time - cuts[i + 1]) < .02, "marker at " + time));
  };
  await checkMarkers();
  await button("ミュート").click();
  await button("再生").click();
  await waitAt(.35);
  assert.ok((await playback()).playing);
  const stage = await page.locator(".surface").boundingBox();
  const enter = () => page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2);
  const leave = () => page.mouse.move(stage.x + stage.width + 10, stage.y + stage.height / 2);
  const controls = (opacity, timeout = 1000) => page.waitForFunction((value) =>
    getComputedStyle(document.querySelector(".transport")).opacity === value, opacity, { timeout });
  await enter();
  await leave();
  await controls("0");
  await enter();
  await controls("1");
  const slider = await seek.boundingBox();
  const x = slider.x + slider.width * .2;
  const overlay = page.locator(".tap span");
  // Catch even a one-frame play icon between pointer release and the next sample.
  const flashes = await page.evaluateHandle(() => {
    let count = 0;
    const observer = new MutationObserver(records => {
      for (const record of records) count += record.addedNodes.length;
    });
    observer.observe(document.querySelector(".tap"), { childList: true });
    return () => { observer.disconnect(); return count; };
  });
  await page.mouse.move(x, slider.y + slider.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, stage.y + stage.height + 20);
  await page.waitForFunction(() => {
    const time = document.querySelector(".progress input").valueAsNumber;
    const s = document.querySelector(".surface iframe").contentWindow.movie.read();
    return !s.playing && time > 20 && Math.abs(s.time - time) < .01;
  });
  assert.ok(!await page.locator(".surface").evaluate((el) => el.classList.contains("idle")));
  assert.equal(await overlay.count(), 0, "play overlay during a playing seek");
  assert.equal(await button("一時停止").count(), 1);
  assert.equal(await page.locator(".equalizer.live").count(), 1);
  const previewTime = (await playback()).time;
  await page.mouse.up();
  await controls("0");
  await waitAt(previewTime + .15);
  assert.equal(await flashes.evaluate(stop => stop()), 0, "play overlay flashed while resuming");
  await flashes.dispose();
  await page.keyboard.press("Tab");
  await controls("1");
  assert.ok((await playback()).playing);
  await button("一時停止").click();
  await leave();
  assert.ok(!await page.locator(".surface").evaluate((el) => el.classList.contains("idle")));
  console.log("Controller mouse exit, re-entry, drag, keyboard and pause OK");
  for (const [i, seconds] of [[1, 8.2], [6, 44], [11, 104.2], [12, 110], [7, 68]]) {
    await chapters.nth(i).click();
    await page.waitForFunction(t => Number(document.querySelector(".progress input").value) === t, seconds);
    assert.equal((await playback()).time, seconds);
    assert.equal(await chapters.nth(i).getAttribute("aria-current"), "true");
  }
  await page.getByLabel("画質", { exact: true }).selectOption("1080");
  assert.equal(await page.frameLocator("iframe").locator("#art").evaluate((el) => el.width), 1920);
  const bar = await seek.boundingBox();
  assert.equal(await overlay.count(), 1);
  await page.mouse.move(bar.x + bar.width * .25, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => {
    const s = document.querySelector(".surface iframe").contentWindow.movie.read();
    return !s.playing && s.time > 27 && s.time < 31;
  });
  assert.equal(await overlay.count(), 0, "play overlay obscures a paused seek");
  await page.mouse.up();
  await overlay.waitFor();
  const afterSeek = await playback();
  assert.equal(afterSeek.playing, false, "a paused seek must stay paused");
  assert.ok(afterSeek.time > 27 && afterSeek.time < 31, "seek failed: " + afterSeek.time);
  await button("シアターモード").click();
  await checkMarkers();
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
  await frame.waitFor();
  assert.equal(await frame.count(), 1);
  assert.equal(await page.locator("video").count(), 0);
  await page.waitForFunction((color) => getComputedStyle(document.querySelector(".brand span")).color !== color, pink);
  const mid = await accent();
  await ready();
  await page.waitForFunction(() => {
    const state = document.querySelector("iframe").contentWindow.movie.read();
    return state.playing && state.time > .9;
  });
  await button("ミュート解除").waitFor();
  const lime = await accent();
  assert.notEqual(pink, lime);
  assert.notEqual(mid, lime);
  assert.notEqual(mid, pink);
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await button("全画面").click();
    await page.waitForFunction(() => !!document.fullscreenElement);
    const { width, height } = page.viewportSize();
    await page.mouse.move(width / 2, height / 2);
    await controls("0", 5000);
    // Check the actual hit targets over the picture, side panel and controls.
    const cursors = () => page.evaluate(() => [
      [innerWidth / 2, innerHeight / 2], [50, innerHeight / 2], [90, innerHeight - 32],
    ].map(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor));
    assert.deepEqual(await cursors(), ["none", "none", "none"]);
    await page.mouse.move(width / 2 + 10, height / 2);
    await controls("1");
    assert.ok((await cursors()).every((cursor) => cursor !== "none"));
    await button("全画面を終了").click();
    await page.locator(".surface").hover();
    console.log("Fullscreen cursor hides and returns with the controls");
  }
  await button("一時停止").click();
  const canvas = page.frameLocator("iframe").locator("#art");
  const quality = page.getByLabel("画質", { exact: true });
  for (const width of [540, 720, 1080]) {
    await quality.selectOption(String(width));
    const size = await canvas.evaluate((el) => [el.width, el.height, !!el.getContext("webgl2")]);
    assert.deepEqual(size, [width, width*16/9, true]);
  }
  assert.ok(requested.has("/generated/music/double-take-15s.sunvox"));
  assert.ok(requested.has("/sunvox_lib/sunvox_lib/js/lib/sunvox.wasm"));
  assert.ok(requested.has("/video-media/double-take/sound-worker.js"));
  assert.ok(![...requested].some((p) => /\.(mp4|wav|mp3)$/i.test(p)));
  await shot("double-take");
  console.log("Portrait WebGL, SunVox, playback, volume and theme", pink, mid, lime);
  await page.goBack();
  await ready();
  assert.match(await frame.getAttribute("src"), /tidewire/);
  await page.goForward();
  await ready();
  await page.reload();
  await ready();
  assert.match(await page.title(), /DOUBLE TAKE/);
  await page.goto(site + "/video/tidewire?t=115.15");
  await ready();
  await waitAt(115);
  await page.getByRole("switch").click();
  await button("ミュート").click();
  await button("再生").click();
  await page.waitForURL(site + "/video/double-take/");
  await ready();
  await page.waitForFunction(() => {
    const state = document.querySelector("iframe").contentWindow.movie.read();
    return state.playing && state.time > .15;
  });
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
    await checkHeader();
    if (width === 390) await shot("mobile");
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button("次の動画").click();
  await ready();
  assert.equal(await accent(), lime);
  await shot("portrait");
  await button("ミュート").click();
  await button("再生").click();
  await waitAt(.25);
  await button("一時停止").click();
  await seek.focus();
  await page.keyboard.press("ArrowRight");
  await waitAt(5);
  const jumped = (await playback()).time;
  assert.ok(jumped >= 5 && jumped < 8);
  await seek.evaluate((el) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "14.7");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await waitAt(14.6);
  await button("再生").click();
  await button("もう一度再生").waitFor();
  assert.equal((await playback()).time, 15);
  await button("もう一度再生").click();
  await page.waitForFunction(() => {
    const state = document.querySelector("iframe").contentWindow.movie.read();
    return state.playing && state.time >= .1 && state.time < 3;
  });
  const portraitBar = await seek.boundingBox();
  await page.mouse.move(portraitBar.x + portraitBar.width - 1, portraitBar.y + portraitBar.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => document.querySelector("iframe").contentWindow.movie.read().time === 15);
  assert.equal(await overlay.count(), 0);
  await page.mouse.up();
  await button("もう一度再生").waitFor();
  assert.equal((await playback()).time, 15, "releasing on the last frame must not restart playback");
  const bounds = await canvas.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return [r.width, r.height, innerWidth, innerHeight];
  });
  assert.ok(Math.abs(bounds[0]*16/9-bounds[1]) < 1 && bounds[0]<=bounds[2]+1 && bounds[1]<=bounds[3]+1);
  console.log("Portrait auto sizing, seek, exact end and replay OK");
  await page.goto(site + "/");
  await page.locator(".topbar .video-link").waitFor();
  await page.waitForURL(site + "/play/");
  assert.ok(await page.evaluate(() => {
    const head = document.querySelector(".topbar");
    return head.scrollWidth <= head.clientWidth;
  }), "mobile music header overflows");
  await page.locator(".topbar .video-link").click();
  await ready();
  await page.locator(".playlist a").first().click();
  await page.waitForURL(site + "/video/tidewire/");
  assert.equal(await page.locator(".top nav a").getAttribute("href"), "/play/");
  const music = page.getByRole("link", { name: "楽曲を開く", exact: true });
  assert.equal(await music.getAttribute("href"), "/play/tidewire/");
  await music.click();
  await page.waitForURL(site + "/play/tidewire/");
  await page.locator('.project-button[aria-current="true"] .project-path', { hasText: "generated/music/tidewire.sunvox" }).waitFor({ state: "attached" });
  // Back may restore the old document with its original SunVox player.
  await page.evaluate(() => {
    window.addEventListener("pageshow", e => { window.restoredMusic = e.persisted; }, { once: true });
  });
  await page.locator(".topbar .video-link").click();
  await ready();
  await page.evaluate(() => history.back());
  // A restored document receives pageshow without a second load event.
  await page.locator(".transport .primary").waitFor();
  assert.equal(page.url(), site + "/play/tidewire/");
  await page.locator(".transport .primary").click();
  await page.waitForFunction(() => document.querySelector('[role="alert"]') ||
    (window.getPlayerState().isPlaying && document.querySelector(".progress input").valueAsNumber > .25));
  assert.equal(await page.locator('[role="alert"]').count(), 0, "music should play after browser Back");
  assert.equal(await page.evaluate(() => window.getPlayerState().loadedPath), "generated/music/tidewire.sunvox");
  await page.locator(".transport .stop").click();
  console.log("Music plays after returning from video", await page.evaluate(() => window.restoredMusic ? "(BFCache)" : "(reload)"));
  await page.goto(site + "/video/double-take/");
  await ready();
  assert.equal(await music.getAttribute("href"), "/play/double-take-15s/");
  await checkVideoBackdrop(page, site);
  await checkPlayerInfo(page, site, shot);
  await checkVideoCredits(page, site);
  await checkVideoLoops(page, site, shot);
  await checkVideoViews(page, site, shot);
  assert.deepEqual(errors, []);
  console.log("Responsive layout, reduced motion and console checks OK");
} finally {
  await browser.close();
}
