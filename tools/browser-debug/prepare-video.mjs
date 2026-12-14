// Only the local review build reads this folder. The main build never
// scans var/ for music, videos, supporting files or candidate edits.
import { review } from "../../video/catalog.mjs";
import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";

const sources = resolve(process.argv[2] ?? "var");
const output = resolve("var/video-preview/public/video-media");
const movie = join(sources, "tidewire-mv/portal/sunvox-continuous");
const doubleTake = review.find((video) => video.slug === "double-take");
const tide = join(output, "tidewire");
const take = join(output, "double-take");
if (!existsSync(resolve(doubleTake.project))) {
  throw new Error("Run npm run generated:build before preparing the video review");
}
const [html, adapter] = await Promise.all([
  readFile(join(movie, "player/index.html"), "utf8"), readFile("generated/recipes/video/tidewire/adapter.js", "utf8"),
]);
if (!html.includes("function audiblePosition()") || !html.includes("</body>")) {
  throw new Error("Expected a split TIDEWIRE SunVox player");
}
await Promise.all([mkdir(tide, { recursive: true }), mkdir(take, { recursive: true })]);
await Promise.all([
  ...["scene.wasm", "sound-worker.js", "sunvox.wasm", "portal.sunvox"].map((file) =>
    copyFile(join(movie, "player", file), join(tide, file))),
  writeFile(join(tide, "index.html"), html.replace("</body>", () => "<script>" + adapter + "</script></body>")),
  ...["index.html", ...doubleTake.files].map((file) =>
    copyFile(join("generated/recipes/video/double-take", file), join(take, file))),
]);

const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser = await chromium.launch({
  executablePath: process.env.TEST_BROWSER || (existsSync(edge) ? edge : undefined),
});
try {
  const page = await browser.newPage();
  const save = async (file, image) => {
    if (!image.startsWith("data:image/webp")) throw new Error("Poster capture failed");
    await writeFile(file, Buffer.from(image.split(",")[1], "base64"));
  };
  await page.goto(pathToFileURL(join(movie, "TIDEWIRE-SunVox.html")).href);
  await page.waitForFunction(() => ready || failed);
  for (const [file, time, width] of [["poster", 75.3, 1920], ["thumb", 5.1, 512]]) {
    await save(join(tide, file + ".webp"), await page.evaluate(([at, w]) => {
      if (failed) throw new Error("WebGL 2 unavailable");
      allocate(w, w * 9 / 16);
      paint(at);
      return art.toDataURL("image/webp", 0.88);
    }, [time, width]));
  }
  // Render the same WebGL scene and meter as the player without loading video.
  const staticFiles = new Map([
    ["/", [join(take, "index.html"), "text/html"]],
    ["/cover.jpg", [resolve("src/double-take.jpg"), "image/jpeg"]],
    ["/generated/music/double-take-15s.sunvox", [resolve("generated/music/double-take-15s.sunvox"), "application/octet-stream"]],
    ...["sunvox.wasm", "sunvox.js"].map((file) => {
      const name = "sunvox_lib/sunvox_lib/js/lib/" + file;
      return ["/" + name, [resolve(name), file.endsWith(".wasm") ? "application/wasm" : "text/javascript"]];
    }),
    ...doubleTake.files.map((file) => ["/" + file, [join(take, file), "text/javascript"]]),
  ]);
  await page.route("http://media.test/**", (route) => {
    const entry = staticFiles.get(new URL(route.request().url()).pathname);
    if (!entry) return route.fulfill({ status: 404 });
    return route.fulfill({ path: entry[0], contentType: entry[1] });
  });
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => { if (m.type() === "error") console.error(m.text()); });
  await page.goto("http://media.test/?surface");
  await page.waitForFunction(() => window.movie);
  const { poster, backdrop } = await page.evaluate(async () => {
    const movie = window.movie;
    if (movie.read().error) throw Error(movie.read().error);
    movie.volume(0);
    await movie.play();
    if (movie.read().error) throw Error(movie.read().error);
    movie.pause();
    movie.setQuality("1080");
    movie.seek(1.3);
    const art = document.querySelector("#art");
    const poster = art.toDataURL("image/webp", 0.93);
    // Bake the overscanned blur once. A live filtered layer can disappear on fullscreen exit.
    const bg = document.createElement("canvas");
    bg.width = 180;
    bg.height = 320;
    const ctx = bg.getContext("2d");
    ctx.fillStyle = "#080710";
    ctx.fillRect(0, 0, bg.width, bg.height);
    ctx.globalAlpha = 0.87;
    ctx.filter = "blur(13px) brightness(42%)";
    ctx.drawImage(art, -18, -32, 216, 384);
    const backdrop = bg.toDataURL("image/webp", 1);
    movie.dispose();
    return { poster, backdrop };
  });
  await Promise.all([
    save(join(take, "poster.webp"), poster),
    save(join(take, "backdrop.webp"), backdrop),
  ]);
  await save(join(take, "thumb.webp"), await page.evaluate(async () => {
    const cover = new Image();
    cover.src = "/cover.jpg";
    await cover.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 288;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(cover, 0, cover.naturalHeight * 0.42,
      cover.naturalWidth, cover.naturalWidth * 9 / 16, 0, 0, 512, 288);
    return canvas.toDataURL("image/webp", 0.95);
  }));
  console.log("Local review assets ready in", output);
} finally {
  await browser.close();
}
