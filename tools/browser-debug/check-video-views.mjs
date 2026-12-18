import assert from "node:assert/strict";

// Check the actual iframe and parent controls together. No audio is saved.
export async function checkVideoViews(page, site, shot) {
  const paths = [];
  const record = request => paths.push(new URL(request.url()).pathname);
  page.on("request", record);
  const requests = file => paths.filter(p => p.endsWith("/" + file)).length;
  const film = site + "/video/double-take/";
  const button = name => page.getByRole("button", { name, exact: true });
  const pause = async () => {
    // Chapter selection and slow frames can leave the transport auto-hidden.
    await page.locator(".surface").hover();
    await button("一時停止").click();
  };
  const selected = name => page.getByRole("button", { name, exact: true, pressed: true }).waitFor();
  const state = () => page.evaluate(() => document.querySelector("iframe").contentWindow.movie.read());
  const frame = page.frameLocator("iframe").locator("#art");
  await page.setViewportSize({ width: 1280, height: 840 });
  await page.goto(film + "?t=3.52");
  await selected("2D");
  assert.equal(await page.getByLabel("目次", { exact: true }).count(), 0);
  assert.equal(requests("flat.mjs"), 1);
  assert.equal(requests("cats.mjs"), 0);
  assert.equal(requests("audio.mjs"), 0);
  const still = async () => frame.evaluate(canvas => {
    const { time } = window.movie.read();
    window.movie.seek(time);
    if (canvas.getContext("webgl2").getError()) throw Error("WebGL failure");
    return canvas.toDataURL();
  });
  const flat = await still();
  await button("3D").click();
  await selected("3D");
  assert.equal((await state()).time, 3.52);
  assert.equal(new URL(page.url()).searchParams.get("view"), "cats");
  const stage = await still();
  assert.ok(stage.length > 2000 && stage !== flat);
  await shot("double-take-stage");
  await button("2D").click();
  await selected("2D");
  assert.ok(await still() === flat);
  assert.equal(requests("sound-worker.js"), 0);
  await frame.evaluate(() => {
    window.audioStarts = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function(...args) {
      window.audioStarts++;
      return start.apply(this, args);
    };
  });
  await button("再生").click();
  await page.waitForFunction(() => document.querySelector("iframe").contentWindow.movie.read().time > 3.6);
  const before = await state();
  await button("3D").click();
  await selected("3D");
  const after = await state();
  assert.ok(after.playing && after.time >= before.time && !after.waiting);
  await pause();
  assert.equal(await frame.evaluate(() => window.audioStarts), 1);
  assert.equal(requests("film.json"), 1);
  assert.equal(requests("sound-worker.js"), 1);
  paths.length = 0;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(film + "?view=cats&t=7.5");
  await selected("3D");
  assert.equal((await state()).time, 7.5);
  assert.equal(requests("cats.mjs"), 1);
  assert.equal(requests("flat.mjs"), 0);
  assert.equal(requests("audio.mjs"), 0);
  assert.equal(await page.locator(".poster").count(), 0);
  await shot("double-take-stage-mobile");
  await button("2D").click();
  await selected("2D");
  assert.equal((await state()).time, 7.5);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("Double Take flat/stage lazy loading, stills, direct URL and uninterrupted clock OK");

  paths.length = 0;
  await page.setViewportSize({ width: 1280, height: 840 });
  const tide = site + "/video/tidewire/";
  await page.goto(tide + "?view=ride&t=75.3");
  await selected("3D");
  assert.equal(requests("ride.mjs"), 1);
  assert.equal(requests("scene.wasm"), 0);
  assert.equal(requests("audio.mjs"), 0);
  assert.equal(await page.locator(".chapters button").count(), 13);
  const front = await still();
  await shot("tidewire-world");
  const box = await page.locator(".tap.world").boundingBox();
  const x = box.x + box.width * .65, y = box.y + box.height * .4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 220, y + 40, { steps: 3 });
  await page.mouse.up();
  assert.ok(await still() !== front, "a drag must turn the paused 3D view");
  assert.equal((await state()).playing, false);
  await button("正面に戻す").click();
  assert.ok(await still() === front);
  await button("2D").click();
  await selected("2D");
  assert.equal((await state()).time, 75.3);
  assert.equal(requests("scene.wasm"), 1);
  assert.equal(requests("sound-worker.js"), 0);
  assert.equal(await page.locator(".chapters button").count(), 13);
  assert.ok(await still() !== front);
  await page.goto(tide + "?view=ride");
  await selected("3D");
  const preview = await frame.evaluate(canvas => {
    window.movie.look();
    return canvas.toDataURL();
  });
  assert.ok(preview === front, "show the poster shot before play without moving the clock");
  assert.equal((await state()).time, 0);
  assert.equal(requests("sound-worker.js"), 0);
  // Switching indexes only changes the visible list, current item and markers.
  const picker = page.getByRole("combobox", { name: "目次" });
  const checkIndex = async (set, chapter, count) => {
    assert.equal(await picker.inputValue(), set);
    await page.locator(".chapters [aria-current]").filter({ hasText: chapter }).waitFor();
    assert.equal(await page.locator(".chapters button").count(), count);
    assert.equal(await page.locator(".progress-track i").count(), count - 1);
    assert.equal((await state()).time, 70);
    assert.equal((await state()).playing, false);
  };
  await page.goto(tide + "?t=70");
  await selected("2D");
  await checkIndex("scenes", "クジラの跳躍", 13);
  const sceneTimes = () => page.locator(".chapters time").allTextContents();
  const flatTimes = await sceneTimes();
  assert.deepEqual(flatTimes.slice(5, 9), ["0:40", "0:44", "1:08", "1:20"]);
  assert.equal(flatTimes.at(-1), "1:48");
  assert.equal(await button("回転する鉄橋 0:40").count(), 1);
  await picker.selectOption({ label: "楽曲の構成" });
  await checkIndex("music", "Shore", 14);
  await button("3D").click();
  await selected("3D");
  await checkIndex("music", "Shore", 14);
  await shot("tidewire-music-index");
  await picker.selectOption({ label: "沿線の風景" });
  await checkIndex("scenes", "クジラの跳躍", 13);
  assert.deepEqual(await sceneTimes(), flatTimes);
  assert.equal(await button("光の鉄骨 0:40").count(), 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await picker.selectOption("music");
  await checkIndex("music", "Shore", 14);
  await page.locator(".chapters button").filter({ hasText: "Tunnel" }).click();
  assert.equal((await state()).time, 48);
  assert.equal(requests("sound-worker.js"), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1280, height: 840 });
  // A live cut boundary must repaint even with no audio worker and a paused clock.
  await page.goto(tide + "?view=ride&t=68");
  await selected("3D");
  const cut = await still();
  const open = () => button("再生設定").click();
  await open();
  assert.equal(await button("次の切替を再生").count(), 0);
  const blocked = await page.evaluate(() => document.querySelector("iframe").contentWindow.movie.control({
    type: "invoke", track: "ride", action: "preview-transition",
  }));
  assert.equal(blocked.status, "rejected");
  assert.equal((await state()).time, 68);
  await button("星の絞り").click();
  await selected("星の絞り");
  const iris = await still();
  assert.ok(iris !== cut);
  assert.equal((await state()).time, 68);
  assert.equal((await state()).playing, false);
  assert.equal(new URL(page.url()).searchParams.get("choice.transition"), "iris");
  await shot("tidewire-settings");
  await page.keyboard.press("Escape");
  await button("2D").click();
  await selected("2D");
  assert.equal(await button("再生設定").count(), 0);
  assert.equal(new URL(page.url()).searchParams.has("choice.transition"), false);
  await button("3D").click();
  await selected("3D");
  assert.ok(await still() === iris);
  await page.reload();
  await selected("3D");
  assert.equal((await state()).choices.transition, "iris");
  assert.equal(requests("sound-worker.js"), 0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(tide + "?view=ride&t=68&choice.transition=iris&review=1");
  await selected("3D");
  assert.equal(new URL(page.url()).searchParams.has("review"), false);
  await button("2D").click();
  await selected("2D");
  assert.equal(await button("再生設定").count(), 0);
  await button("3D").click();
  await selected("3D");
  await open();
  await selected("星の絞り");
  await shot("tidewire-settings-mobile");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button("次の切替を再生").click();
  assert.ok((await state()).time >= 78.4);
  await open();
  await button("次の切替を再生").click();
  assert.ok((await state()).time >= 86.4, "repeating preview must advance even while buffering");
  await page.waitForFunction(() => {
    const s = document.querySelector("iframe").contentWindow.movie.read();
    return s.playing && !s.waiting && s.time > 86.4;
  });
  await pause();
  await page.setViewportSize({ width: 1280, height: 840 });
  paths.length = 0;
  await page.goto(tide);
  await selected("2D");
  paths.length = 0;
  await button("再生").click();
  await page.waitForFunction(() => document.querySelector("iframe").contentWindow.movie.read().time > .15);
  const started = await state();
  assert.ok(started.buffered >= 1.28 && started.buffered < started.time + 7.3);
  await button("3D").click();
  await selected("3D");
  const moving = await state();
  assert.ok(moving.playing && !moving.waiting && moving.time >= started.time);
  assert.ok(moving.buffered >= started.buffered);
  await picker.selectOption("music");
  const listening = await state();
  assert.ok(listening.playing && listening.time >= moving.time && listening.time < 8);
  await picker.selectOption("scenes");
  await pause();
  await page.locator(".chapters button").nth(6).click();
  await page.waitForFunction(() => document.querySelector("iframe").contentWindow.movie.read().time === 45);
  await button("2D").click();
  await selected("2D");
  assert.equal((await state()).time, 45);
  assert.equal(requests("sound-worker.js"), 1);
  assert.equal(requests("portal.sunvox"), 1);
  console.log("Tidewire flat/world, lazy WASM, look, chapter edit and bounded shared playback OK");
  // Use another action resolver with the original renderer.
  // Exercise the menu path, track IDs differing from source IDs, and a
  // different chapter offset. This fixture is never packaged.
  const route = "**/video-media/tidewire/film.json";
  const substitute = async request => {
    const response = await request.fetch(), data = await response.json();
    const group = data.controls.groups[0];
    group.quick = false;
    group.id = "camera";
    const track = group.tracks[1];
    track.id = "pan";
    track.label = "見晴らし";
    const [scenes] = data.controls.chapterSets;
    data.controls.chapterSets = [scenes];
    scenes.label = "区間";
    scenes.variants[1].track = track.id;
    scenes.variants[1].pausedOffset = .25;
    // A public preview remains available to viewers, including if it is the only one.
    track.actions = [{ ...track.reviewActions[0], relatedTo: "grain", label: "見本を再生" }];
    delete track.reviewActions;
    track.actions.push({ id: "restore", label: "粒子を戻す", role: "restore" });
    track.choices = [
      { id: "grain", label: "粒子", group: "appearance", default: "fine",
        values: [{ id: "fine", label: "細かい" }, { id: "coarse", label: "粗い" }] },
      { id: "tint", label: "色味", group: "other", default: "a",
        values: [..."abcde"].map(id => ({ id, label: id.toUpperCase() })) },
    ];
    await request.fulfill({ response, json: data });
  };
  const entry = "**/video-media/tidewire/ride.mjs";
  const alternate = r => r.fulfill({ contentType: "text/javascript", body: `
    export { createRenderer } from "./ride.mjs?original";
    export function resolveAction(id, state) {
      if (id === "restore") return [{ type: "set", choice: "grain", value: "fine" }];
      return [{ type: "seek", position: state.clock.position + 3, play: true }];
    }
  ` });
  await page.route(entry, alternate);
  await page.route(route, substitute);
  try {
    await page.goto(tide + "?t=44");
    await open();
    await button("見晴らし").click();
    // Both views have the same chapter heading. Wait for the new view to
    // mount its controls before opening the settings dialog again.
    await page.locator(".tap.world").waitFor();
    await page.locator(".chapters h2").filter({ hasText: "区間" }).waitFor();
    assert.equal(await picker.count(), 0, "a single index needs no picker");
    await open();
    await button("粗い").click();
    await selected("粗い");
    await page.getByLabel("色味", { exact: true }).selectOption("e");
    await page.waitForFunction(() => document.querySelector("iframe").contentWindow.movie.read().choices.tint === "e");
    assert.equal(await button("見本を再生").count(), 1);
    assert.equal(await button("フェード").count(), 0);
    await page.keyboard.press("Escape");
    await page.locator(".chapters button").nth(6).click();
    assert.equal((await state()).time, 44.25);
    assert.deepEqual((await state()).choices, { grain: "coarse", tint: "e" });
    await open();
    await button("粒子を戻す").click();
    await selected("細かい");
    assert.equal((await state()).time, 44.25);
    assert.equal((await state()).playing, false);
    assert.equal(new URL(page.url()).searchParams.get("choice.grain"), null);
    assert.equal(new URL(page.url()).searchParams.get("choice.tint"), "e");
    await button("見本を再生").click();
    const after = await state();
    assert.ok(after.playing && after.time >= 47.25 && after.time < 49);
    await pause();
  } finally {
    await page.unroute(route, substitute);
    await page.unroute(entry, alternate);
  }
  console.log("Settings, chapter preview, mobile, deep link and alternate control declarations OK");
  page.off("request", record);
  await checkWorkSwitches(page, site);
}

async function checkWorkSwitches(page, site) {
  const workers = [];
  const observe = worker => workers.push(new URL(worker.url()).pathname);
  const item = slug => page.locator(`.playlist a[href="/video/${slug}/"]`);
  const playing = slug => page.waitForFunction(id => {
    const frame = document.querySelector(".surface iframe")?.contentWindow;
    const state = frame?.movie?.read();
    return frame?.location.pathname === "/video-media/" + id + "/" &&
      state?.playing && !state.waiting && state.time > .35;
  }, slug);
  await page.goto(site + "/video/double-take/");
  await page.waitForFunction(() => document.querySelector("iframe")?.contentWindow.movie?.read().ready);
  page.on("worker", observe);
  try {
    await page.locator(".surface .tap").click();
    await playing("double-take");
    // Hold one manifest until its owner is detached. Observe the actual
    // fetch signal even when the browser cancels before a network response.
    await page.evaluate(() => {
      const original = window.fetch;
      window.fetch = (url, options) => {
        if (!String(url).endsWith("/tidewire/film.json")) return original(url, options);
        window.fetch = original;
        window.pendingFilm = options.signal;
        return new Promise((_, reject) => options.signal.addEventListener("abort",
          () => reject(options.signal.reason), { once: true }));
      };
    });
    await item("tidewire").click();
    await page.waitForFunction(() => !!window.pendingFilm);
    await item("double-take").click();
    assert.ok(await page.evaluate(() => window.pendingFilm.aborted));
    await playing("double-take");
    assert.equal(workers.length, 1, "obsolete selection must not open another worker");
    for (const slug of ["tidewire", "double-take", "tidewire"]) {
      await item(slug).click();
      await playing(slug);
    }
    assert.deepEqual(workers, ["/video-media/double-take/sound-worker.js", "/video-media/tidewire/sound-worker.js"]);
    console.log("Cancelled selection, complete PCM and sequential prefix reuse OK");
  } finally {
    page.off("worker", observe);
  }
}
