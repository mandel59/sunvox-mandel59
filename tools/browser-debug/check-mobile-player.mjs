import assert from "node:assert/strict";

export async function checkPanelScroll(page) {
  const details = page.locator(".details");
  const tab = (key) => page.locator(`[data-panel="${key}"]`);
  const scrollTo = (top) => details.evaluate((el, y) => { el.scrollTop = y; }, top);
  const expectTop = async (expected, action) => {
    const top = await details.evaluate((el) => el.scrollTop);
    assert.ok(Math.abs(top - expected) <= 1, `${action}: expected ${expected}, got ${top}`);
  };

  await page.locator(".notes").waitFor();
  const header = await page.locator(".details-header").evaluate((el) => el.offsetHeight);
  await scrollTo(header + 240);
  await tab("notes").tap();
  await expectTop(header + 240, "tap the active tab");

  // Hold the first inspector request so a jump during loading cannot go unnoticed.
  const pending = Promise.withResolvers();
  await page.route("**/site-data/project-*.json*", async (route) => {
    await pending.promise;
    await route.continue();
  }, { times: 1 });
  try {
    await tab("info").tap();
    await details.locator(".content > [role=status]").waitFor();
    await expectTop(header, "loading with pinned tabs");
  } finally {
    pending.resolve();
  }
  await page.locator("#properties-heading").waitFor();
  await expectTop(header, "loaded panel with pinned tabs");
  await tab("notes").focus();
  await expectTop(header, "focus a pinned tab");
  await page.keyboard.press("Enter");
  await expectTop(header + 240, "return to the reading position");

  await scrollTo(header - 80);
  await tab("score").tap();
  await page.locator("#patterns-heading").waitFor();
  await expectTop(header - 80, "partly visible header");
  await scrollTo(header + 420);
  await tab("notes").tap();
  await expectTop(header, "keep tabs pinned when returning to a panel last viewed near the top");
  await tab("score").tap();
  await expectTop(header + 420, "return to the timeline");
}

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
    const download = page.locator(".actions .download");
    assert.equal(new URL(page.url()).pathname, "/play/double-take-15s/");
    assert.equal(new URL(page.url()).searchParams.get("t"), "3");
    assert.equal(new URL(page.url()).hash, "");
    assert.equal(await download.getAttribute("href"), "/" + short);
    assert.equal(await download.locator("small").innerText(), "5.42 MB");
    assert.doesNotMatch(await page.locator(".headline").textContent(), /CC0|CC BY/);
    assert.match(await page.locator(".generation-tools").textContent(), /Codex.*15秒/);
    assert.equal((await state()).isPlaying, false);
    assert.equal(await progress.inputValue(), "3");
    await page.reload();
    await page.locator(".notes").waitFor();
    assert.equal(await progress.inputValue(), "3");
    assert.ok(!requests.some((path) => /\/site-data\/(project-|sunvox-projects)/.test(path)));
    const credits = page.getByRole("dialog", { name: "ライセンス" });
    const trigger = page.getByRole("button", { name: "ライセンス", exact: true });
    await trigger.tap();
    assert.equal(await credits.locator(".license-selection strong").textContent(), "DOUBLE TAKE / 15s");
    assert.match(await credits.locator(".license-scope").textContent(), /Ryusei Yamaguchi.*第三者/);
    await credits.locator(".license-badge").tap();
    const cc0 = credits.locator("#license-zero[open]");
    await cc0.getByText(/「基本情報」.*生成・制作ツール.*ご自身の判断でご利用ください/).waitFor();
    assert.equal(await credits.locator("summary a").count(), 0);
    const disclosures = credits.locator("details");
    const count = await disclosures.count();
    for (let i = 0; i < count; i++) {
      const row = disclosures.nth(i);
      if (!await row.evaluate((el) => el.open)) await row.locator("summary").tap();
      await row.locator(".license-text").waitFor();
    }
    assert.equal(await credits.locator("details[open]").count(), count);
    const dataNotices = credits.locator('section[aria-labelledby="distributed-data-licenses"]');
    assert.doesNotMatch(await dataNotices.innerText(), /\b(?:music|instruments|generated|recipes)\//u);
    assert.equal(await credits.locator("a[target='_blank']").count(), 2);
    assert.ok(await credits.getByText("ISC License", { exact: true }).isVisible());
    const originals = await credits.locator("a[download]").evaluateAll(async (links) => {
      const normalize = (text) => text.replace(/\s+/g, " ").trim();
      return Promise.all(links.map(async (link) => {
        if (!link.getAttribute("href").startsWith("/sunvox")) return false;
        const response = await fetch(link.href);
        const body = link.parentElement.querySelector("[lang=en]");
        return response.ok && normalize(await response.text()) === normalize(body.innerText);
      }));
    });
    assert.deepEqual(originals, Array(5).fill(true));
    for (const [width, height] of [[320, 568], [844, 390], [390, 844]]) {
      await page.setViewportSize({ width, height });
      const headerVisible = await credits.evaluate((dialog) => {
        const body = dialog.querySelector(".licenses");
        body.scrollTop = body.scrollHeight;
        return body.scrollWidth === body.clientWidth && body.scrollTop > 0 &&
          dialog.querySelector("button").getBoundingClientRect().bottom <= body.getBoundingClientRect().top;
      });
      assert.ok(headerVisible, "read notices and close at " + width);
    }
    await credits.getByRole("button", { name: "閉じる" }).tap();
    await trigger.focus();
    await page.keyboard.press("Enter");
    await credits.waitFor();
    assert.equal(await credits.locator("details[open]").count(), 0);
    assert.equal(await credits.locator(".licenses").evaluate((el) => el.scrollTop), 0);
    await page.keyboard.press("Escape");
    await credits.waitFor({ state: "hidden" });
    assert.ok(await trigger.evaluate((el) => document.activeElement === el));
    assert.equal(await progress.inputValue(), "3");
    const actions = page.locator(".headline .actions");
    const actionLayout = () => actions.locator(":scope > *").evaluateAll((items) =>
      items.map((item) => [item.offsetLeft, item.offsetTop, item.offsetWidth])
    );
    const start = actions.getByRole("button", { name: "再生", exact: true });
    await start.waitFor();
    assert.equal(await start.locator("span").isVisible(), false);
    const idleLayout = await actionLayout();
    await play.tap();
    await at(short, 3);
    await actions.getByRole("button", { name: "一時停止" }).waitFor();
    assert.deepEqual(await actionLayout(), idleLayout, "keep action buttons in place on play");

    const cue = page.locator(".cue", { hasText: "フル版 0:30" });
    await cue.scrollIntoViewIfNeeded();
    const before = (await cue.boundingBox()).y;
    await cue.tap();
    await at(full, 30);
    assert.equal(await download.getAttribute("href"), "/" + full);
    assert.equal(await download.locator("small").innerText(), "6.46 MB");
    assert.doesNotMatch(await page.locator(".generation-tools").textContent(), /15秒/);
    assert.ok(Math.abs(before - (await cue.boundingBox()).y) < 3, "keep the paragraph in view");
    assert.equal(new URL(page.url()).pathname, "/play/double-take/");
    assert.equal(new URL(page.url()).searchParams.get("t"), "30");
    const playingLayout = await actionLayout();
    await play.tap();
    await page.waitForFunction(() => window.getPlayerState().isPaused);
    await actions.getByRole("button", { name: "再開" }).waitFor();
    assert.deepEqual(await actionLayout(), playingLayout, "keep action buttons in place on pause");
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
    await checkPanelScroll(page);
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

    // Keep the instrument's stop and buffer preference available over a playing song.
    await page.setViewportSize({ width: 411, height: 764 });
    await play.tap();
    await at(full, 0);
    await page.locator(".queue").tap();
    await page.locator(".file-filter-tab", { hasText: "すべて" }).tap();
    await search.fill("SuperSaw");
    await page.locator(".project-button", { hasText: "mandel59 SuperSaw.sunsynth" }).tap();
    const instrument = page.locator(".instrument");
    await instrument.locator(".hold").tap();
    const stable = instrument.getByRole("checkbox", { name: "安定優先" });
    const shared = await page.evaluate(() => window.getAudioTransportState().shared);
    const beforeNote = shared ? await stable.boundingBox() : null;
    await instrument.locator('[data-note="48"]').tap();
    await page.waitForFunction(() => document.querySelector(".instrument-status output").textContent === "C4");
    if (shared) {
      assert.deepEqual(await stable.boundingBox(), beforeNote, "keep the checkbox still during Hold");
      await stable.tap();
      assert.equal(await stable.isChecked(), true);
    }
    const songPosition = await position();
    await instrument.getByRole("button", { name: "楽器の演奏を停止" }).tap();
    await instrument.locator(".piano-key.is-active").waitFor({ state: "hidden" });
    assert.equal(await instrument.locator(".hold").getAttribute("aria-pressed"), "false");
    await page.waitForFunction(async (pos) => await window.positionSeconds() > pos, songPosition);
    assert.equal((await state()).loadedPath, full);
    assert.equal((await state()).isPlaying, true);
    await page.locator(".transport .stop").tap();
    await page.waitForFunction(() => !window.getPlayerState().isPlaying);
    assert.deepEqual(errors, []);
    return { versions: [short, full], paused, errors };
  } finally {
    await page.close();
  }
}
