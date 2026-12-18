import { renderer } from "./graphics.js";
import { acquireAtlas } from "./atlas.js";
import { scene } from "./scene.js";

export async function createRenderer({ gl, signal }) {
  signal.throwIfAborted();
  const batch = renderer(gl, acquireAtlas(gl, gl.LINEAR_MIPMAP_LINEAR));
  const compose = scene(batch);
  return {
    prepare({ time, features }) {
      compose(Math.min(899, Math.floor(time * 60 + .00001)) / 60, features.values);
    },
    draw(view, target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
      gl.viewport(...target.viewport);
      batch.draw();
    },
    dispose: batch.dispose
  };
}
