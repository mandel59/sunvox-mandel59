import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import titleCells from "../lettering/tidewire.json" with { type: "json" };
import { titleArtwork } from "./title-artwork.mjs";
import { printShader } from "./web-mv/shader.mjs";
import { sectionMarkers } from "../../music-lib/tidewire.mjs";
import { tidewireControls } from "./controls.ts";
import { chapters, transitions } from "./journey.mjs";
import { copySceneFile } from "../shared/package.mjs";

export function filmFor(video) {
  const film = {
    version: 1, id: video.slug, title: video.title, duration: video.duration,
    poster: "poster.webp", posterTime: video.posterTime, thumbnail: "thumb.webp", kind: "scene",
    audio: {
      entry: "audio.mjs", sampleRate: 44100,
      features: { rate: 200, names: ["bass", "pluck", "hiss"] },
    },
    views: [
      { id: "flat", mode: "flat", entry: "flat.mjs", aspect: [16, 9], chapters: video.chapters },
      { id: "ride", mode: "world", entry: "ride.mjs", aspect: [16, 9], chapters,
        thumbnail: "ride.webp", route: "tidewire-3d", aliases: ["tidewire-360"],
        choices: { transition: Object.keys(transitions) } },
    ],
  };
  return { ...film, controls: tidewireControls(film, transitions, sectionMarkers) };
}

const inputs = ["portal.sunvox", "scene.wasm", "sunvox.wasm", "sound-worker.js"];

// For visual work without the native toolchain, reuse only the exact four
// inputs recorded in the manifest. Never copy a previous HTML or renderer.
async function reuseInputs(directory, output) {
  const record = JSON.parse(await readFile("generated/manifests/video/tidewire.json", "utf8"));
  await Promise.all(inputs.map(async name => {
    const bytes = await readFile(join(directory, name));
    const expected = record.assets.find(item => item.path === "video-media/tidewire/" + name);
    if (createHash("sha256").update(bytes).digest("hex") !== expected?.sha256) {
      throw Error("Tidewire input mismatch: " + name);
    }
    await writeFile(join(output, name), bytes);
  }));
}

export async function prepare({ work, video, output, page, save, ubuntuCi }) {
  if (process.env.TIDEWIRE_MEDIA) {
    await reuseInputs(process.env.TIDEWIRE_MEDIA, output);
  } else {
    const run = (script, ...args) => execFileSync(process.execPath,
      [join(import.meta.dirname, script), process.cwd(), ...args],
      { stdio: "inherit", windowsHide: true });
    run("portal-mix.mjs", work);
    run("web-mv/build.mjs", join(work, "TIDEWIRE-Portal.sunvox"), work, ...(ubuntuCi ? ["--ubuntu-ci"] : []));
    await Promise.all(inputs.map(file => copyFile(join(work, "player", file), join(output, file))));
  }

  const [shader, art] = await Promise.all([
    readFile(join(import.meta.dirname, "print.frag"), "utf8").then(printShader),
    readFile(join(output, "scene.wasm")).then(titleArtwork),
  ]);
  const sources = new Map([
    ["film.json", JSON.stringify(filmFor(video), null, 2)],
    ["print.mjs", "export const fragment=" + JSON.stringify(shader.trim()) + ";"],
    ["title.mjs", "export const titleCells=" + JSON.stringify(titleCells) + ";\nexport const titleArt=" + JSON.stringify(art) + ";"],
  ]);
  await Promise.all(["index.html", ...video.files].map(file => {
    if (inputs.includes(file) || file === "ride.webp") return;
    if (sources.has(file)) return writeFile(join(output, file), sources.get(file) + "\n");
    return copySceneFile(import.meta.dirname, file, output);
  }));

  // Capture the packaged renderers, including the monoscopic world preview.
  const types = { "index.html": "text/html", "film.json": "application/json", "scene.wasm": "application/wasm" };
  await page.route("http://media.test/**", route => {
    const name = new URL(route.request().url()).pathname.slice(1) || "index.html";
    if (name !== "index.html" && !video.files.includes(name)) return route.fulfill({ status: 404 });
    return route.fulfill({ path: join(output, name), contentType: types[name] ?? "text/javascript" });
  });
  page.on("pageerror", e => console.error(e.message));
  page.on("console", m => { if (m.type() === "error") console.error(m.text()); });
  await page.goto("http://media.test/?surface");
  await page.waitForFunction(() => window.movie?.read().ready || window.movie?.read().error);
  for (const [file, time, height] of [["poster", video.posterTime, 1080], ["thumb", 5.1, 288], ["ride", video.posterTime, 288]]) {
    await save(join(output, file + ".webp"), await page.evaluate(async ([name, at, quality]) => {
      const movie = window.movie;
      if (movie.read().error) throw Error(movie.read().error);
      movie.setQuality(String(quality));
      if (name === "ride") await movie.setView("ride");
      movie.seek(at);
      return document.querySelector("#art").toDataURL("image/webp", 0.88);
    }, [file, time, height]));
  }
  await page.evaluate(() => window.movie.dispose());
}
