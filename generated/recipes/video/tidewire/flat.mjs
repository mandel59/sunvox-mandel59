import { createPicture } from "./picture.mjs";
import { titleCells } from "./title.mjs";
import { fragment } from "./print.mjs";

export async function createRenderer({ gl, signal }) {
  const response = await fetch(new URL("./scene.wasm", import.meta.url), { signal });
  if (!response.ok) throw Error("Missing scene.wasm");
  const module = await WebAssembly.compileStreaming(response);
  signal.throwIfAborted();
  const picture = createPicture(gl, module, titleCells, fragment);
  let seconds, levels;
  return {
    prepare({ time, features }) {
      seconds = Math.min(6959, Math.floor(time * 60 + .00001)) / 60;
      levels = features.values;
    },
    draw(view, target) { picture.paint(seconds, levels, target); },
    dispose: picture.dispose,
  };
}
