import { scene } from "./scene.js";

const canvas = document.querySelector("#art");
const duration = 15;
let draw, observer, worker, loading, audio, gain, buffer, source, startAt;
let levels = new Float32Array(450);
let ready = false, playing = false, disposed = false, error = "", quality = "auto";
let cursor = 0, level = .8, animation, frame = -1, looping = false;

// One continuous stereo buffer, so neither seeking nor replaying can introduce
// seams between individual SunVox callbacks. Decode only on the first play.
function prepare() {
  if (!loading) loading = new Promise((resolve, reject) => {
    worker = new Worker("./sound-worker.js");
    worker.onerror = (e) => reject(new Error(e.message));
    worker.onmessage = ({ data }) => {
      if (disposed) return;
      if (data.error) return reject(new Error(data.error));
      try {
        const { pcm, rate } = data;
        if (pcm.length !== duration * rate * 2) throw Error("Invalid audio length");
        buffer = new AudioBuffer({ length: pcm.length/2, numberOfChannels: 2, sampleRate: rate });
        const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
        for (let i=0; i<left.length; i++) {
          left[i] = pcm[i*2];
          right[i] = pcm[i*2+1];
        }
        levels = data.levels;
        paint(cursor, true);
        resolve();
      } catch (e) { reject(e); }
    };
  });
  return loading;
}
function paint(time, force=false) {
  if (!ready || disposed) return;
  const index = Math.min(duration*60-1, Math.floor(time*60 + .00001));
  if (force || frame !== index) draw(index/60, levels);
  frame = index;
}
function resize() {
  if (!ready || disposed) return;
  const width = quality === "auto"
    ? Math.max(1, Math.round(canvas.getBoundingClientRect().width * devicePixelRatio))
    : Number(quality);
  const height = Math.round(width * 16/9);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  paint(position(), true);
}
function position() {
  if (!source) return cursor;
  const stamp = audio.getOutputTimestamp?.();
  const now = performance.now();
  // Extrapolate between output blocks and cap at the render head.
  const at = stamp?.performanceTime > 0 && now-stamp.performanceTime < 250
    ? stamp.contextTime + (now-stamp.performanceTime)/1000
    : audio.currentTime - (audio.outputLatency || audio.baseLatency || 0);
  const time = cursor + Math.max(0, Math.min(at, audio.currentTime) - startAt);
  if (looping && time >= duration) {
    // Follow the same wrap as the native source. Rebase so turning repeat
    // off during any later pass plays that pass through to its end.
    startAt += Math.floor(time / duration) * duration - cursor;
    cursor = 0;
    return time % duration;
  }
  return Math.min(duration, time);
}
function stop() {
  cancelAnimationFrame(animation);
  if (source) {
    source.onended = null;
    source.stop();
    source.disconnect();
    source = null;
  }
}
function finish() {
  cursor = duration;
  playing = false;
  stop();
  if (!document.hidden) paint(cursor);
}
function tick() {
  const time = position();
  if (time >= duration) return finish();
  paint(time);
  animation = requestAnimationFrame(tick);
}
function schedule() {
  if (!playing || source || disposed || !buffer || audio.state !== "running") return;
  source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = looping;
  // Native playback can end while the browser has suspended animation.
  source.onended = finish;
  source.connect(gain);
  startAt = audio.currentTime + .018;
  source.start(startAt, cursor);
  if (!document.hidden) tick();
}
async function play() {
  if (!ready || playing || error || disposed) return;
  if (cursor >= duration) cursor = 0;
  playing = true;
  try {
    if (!audio) {
      audio = new AudioContext({ latencyHint: "interactive" });
      gain = audio.createGain();
      gain.gain.value = level;
      gain.connect(audio.destination);
      audio.onstatechange = () => { if (audio.state === "running") schedule(); };
    }
    await Promise.all([audio.resume(), prepare()]);
    schedule();
  } catch (e) { fail(e); }
}
function pause() {
  cursor = position();
  playing = false;
  stop();
  paint(cursor);
}
function seek(time) {
  stop();
  cursor = Math.max(0, Math.min(time, duration));
  paint(cursor,true);
  if (cursor === duration) playing = false;
  else schedule();
}
function fail(e) {
  if (disposed) return;
  console.error(e);
  stop();
  playing = false;
  error = "「二度見」を再生できませんでした。";
}
function dispose() {
  disposed = true;
  stop();
  worker?.terminate();
  observer?.disconnect();
  audio?.close();
}
window.movie = {
  play, pause, seek, dispose,
  setLoop(value) {
    if (source) {
      position();
      source.loop = value;
    }
    looping = value;
  },
  volume(value) {
    level = value;
    if (gain) gain.gain.setTargetAtTime(value, audio.currentTime, .008);
  },
  setQuality(value) { quality = value; resize(); },
  read() {
    return {
      ready, playing, time: position(), waiting: playing && !source, quality, error,
      ended: !playing && cursor === duration,
    };
  },
};
function boot() {
  try {
    draw = scene(canvas);
    ready = true;
    resize();
  } catch (e) { fail(e); }
}
canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  ready = false;
  pause();
});
canvas.addEventListener("webglcontextrestored", boot);
observer = new ResizeObserver(resize);
observer.observe(canvas);
window.addEventListener("resize", resize);
document.addEventListener("visibilitychange", () => {
  cancelAnimationFrame(animation);
  if (document.hidden) return;
  if (source) tick();
  else paint(cursor, true);
});
boot();
