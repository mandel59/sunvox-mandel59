// The 15 s release uses pass two of the unmodified looping project.
// Process whole 128-frame callbacks, including the boundary between passes.
const RATE = 48000, FRAMES = 15 * RATE, BLOCK = 128;
const library = "/sunvox_lib/sunvox_lib/js/lib/";
importScripts(library + "sunvox.js");

function check(value, name) {
  if (value < 0) throw new Error("SunVox " + name + " failed (" + value + ")");
}
async function fetchBytes(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("Missing " + url);
  return new Uint8Array(await r.arrayBuffer());
}

async function render() {
  const [sv, song] = await Promise.all([
    fetchBytes(library + "sunvox.wasm").then((binary) => SunVoxLib({ wasmBinary: binary })),
    fetchBytes("/generated/music/double-take-15s.sunvox"),
  ]);
  // Offline, single threaded, float32 stereo, no debug console.
  check(sv._sv_init(0, RATE, 2, 1 | 2 | 8 | 16), "init");
  check(sv._sv_open_slot(0), "open");
  const data = sv._malloc(song.length);
  if (!data) throw new Error("Out of memory");
  sv.HEAPU8.set(song, data);
  check(sv._sv_load_from_memory(0, data, song.length), "load");
  sv._free(data);
  if (sv._sv_get_song_length_frames(0) !== FRAMES || sv._sv_get_sample_rate() !== RATE) {
    throw new Error("Expected DOUBLE TAKE, 15 s at 48 kHz");
  }
  check(sv._sv_set_autostop(0, 0), "loop");
  check(sv._sv_volume(0, 256), "volume");
  check(sv._sv_play_from_beginning(0), "start");
  const ptr = sv._malloc(BLOCK * 8);
  if (!ptr) throw new Error("Out of memory");
  const pcm = new Float32Array(2 * FRAMES);
  const origin = sv._sv_get_ticks(), ticks = sv._sv_get_ticks_per_second();
  for (let frame = 0; frame < FRAMES * 2; frame += BLOCK) {
    check(sv._sv_audio_callback(ptr, BLOCK, 0, origin + Math.floor(frame * ticks / RATE)), "callback");
    if (frame >= FRAMES) {
      const start = ptr >>> 2;
      pcm.set(sv.HEAPF32.subarray(start, start + BLOCK * 2), (frame - FRAMES) * 2);
    }
  }
  sv._free(ptr);
  sv._sv_stop(0);
  sv._sv_close_slot(0);
  sv._sv_deinit();

  // Match the motion poster's 30 Hz meter, sampling the left channel.
  const levels = new Float32Array(450);
  for (let i = 0; i < levels.length; i++) {
    let square = 0;
    for (let j = 0; j < 1600; j += 4) square += pcm[2 * (i * 1600 + j)] ** 2;
    levels[i] = Math.sqrt(square / 400);
  }
  postMessage({ pcm, levels, rate: RATE }, [pcm.buffer, levels.buffer]);
}

render().catch((e) => postMessage({ error: e.message })).finally(() => close());
