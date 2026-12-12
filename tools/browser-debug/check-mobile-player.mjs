import assert from "node:assert/strict";

export async function checkMobilePlayer(browser, url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(8500);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const requests = [];
  page.on("request", (request) => requests.push(new URL(request.url()).pathname));
  const full = "generated/music/double-take.sunvox";
  const short = "generated/music/double-take-15s.sunvox";
  const state = () => page.evaluate(() => window.getPlayerState());
  const position = () => page.evaluate(() => window.positionSeconds());
  const progress = page.locator(".progress input");
  const play = page.locator(".transport .primary");

  async function at(path, seconds) {
    await page.waitForFunction(async ({ path, seconds }) => {
      const current = window.getPlayerState();
      const pos = await window.positionSeconds();
      return current.isPlaying && current.loadedPath === path && pos >= seconds - .1 && pos < seconds + 3;
    }, { path, seconds });
  }

  try {
    await page.goto(new URL("#file=" + short + "&t=3", url).href);
    await page.locator(".notes").waitFor();
    assert.equal((await state()).isPlaying, false);
    assert.equal(await progress.inputValue(), "3");
    assert.ok(!requests.some((path) => /\/site-data\/(project-|sunvox-projects)/.test(path)));
    await play.tap();
    await at(short, 3);

    const cue = page.locator(".cue", { hasText: "フル版 0:30" });
    await cue.scrollIntoViewIfNeeded();
    const before = (await cue.boundingBox()).y;
    await cue.tap();
    await at(full, 30);
    assert.ok(Math.abs(before - (await cue.boundingBox()).y) < 3, "keep the paragraph in view");
    assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get("file"), full);
    await play.tap();
    await page.waitForFunction(() => window.getPlayerState().isPaused);
    const paused = await position();
    await page.waitForTimeout(260);
    assert.ok(Math.abs((await position()) - paused) < .2);
    await progress.tap();
    await page.waitForFunction(async () => Math.abs(await window.positionSeconds() - 61.875) < 1);
    await play.tap();
    await at(full, 61.8);

    await page.locator(".cue", { hasText: "15秒版 0:00" }).tap();
    await at(short, 0);
    await page.locator(".queue").tap();
    const search = page.locator("#project-file-search");
    await page.locator(".file-filter-tab", { hasText: "楽曲" }).tap();
    for (const [width, height] of [[320, 640], [390, 844], [844, 390]]) {
      await page.setViewportSize({ width, height });
      const result = await page.locator(".list-scroll").evaluate((list) => {
        const root = document.scrollingElement;
        list.scrollTop = list.scrollHeight;
        const last = list.querySelector(".item:last-child .project-button");
        return {
          pageOverflow: root.scrollHeight - root.clientHeight,
          listScrolled: list.scrollTop > 0,
          lastVisible: last.getBoundingClientRect().bottom <= list.getBoundingClientRect().bottom + 1,
        };
      });
      assert.deepEqual(result, { pageOverflow: 0, listScrolled: true, lastVisible: true }, "music list at " + width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await search.fill("二度見");
    assert.equal(await page.locator(".project-button").count(), 2);
    await page.locator(".project-button").first().tap();
    assert.equal((await state()).loadedPath, short);
    assert.equal(await page.locator(".headline h2").textContent(), "DOUBLE TAKE");
    await page.locator(".transport .stop").tap();
    await page.waitForFunction(() => !window.getPlayerState().isPlaying);
    await page.locator('[data-panel="graph"]').tap();
    await page.locator(".graph-picker select").first().waitFor();
    assert.ok(requests.some((path) => path.startsWith("/site-data/project-")));
    await page.locator(".graph-picker button").first().tap();
    assert.ok(await page.locator(".graph-panel").first().evaluate((el) => el.scrollWidth > el.clientWidth));

    const github = page.getByRole("link", { name: "GitHub", exact: true });
    await github.waitFor();
    assert.equal(await github.getAttribute("href"), "https://github.com/mandel59/sunvox-mandel59");
    for (const [width, height] of [[320, 640], [390, 844], [430, 932], [844, 390], [768, 1024]]) {
      await page.setViewportSize({ width, height });
      const link = await github.boundingBox();
      assert.ok(link && link.x >= 0 && link.x + link.width <= width && link.height >= 44, "GitHub at " + width);
      await github.tap({ trial: true });
      assert.ok(
        await page.evaluate(() =>
          ["html", ".details", ".player"].every((s) => {
            const el = document.querySelector(s);
            return el.scrollWidth <= el.clientWidth + 1;
          })
        ),
        "unexpected horizontal overflow at " + width,
      );
      await page.locator(".queue").tap();
      assert.equal(await page.locator("#project-file-search").inputValue(), "二度見");
      await page.locator(".queue").tap();
    }
    assert.deepEqual(errors, []);
    return { versions: [short, full], paused, errors };
  } finally {
    await page.close();
  }
}
