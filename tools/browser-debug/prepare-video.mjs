// Only the local review build reads this folder. The main build never
// scans var/ for music, videos, supporting files or candidate edits.
import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";

const sources = resolve(process.argv[2] ?? "var");
const output = resolve("var/video-preview/public/video-media");
const movie = join(sources, "tidewire-mv/portal/sunvox-continuous");
const short = join(sources, "double-take/release/Double-Take-15s.mp4");
const tide = join(output, "tidewire");
const take = join(output, "double-take");
const [html, adapter] = await Promise.all([
  readFile(join(movie, "player/index.html"), "utf8"), readFile("video/tidewire-adapter.js", "utf8"),
]);
if (!html.includes("function audiblePosition()") || !html.includes("</body>")) {
  throw new Error("Expected a split TIDEWIRE SunVox player");
}
await Promise.all([mkdir(tide, { recursive: true }), mkdir(take, { recursive: true })]);
await Promise.all([
  ...["scene.wasm", "sound-worker.js", "sunvox.wasm", "portal.sunvox"].map((file) =>
    copyFile(join(movie, "player", file), join(tide, file))),
  writeFile(join(tide, "index.html"), html.replace("</body>", () => "<script>" + adapter + "</script></body>")),
  copyFile(short, join(take, "movie.mp4")),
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
  // Use one intercepted origin for canvas readback, including file:// sources.
  await page.route("http://media.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/clip.mp4") return route.fulfill({ path: short, contentType: "video/mp4" });
    if (path === "/cover.jpg") return route.fulfill({ path: resolve("src/double-take.jpg"), contentType: "image/jpeg" });
    return route.fulfill({ contentType: "text/html", body: '<video muted src="/clip.mp4"></video><img src="/cover.jpg">' });
  });
  await page.goto("http://media.test/");
  await save(join(take, "poster.webp"), await page.evaluate(async () => {
    const movie = document.querySelector("video");
    movie.muted = true;
    movie.pause();
    if (movie.readyState < 1) await new Promise((ok, fail) => { movie.onloadedmetadata = ok; movie.onerror = fail; });
    await new Promise((ok, fail) => { movie.onseeked = ok; movie.onerror = fail; movie.currentTime = 1.3; });
    const canvas = document.createElement("canvas");
    canvas.width = movie.videoWidth;
    canvas.height = movie.videoHeight;
    canvas.getContext("2d").drawImage(movie, 0, 0);
    return canvas.toDataURL("image/webp", 0.93);
  }));
  await save(join(take, "thumb.webp"), await page.evaluate(async () => {
    const cover = document.querySelector("img");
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
