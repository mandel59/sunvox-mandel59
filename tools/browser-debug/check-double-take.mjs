import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const [site = "http://127.0.0.1:4173", originals] = process.argv.slice(2);
const output = "var/video-preview/checks";
await mkdir(output, { recursive: true });
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser = await chromium.launch({
  executablePath: process.env.TEST_BROWSER || (existsSync(edge) ? edge : undefined),
});
try {
  const page = await browser.newPage({ viewport: { width: 950, height: 932 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(22000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // Inspect the buffer submitted to Web Audio before the output device
  // resamples it. Do not replace the timebase or the SunVox worker.
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.starts = [];
    AudioBufferSourceNode.prototype.start = function(...args) {
      window.starts.push(this.buffer);
      return start.apply(this, args);
    };
  });
  await page.goto(site + "/video/double-take/");
  const canvas = page.frameLocator("iframe").locator("#art");
  await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.movie?.read().ready);
  const size = await canvas.evaluate((el) => [el.width, Math.round(el.getBoundingClientRect().width * devicePixelRatio)]);
  assert.equal(size[0], size[1]);
  await page.getByRole("button", { name: "ミュート", exact: true }).click();
  await page.getByRole("button", { name: "再生", exact: true }).click();
  const observed = await page.evaluate(async () => {
    const child = document.querySelector("iframe").contentWindow;
    let last = 0, regressions = 0, observations = 0, maxStep = 0;
    const start = performance.now();
    while (performance.now() - start < 23000) {
      await new Promise(requestAnimationFrame);
      const s = child.movie.read();
      if (s.error) throw Error(s.error);
      if (s.time < last - .001) regressions++;
      maxStep = Math.max(maxStep, s.time - last);
      if (s.time > last) observations++;
      last = s.time;
      if (s.ended) break;
    }
    if (!child.starts.length) throw Error("Web Audio did not start");
    const [buffer] = child.starts;
    const a = buffer.getChannelData(0), b = buffer.getChannelData(1);
    const samples = new Float32Array(a.length*2);
    for (let i=0; i<a.length; i++) {
      samples[2*i] = a[i];
      samples[2*i+1] = b[i];
    }
    const digest = await crypto.subtle.digest("SHA-256", samples.buffer);
    return {
      rate: buffer.sampleRate, frames: buffer.length, starts: child.starts.length,
      hash: [...new Uint8Array(digest)].map((n) => n.toString(16).padStart(2,"0")).join(""),
      time: last, observations, regressions, maxStep,
    };
  });
  console.log("Continuous playback", observed);
  assert.equal(observed.starts, 1);
  assert.equal(observed.rate, 48000);
  assert.equal(observed.frames, 720000);
  assert.equal(observed.time, 15);
  assert.equal(observed.regressions, 0);
  if (originals) {
    const ref = await readFile(join(originals, "double-take-15s.f32"));
    assert.equal(observed.hash, createHash("sha256").update(ref).digest("hex"));
    console.log("Stereo master matched exactly");
  }

  await page.getByLabel("画質", { exact: true }).selectOption("1080");
  for (const frame of [0,34,132,191,439]) {
    const png = await canvas.evaluate((el, n) => {
      window.movie.seek(n/30);
      const gl = el.getContext("webgl2");
      if (!gl || gl.getError() || el.width !== 1080 || el.height !== 1920) throw Error("Invalid portrait surface");
      return el.toDataURL().split(",")[1];
    }, frame);
    await writeFile(join(output, "take-" + frame + ".png"), Buffer.from(png,"base64"));
    if (!originals) continue;
    const ref = await readFile(join(originals, "shot" + frame + ".png"), "base64");
    const difference = await page.evaluate(async (sources) => {
      const ctx = new OffscreenCanvas(360,640).getContext("2d", { willReadFrequently: true });
      const colors = [];
      for (const file of sources) {
        const img = new Image();
        img.src = "data:image/png;base64," + file;
        await img.decode();
        ctx.drawImage(img, 0,0,360,640);
        colors.push(ctx.getImageData(0,0,360,640).data);
      }
      let total=0;
      for (let i=0; i<colors[0].length; i++) if (i%4!==3) total+=Math.abs(colors[0][i]-colors[1][i]);
      return total/(360*640*3);
    }, [ref,png]);
    console.log("Frame", frame, "mean RGB difference / 255", difference.toFixed(2));
    assert.ok(difference < 12);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
