// Exercise both real iframe initializations. Computed endpoints alone miss
// transitions that expire while a WebGL program is linking.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium, firefox } from "playwright";

const engine = process.argv.includes("--firefox") ? firefox : chromium;
const site = process.argv.slice(2).find((arg) => arg.startsWith("http")) || "http://127.0.0.1:4173";
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser = await engine.launch({
  executablePath: engine === chromium ? (process.env.TEST_BROWSER || (existsSync(edge) ? edge : undefined)) : undefined,
});
try {
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  await page.goto(site + "/video/tidewire/");
  const ready = () => page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.movie?.read().ready);
  await ready();
  const measure = (index) => page.evaluate(async (index) => {
    const app = document.querySelector(".app");
    const label = document.querySelector(".brand span");
    const initial = getComputedStyle(label).color;
    const seen = new Set([initial]);
    const start = performance.now();
    document.querySelectorAll(".playlist a")[index].click();
    do {
      await new Promise(requestAnimationFrame);
      const color = getComputedStyle(label).color;
      seen.add(color);
      if (color !== initial && !app.getAnimations().length) break;
    } while (performance.now() - start < 5000);
    return [...seen];
  }, index);
  const forward = await measure(1);
  await ready();
  const back = await measure(0);
  await ready();
  for (const colors of [forward, back]) {
    assert.ok(colors.length >= 5, "Too few frames during theme change: " + colors.join(" → "));
  }
  assert.equal(forward.at(-1), back[0]);
  assert.equal(back.at(-1), forward[0]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal((await measure(1)).length, 2);
  console.log(engine.name(), browser.version(), "distinct colors", forward.length, back.length, "reduced motion OK");
} finally {
  await browser.close();
}
