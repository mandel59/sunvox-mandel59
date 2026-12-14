import assert from "node:assert/strict";

export async function checkVideoBackdrop(page, site) {
  const desktop = { width: 1240, height: 810 };
  await page.setViewportSize(desktop);
  await page.goto(site + "/video/double-take/?t=2.4");
  await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.movie?.read().time === 2.4);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const surface = page.locator(".surface.portrait");

  // A dropped layer leaves the layout and computed CSS intact. Sample the
  // rendered panels outside the 9:16 picture and above the transport.
  async function colors(label) {
    const png = await surface.screenshot({ scale: "css" });
    const [left, right] = await page.evaluate(async (data) => {
      const image = new Image();
      image.src = "data:image/png;base64," + data;
      await image.decode();
      const ctx = new OffscreenCanvas(32, 18).getContext("2d", { willReadFrequently: true });
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, 32, 18);
      return [3, 28].map(x => Array.from(ctx.getImageData(x, 8, 1, 1).data.slice(0, 3)));
    }, png.toString("base64"));
    assert.ok(left[2] > 32 && right[2] > 32, label + ": black side panel");
    assert.ok(left.some((n, i) => Math.abs(n - right[i]) > 5), label + ": missing backdrop");
    return [...left, ...right];
  }

  async function restored(label, before) {
    const after = await colors(label);
    assert.ok(after.every((n, i) => Math.abs(n - before[i]) <= 5), label + ": changed side panels");
  }

  async function fullscreenCycle(label, before) {
    await page.keyboard.press("f");
    await page.waitForFunction(() => !!document.fullscreenElement);
    await colors(label + " fullscreen");
    await page.keyboard.press("f");
    await page.waitForFunction(() => !document.fullscreenElement);
    await restored(label, before);
  }

  const normal = await colors("initial");
  await page.setViewportSize({ width: 1900, height: 1010 });
  await colors("maximized");
  await page.setViewportSize(desktop);
  await restored("window restore", normal);
  const fullscreen = await page.evaluate(() => document.fullscreenEnabled);
  await button("シアターモード").click();
  const wide = await colors("theater");
  if (fullscreen) await fullscreenCycle("theater", wide);
  await button("標準表示").click();
  await restored("standard", normal);
  if (fullscreen) {
    await button("ミュート").click();
    await button("再生").click();
    await page.waitForFunction(() => document.querySelector("iframe").contentWindow.movie.read().time > 2.6);
    await fullscreenCycle("playing", normal);
    assert.ok(await page.evaluate(() => document.querySelector("iframe").contentWindow.movie.read().playing));
  }
  console.log("Double Take backdrop survives resize, theater and fullscreen changes");
}
