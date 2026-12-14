import { execFileSync } from "node:child_process";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export async function prepare(context) {
  const { work } = context;
  const run = (script, ...args) => execFileSync(process.execPath,
    [join(import.meta.dirname, script), process.cwd(), ...args],
    { stdio: "inherit", windowsHide: true });
  run("portal-mix.mjs", work);
  run("web-mv/build.mjs", join(work, "TIDEWIRE-Portal.sunvox"), work);

  return packagePlayer(context);
}

// Visual reviews can package an existing, hash-checked Web build without remixing audio.
export async function packagePlayer({ video, output, work, page, save }) {
  const player = join(work, "player");
  const [html, adapter] = await Promise.all([
    readFile(join(player, "index.html"), "utf8"), readFile(join(import.meta.dirname, "adapter.js"), "utf8"),
  ]);
  if (!html.includes("function audiblePosition()") || !html.includes("</body>")) {
    throw new Error("Expected a split TIDEWIRE SunVox player");
  }
  await Promise.all([
    ...video.files.map((file) => copyFile(join(player, file), join(output, file))),
    writeFile(join(output, "index.html"), html.replace("</body>", () => "<script>" + adapter + "</script></body>")),
  ]);

  await page.goto(pathToFileURL(join(work, "TIDEWIRE-SunVox.html")).href);
  await page.waitForFunction(() => ready || failed);
  for (const [file, time, width] of [["poster", 75.3, 1920], ["thumb", 5.1, 512]]) {
    await save(join(output, file + ".webp"), await page.evaluate(([at, w]) => {
      if (failed) throw new Error("WebGL 2 unavailable");
      allocate(w, w * 9 / 16);
      paint(at);
      return art.toDataURL("image/webp", 0.88);
    }, [time, width]));
  }
}
