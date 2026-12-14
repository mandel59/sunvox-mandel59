import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";

export async function checkPlayerInfo(page, site, shot) {
  const licenses = "sunvox_lib/sunvox_lib/docs/license/";
  const files = (await readdir(licenses)).filter((name) => name.endsWith(".txt")).map((name) => licenses + name);
  for (const pkg of ["react", "react-dom", "scheduler", "lucide-react"]) files.push("node_modules/" + pkg + "/LICENSE");
  const originals = await Promise.all(files.map((file) => readFile(file, "utf8")));
  const normalized = (text) => text.replace(/\s+/g, " ").trim();
  const open = page.getByRole("button", { name: "プレイヤー情報", exact: true });
  const info = page.getByRole("dialog", { name: "プレイヤー情報", exact: true });
  const close = info.getByRole("button", { name: "閉じる" });
  const tabs = page.context().pages().length;

  for (const [slug, width, height] of [["tidewire", 1280, 800], ["double-take", 320, 670]]) {
    await page.setViewportSize({ width, height });
    const url = site + "/video/" + slug + "/?t=4";
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.movie?.read().time === 4);
    assert.match(await page.title(), / — Ryusei Video$/);
    assert.ok(await page.getByRole("link", { name: "Ryusei Video ホーム" }).isVisible());
    assert.doesNotMatch(await page.locator(".meta").innerText(), /Ryusei Yamaguchi/);
    assert.equal(await page.locator('a[href^="/video-media/"]').count(), 0);
    assert.ok(await open.locator("svg").isVisible());
    assert.equal(await open.locator("span").isVisible(), width > 680);
    assert.ok(await page.locator(".top").evaluate(el => el.scrollWidth <= el.clientWidth));
    await open.click();
    await info.waitFor();
    assert.ok(await info.getByRole("heading", { name: "Ryusei Video", exact: true }).isVisible());
    assert.ok(await info.getByText("Ryusei Yamaguchiの個人的なMV置き場です。", { exact: true }).isVisible());
    await shot("player-info-" + slug);
    assert.ok(await info.getByText("Powered by SunVox (modular synth & tracker)", { exact: true }).isVisible());
    const texts = await info.locator(".license-body").evaluateAll((items) =>
      items.map((el) => [...el.querySelectorAll("p")].map((p) => p.textContent).join(" ")));
    for (const [i, original] of originals.entries()) {
      assert.ok(texts.some((text) => normalized(text) === normalized(original)), "Missing " + files[i]);
    }
    await info.getByText("SunVox Lib", { exact: true }).click();
    await info.locator("details[open] .license-body").waitFor();
    await page.waitForFunction(() => document.querySelector("#player-info .info-body").scrollTop > 0);
    await shot("license-" + slug);
    await info.getByText("書体一覧とライセンス", { exact: true }).click();
    const fonts = info.locator("details[open] .license-body");
    assert.match(await fonts.innerText(), /しっぽりアンチックB1[\s\S]*Bowlby One[\s\S]*SIL OPEN FONT LICENSE/);
    assert.ok(await info.locator(".info-body").evaluate(el => el.scrollWidth <= el.clientWidth));
    await info.getByText("Lucide Icons", { exact: true }).click();
    assert.equal(await info.locator("details[open]").count(), 1);
    assert.ok(await info.locator(".info-body").evaluate(el => el.scrollWidth <= el.clientWidth));
    assert.ok(await close.evaluate(el => el.getBoundingClientRect().top >= 0));
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");
    await info.waitFor({ state: "hidden" });
    assert.ok(await open.evaluate((el) => el === document.activeElement));
    await open.click();
    assert.equal(await info.locator("details[open]").count(), 0);
    assert.equal(await info.locator(".info-body").evaluate((el) => el.scrollTop), 0);
    await close.click();
    assert.equal(page.url(), url);
    assert.equal(page.context().pages().length, tabs);
    assert.equal(await page.evaluate(() => document.querySelector("iframe").contentWindow.movie.read().time), 4);
  }
  await page.getByRole("button", { name: "ミュート", exact: true }).click();
  await page.getByRole("button", { name: "再生", exact: true }).click();
  const time = () => page.evaluate(() => document.querySelector("iframe").contentWindow.movie.read().time);
  await page.waitForFunction(() => document.querySelector("iframe").contentWindow.movie.read().time > 4.15);
  await open.click();
  await info.waitFor();
  const at = await time();
  await page.waitForFunction((t) => document.querySelector("iframe").contentWindow.movie.read().time > t + .15, at);
  await close.click();
  await page.locator(".surface").hover();
  await page.getByRole("button", { name: "一時停止", exact: true }).click();
  console.log("Player information, notices, focus and playback continuity OK");
}
