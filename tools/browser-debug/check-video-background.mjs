import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "playwright";

// Playwright normally keeps the document focused even when another tab is active.
// Use a fresh, muted Chromium profile so both documents really become hidden.
const site = process.argv[2] || "http://127.0.0.1:43115";
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const exe = process.env.TEST_BROWSER || (existsSync(edge) ? edge : chromium.executablePath());
const profile = await mkdtemp(join(tmpdir(), "video-tab-check-"));
const child = spawn(exe, [
  "--headless", "--no-first-run", "--no-default-browser-check", "--mute-audio",
  "--disable-extensions", "--disable-background-networking", "--remote-debugging-address=127.0.0.1",
  "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank",
], { windowsHide: true, stdio: "ignore" });
const exit = once(child, "exit");
let browser;
try {
  const endpoint = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(endpoint); i++) await wait(100);
  const [port] = (await readFile(endpoint, "utf8")).trim().split(/\s+/);
  browser = await chromium.connectOverCDP("http://127.0.0.1:" + port, { noDefaults: true });
  const context = browser.contexts()[0];
  const page = context.pages()[0];
  const other = await context.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    // Observe the actual audio graph, without saving sound or using a microphone.
    const createGain = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      const gain = createGain.call(this);
      const meter = this.createAnalyser();
      gain.connect(meter);
      window.hasSignal = () => {
        const samples = new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(samples);
        return samples.some((sample) => Math.abs(sample) > 0.0001);
      };
      return gain;
    };
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const state = () => page.evaluate(() => {
    const frame = document.querySelector("iframe")?.contentWindow;
    return { ...frame?.movie?.read(), slug: location.pathname.split("/")[2],
      hidden: document.hidden && frame?.document.hidden, signal: frame?.hasSignal?.() };
  });
  async function background() {
    await other.bringToFront();
    await page.waitForFunction(() => document.hidden && document.querySelector("iframe").contentDocument.hidden,
      null, { polling: 100 });
  }
  async function open(path) {
    await page.bringToFront();
    await page.goto(site + "/video/" + path);
    await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.movie?.read().ready);
  }
  async function play() {
    await button("再生").click();
    await page.waitForFunction(() => {
      const s = document.querySelector("iframe").contentWindow.movie.read();
      return s.playing && !s.waiting && s.time > .15;
    });
  }
  async function checkHidden(predicate) {
    let s;
    for (let i = 0; i < 60; i++) {
      s = await state();
      if (s.hidden && predicate(s)) return s;
      await wait(150);
    }
    assert.fail("Expected background state, got " + JSON.stringify(s));
  }

  for (const [slug, ms] of [["tidewire", 8500], ["double-take", 1400]]) {
    await open(slug + "/");
    await play();
    await background();
    const before = await state();
    // TIDEWIRE initially has only six seconds queued.
    await wait(ms);
    const after = await state();
    assert.ok(after.hidden && after.playing && !after.waiting && after.signal &&
      after.time - before.time > ms / 1000 - .35, JSON.stringify({ before, after }));
    await page.bringToFront();
    await page.waitForFunction((time) =>
      !document.hidden && Number(document.querySelector(".progress input").value) >= time, after.time);
    await page.locator(".surface").hover();
    await button("一時停止").click();
    await background();
    const paused = await state();
    await wait(450);
    assert.equal((await state()).time, paused.time);
    await page.bringToFront();
    assert.equal((await state()).playing, false);
    console.log(slug, "background audio, return and pause OK", before.time, after.time);
  }

  await open("double-take/?t=13");
  await page.locator(".bar [data-repeat]").click();
  await page.locator(".bar [data-repeat]").click();
  await play();
  await background();
  await checkHidden((s) => s.slug === "double-take" && s.playing && s.time < 2 && s.signal);
  console.log("Single repeat OK");
  await open("tidewire/?t=113.5");
  await page.locator(".bar [data-repeat]").click();
  await page.locator(".bar [data-repeat]").click();
  await play();
  await background();
  await checkHidden((s) => s.slug === "tidewire" && s.playing && s.time < 3 && s.signal);
  console.log("Single repeat using cached buffers OK");
  await open("tidewire/?t=113.5");
  await page.getByRole("switch").click();
  await play();
  await background();
  await checkHidden((s) => s.slug === "double-take" && s.playing && s.time > .1 && s.signal);
  console.log("Playlist advance OK");
  await open("double-take/?t=13");
  await page.locator(".bar [data-repeat]").click();
  await play();
  await background();
  await checkHidden((s) => s.slug === "tidewire" && s.playing && s.time > .1 && s.signal);
  console.log("Playlist wrap OK");
  assert.deepEqual(errors, []);
} finally {
  if (browser) {
    await (await browser.newBrowserCDPSession()).send("Browser.close").catch(() => {});
    await browser.close();
  }
  if (child.exitCode === null) {
    await Promise.race([exit, wait(1500)]);
    if (child.exitCode === null) child.kill();
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
