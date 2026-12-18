import { copySceneFile } from "../shared/package.mjs";
import { readFile, writeFile } from "node:fs/promises";
import posterPaths from "../lettering/double-take.json" with { type: "json" };
import { join, resolve } from "node:path";

export async function prepare({ video, output, page, save }) {
  await Promise.all(["index.html", ...video.files].map(async (file) => {
    if (file === "cats.webp") return; // rendered below
    if (file !== "atlas.js") return copySceneFile(import.meta.dirname, file, output);
    const to = join(output, file);
    const atlas = await readFile(join(import.meta.dirname, file), "utf8");
    await writeFile(to, "const posterPaths=" + JSON.stringify(posterPaths) + ";\n" + atlas);
  }));

  // Render the same WebGL scene and meter as the player without loading video.
  const staticFiles = new Map([
    ["/", [join(output, "index.html"), "text/html"]],
    ["/cover.jpg", [resolve("src/double-take.jpg"), "image/jpeg"]],
    ["/" + video.project, [resolve(video.project), "application/octet-stream"]],
    ...["sunvox.wasm", "sunvox.js"].map((file) => {
      const name = "sunvox_lib/sunvox_lib/js/lib/" + file;
      return ["/" + name, [resolve(name), file.endsWith(".wasm") ? "application/wasm" : "text/javascript"]];
    }),
    ...video.files.map((file) => ["/" + file, [join(output, file), file.endsWith(".json") ? "application/json" : "text/javascript"]]),
  ]);
  await page.route("http://media.test/**", (route) => {
    const entry = staticFiles.get(new URL(route.request().url()).pathname);
    if (!entry) return route.fulfill({ status: 404 });
    return route.fulfill({ path: entry[0], contentType: entry[1] });
  });
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => { if (m.type() === "error") console.error(m.text()); });
  await page.goto("http://media.test/?surface");
  await page.waitForFunction(() => window.movie?.read().ready || window.movie?.read().error);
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

    return { poster, backdrop };
  });
  const stage = await page.evaluate(async () => {
    await window.movie.setView("cats");
    window.movie.seek(.23);
    const art = document.querySelector("#art");
    const thumb = document.createElement("canvas");
    thumb.width = 512;
    thumb.height = 288;
    thumb.getContext("2d").drawImage(art, 0, 800, art.width, art.width * 9/16, 0, 0, 512, 288);
    window.movie.dispose();
    return thumb.toDataURL("image/webp", .95);
  });
  await Promise.all([
    save(join(output, "cats.webp"), stage),
    save(join(output, "poster.webp"), poster),
    save(join(output, "backdrop.webp"), backdrop),
  ]);
  await save(join(output, "thumb.webp"), await page.evaluate(async () => {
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
}
