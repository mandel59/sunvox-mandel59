// Host for the ordinary video player's window.movie interface.
import { loadScene, sceneViews } from "./scene-runtime.mjs";
import { SceneControls } from "./scene-controls.mjs";
import { SceneAudio } from "./scene-audio.mjs";

const canvas = document.querySelector("#art");
const lifetime = new AbortController();
let scene, views, controls, audio, observer, animation;
const query = new URLSearchParams(location.search);
let viewId = query.get("view");
let ready = false, disposed = false, error = "", quality = "auto";
let yaw = 0, pitch = 0, frame = -1;
let lastSource = false, lastEpoch = -1;

function paint(force = false) {
  if (!ready || disposed) return;
  // A world can start on a black fade. Let the viewer look around the
  // poster shot before pressing play, without seeking or pulling audio.
  const poster = !audio.wanted && !audio.buffered && audio.epoch === 1;
  const time = poster && views.active.mode === "world" ? scene.film.posterTime ?? 0 : audio.time;
  const index = Math.min(scene.film.duration * 60 - 1, Math.floor(time * 60 + .00001));
  if (!force && frame === index) return;
  views.prepare(time, audio.epoch, controls.values);
  const view = views.active.mode === "flat" ? { kind: "flat" } : { kind: "preview", yaw, pitch };
  views.draw(view, { framebuffer: null, viewport: [0, 0, canvas.width, canvas.height] });
  frame = index;
}
async function setView(id) {
  const group = controls?.picture;
  const track = group?.tracks.find(item => item.source === id);
  if (!track || !ready || disposed) return false;
  const result = await controls.dispatch({ type: "select", group: group.id, tracks: [track.id] });
  if (result.status === "rejected" && result.reason === "failed") throw Error("View unavailable");
  return result.status !== "rejected";
}
async function activate(id) {
  if (!ready || disposed || !await views.select(id)) return false;
  controls.show(id);
  viewId = id;
  yaw = pitch = 0;
  resize();
  return true;
}
function resize() {
  if (!ready || disposed) return;
  const [w,h] = views.active.aspect;
  const width = quality === "auto"
    ? Math.max(1, Math.round(canvas.getBoundingClientRect().width * devicePixelRatio))
    : Math.round(Number(quality) * w / Math.min(w, h));
  const height = Math.max(1, Math.round(width * h / w));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  try {
    paint(true);
  } catch (e) {
    if (Math.min(width, height) <= 540) throw e;
    quality = "540";
    resize();
  }
}
function tick() {
  paint();
  if (audio.source) animation = requestAnimationFrame(tick);
}
function changed(message) {
  if (message) error = message;
  cancelAnimationFrame(animation);
  if (!ready || disposed || document.hidden) return;
  if (message || lastSource !== audio.source || lastEpoch !== audio.epoch) paint(true);
  lastEpoch = audio.epoch;
  lastSource = audio.source;
  if (audio.source) animation = requestAnimationFrame(tick);
}
function dispose() {
  disposed = true;
  cancelAnimationFrame(animation);
  lifetime.abort();
  views?.dispose();
  observer?.disconnect();
  audio?.dispose();
}
window.movie = {
  dispose, setView,
  control(command, revision) {
    if (ready && !disposed) return controls.dispatch(command, revision);
  },
  play() { if (ready && !disposed && !error) return audio.play(); },
  pause() { audio?.pause(); },
  seek(time) { audio?.seek(time); },
  get views() { return scene?.film.views; },
  look(dx, dy) {
    if (views?.active?.mode !== "world") return;
    yaw = dx == null ? 0 : yaw + dx;
    pitch = dy == null ? 0 : Math.min(89.9, Math.max(-89.9, pitch + dy));
    paint(true);
  },
  setLoop(value) { audio?.setLoop(value); },
  volume(value) { audio?.setVolume(value); },
  setQuality(value) { quality = value; resize(); },
  read() {
    const playing = audio?.wanted ?? false, time = audio?.time ?? 0;
    return {
      ready, playing, view: viewId, time, waiting: playing && !audio.source, quality, error,
      controls: controls?.ui, revision: controls?.revision, choices: controls?.values,
      ended: !playing && time === scene?.film.duration, buffered: audio?.buffered ?? 0,
    };
  },
};
async function boot() {
  try {
    const host = window.frameElement?.sceneHost;
    scene ??= await (host?.scene ?? loadScene(new URL("./film.json", import.meta.url), lifetime.signal));
    if (disposed) return;
    audio ??= new SceneAudio(scene, changed, .8, host?.open);
    if (!controls) {
      controls = new SceneControls(scene.film, audio, activate, query, viewId,
        query.get("review") === "1" ? "review" : "view");
      if (!scene.film.views.some(v => v.id === viewId)) viewId = controls.track.source;
      controls.subscribe(() => { if (views?.active?.id === viewId) paint(true); });
    }
    const gl = canvas.getContext("webgl2", { alpha: false, depth: true, antialias: scene.film.views.some(v => v.mode === "stage") });
    if (!gl) throw Error("WebGL 2 が必要です。");
    views = sceneViews(gl, scene, controls);
    if (!await views.select(viewId)) return;
    ready = true;
    resize();
    if (host) window.frameElement.dispatchEvent(new Event("scene-ready"));
  } catch (e) {
    if (disposed) return;
    console.error(e);
    ready = false;
    error = "映像を準備できませんでした。";
  }
}
canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  ready = false;
  views?.dispose();
  audio?.pause();
});
canvas.addEventListener("webglcontextrestored", boot);
observer = new ResizeObserver(resize);
observer.observe(canvas);
window.addEventListener("resize", resize);
document.addEventListener("visibilitychange", () => {
  lastEpoch = -1;
  changed();
});
boot();
