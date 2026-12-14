import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export async function checkVideoCredits(page, site) {
  const info = page.locator("#credits");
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
  const playbackAt = (time) => page.waitForFunction((t) => {
    const movie = document.querySelector("iframe")?.contentWindow.movie?.read();
    return movie?.ready && !movie.playing && Math.abs(movie.time - t) < .001;
  }, time);
  const checkPanel = async () => {
    assert.equal(await page.locator("#notes, .note-body").count(), 0);
    assert.doesNotMatch(await info.textContent(), /制作ノート|読んでいた箇所/);
    assert.deepEqual(await info.locator("summary").allTextContents().then(labels =>
      labels.map(label => label.replace(/\d+$/, "").trim())), ["使用素材", "ツール", "エージェント"]);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  const back = info.getByRole("button", { name: "使用素材に戻る" });
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(site + "/video/double-take/#agents");
  await playbackAt(0);
  await info.locator("#agents[open]").waitFor();
  await checkPanel();
  assert.match(await info.locator("#agents").innerText(), /Codex[\s\S]*GPT-6\.3 Astra xhigh/);
  const frame = await page.locator(".surface iframe").elementHandle();
  await info.locator("#materials summary").click();
  assert.match(await info.locator("#materials").innerText(), /Bowlby One/);
  assert.equal(await info.locator("#materials .credit-link").first().getAttribute("href"), "/play/double-take-15s/");
  await checkFontCredits();
  const poster = info.locator('#materials a[data-seconds="1.5"]');
  await poster.click();
  await playbackAt(1.5);
  assert.ok(await frame.evaluate(el => el.isConnected));
  await back.click();
  assert.ok(await poster.evaluate(el => el === document.activeElement));
  await page.getByRole("button", { name: "ミュート", exact: true }).click();
  await page.getByRole("button", { name: "再生", exact: true }).click();
  await page.waitForFunction(() => document.querySelector("iframe").contentWindow.movie.read().time > 1.75);
  const font = info.locator('#materials a[data-seconds="7.5"]').first();
  await font.click();
  await page.waitForFunction(() => {
    const movie = document.querySelector("iframe").contentWindow.movie.read();
    return movie.playing && movie.time >= 7.5 && movie.time < 10;
  });
  await page.locator(".surface").hover();
  await page.getByRole("button", { name: "一時停止", exact: true }).click();
  await page.locator(".playlist a").first().click();
  await playbackAt(0);
  await checkPanel();
  assert.equal(await info.locator("details[open]").count(), 0);
  await info.locator("#tools summary").press("Space");
  assert.match(await info.locator("#tools").innerText(), /FontTools 4\.60\.1/);
  await page.goto(site + "/video/tidewire/#materials");
  await info.locator("#materials[open]").waitFor();
  await playbackAt(0);
  assert.match(await info.locator("#materials").innerText(), /しっぽりアンチックB1/);
  assert.doesNotMatch(await info.locator("#materials").innerText(), /Bowlby One|generated\//);
  await checkFontCredits();
  const material = info.locator('#materials a[data-seconds="8.8"]');
  assert.equal(await material.getAttribute("href"), "/video/tidewire/?t=8.8");
  await material.press("Enter");
  await playbackAt(8.8);
  await back.click();
  assert.ok(await material.evaluate(el => el === document.activeElement));
  await checkPanel();
  console.log("Film credits, material links, subsecond seeking, disclosure and focus OK");
}
