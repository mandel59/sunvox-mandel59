import { acceptBlock } from "./scene-runtime.mjs";

// One output clock per player. One monotonically decoded prefix per film,
// shared across all its views. No requestAnimationFrame dependency.
const lead = .7, ahead = 6;

export async function openSource(scene, signal) {
  const module = await import(new URL(scene.film.audio.entry, scene.url).href);
  signal.throwIfAborted();
  return module.createAudio({ signal });
}

export class SceneAudio {
  constructor(scene, change, volume = .8, open = openSource) {
    this.change = change;
    this.open = open;
    this.volume = volume;
    this.repeat = false;
    this.wanted = false;
    this.epoch = 0;
    this.cache = new WeakMap();
    this.nodes = new Set();
    this.use(scene);
  }

  use(scene) {
    if (this.scene === scene) return;
    const resume = this.wanted;
    this.stop();
    this.cancelReader();
    this.scene = scene;
    this.cursor = 0;
    this.epoch++;
    this.rate = scene.film.audio.sampleRate;
    this.length = Math.round(scene.film.duration * this.rate);
    this.track = this.cache.get(scene) ?? { chunks: [], end: 0 };
    if (resume) this.play();
  }

  get source() { return this.nodes.size > 0; }
  get buffered() { return this.track.end / this.rate; }
  get time() {
    if (!this.source) return this.cursor;
    const a = this.context, stamp = a.getOutputTimestamp?.();
    const dt = performance.now() - (stamp?.performanceTime ?? 0);
    const output = stamp?.performanceTime > 0 && dt < 250
      ? stamp.contextTime + dt / 1000 : a.currentTime - (a.outputLatency || 0);
    const at = Math.max(this.cursor, Math.min(output, a.currentTime) - this.origin);
    const duration = this.scene.film.duration;
    if (this.native && this.repeat && at >= duration) {
      const cycles = Math.floor(at / duration);
      this.origin += cycles * duration;
      this.cursor = 0;
      this.epoch++;
      return at % duration;
    }
    return Math.min(at, this.queued / this.rate);
  }

  unlock() {
    if (!this.context) {
      const a = this.context = new AudioContext({ latencyHint: "interactive" });
      this.gain = a.createGain();
      this.gain.gain.value = this.volume;
      this.gain.connect(a.destination);
      a.onstatechange = () => {
        if (a.state === "running") this.pump();
      };
    }
    return this.context.resume();
  }
  setVolume(value) {
    this.volume = Math.min(1, Math.max(0, value));
    if (this.gain) this.gain.gain.setTargetAtTime(this.volume, this.context.currentTime, .008);
    this.change();
  }
  setLoop(enabled) {
    if (this.repeat === enabled) return;
    if (this.source && this.native) {
      void this.time; // Rebase the native clock before disabling a loop.
      for (const node of this.nodes) node.loop = enabled;
    }
    this.repeat = enabled;
    this.change();
  }
  toggleLoop() { this.setLoop(!this.repeat); }

  async play() {
    if (this.wanted) return this.pending;
    if (this.cursor >= this.scene.film.duration) { this.cursor = 0; this.epoch++; }
    this.wanted = true;
    const started = this.pending = new Promise(resolve => { this.settled = resolve; });
    this.change();
    try {
      await this.unlock();
      if (this.pending === started) this.pump();
    } catch (e) {
      if (this.pending === started) this.fail(e);
    }
    return started;
  }
  stop() {
    this.cursor = this.time;
    this.pending = null;
    this.settled?.();
    this.settled = null;
    this.wanted = false;
    for (const node of this.nodes) {
      node.onended = null;
      node.stop();
      node.disconnect();
    }
    this.nodes.clear();
  }
  pause() { this.stop(); this.change(); }
  seek(seconds) {
    const resume = this.wanted;
    this.stop();
    this.epoch++;
    this.cursor = Math.max(0, Math.min(seconds, this.scene.film.duration));
    if (resume && this.cursor < this.scene.film.duration) this.play();
    else this.change();
  }

  cancelReader() {
    const reader = this.reader;
    this.reader = null;
    if (!reader) return;
    reader.abort.abort();
    reader.source?.dispose();
    if (this.track.end < this.length) {
      this.track = { chunks: [], end: 0 };
      const f = this.scene.features;
      if (f) { f.values.fill(0); f.available = 0; }
    }
  }
  dispose() {
    this.stop();
    this.cancelReader();
    this.context?.close();
  }
  fail(e) {
    this.stop();
    this.cancelReader();
    console.error(e);
    this.change("音声を開始できませんでした。");
  }

  // Start only after a short lead. Keep requesting blocks while needed.
  // A seek changes the target of the same sequential reader, even mid-pull.
  pump() {
    if (!this.wanted || this.context.state !== "running") return;
    this.schedule();
    if (this.track.end >= this.length || this.reader?.busy) return;
    const reader = this.reader ??= { abort: new AbortController() };
    reader.busy = true;
    this.fill(reader).catch(error => {
      if (reader === this.reader) this.fail(error);
    }).finally(() => { reader.busy = false; });
  }
  async fill(reader) {
    const { scene, track, rate } = this;
    if (!reader.source) {
      const source = await this.open(scene, reader.abort.signal);
      if (reader !== this.reader) { source.dispose(); return; }
      reader.source = source;
    }
    while (this.wanted && track.end < Math.min(this.length, Math.ceil((this.time + ahead) * rate))) {
      const block = await reader.source.next();
      if (reader !== this.reader) return;
      const end = acceptBlock(scene.film, track.end, block);
      const buffer = this.context.createBuffer(2, block.left.length, rate);
      buffer.copyToChannel(block.left, 0);
      buffer.copyToChannel(block.right, 1);
      const features = scene.features;
      if (features) {
        features.values.set(block.features.values, block.features.start * features.names.length);
        features.available = Math.round(end * features.rate / rate);
      }
      track.chunks.push({ start: track.end, end, buffer });
      track.end = end;
      this.schedule();
      if (end === this.length) {
        this.cache.set(scene, track);
        reader.source.dispose();
        this.reader = null;
        return;
      }
    }
  }

  // Schedule in integer sample frames on one epoch. Extra interpolation
  // samples from the worker must never overlap the next block.
  schedule() {
    if (!this.wanted) return;
    const { track, rate, context } = this;
    const starting = !this.source;
    if (starting) {
      if (track.end < Math.min(this.length, Math.ceil((this.cursor + lead) * rate))) return;
      this.queued = Math.min(this.length - 1, Math.round(this.cursor * rate));
      this.origin = Math.ceil((context.currentTime + .048) * context.sampleRate) / context.sampleRate - this.queued / rate;
      this.native = track.chunks.length === 1 && track.end === this.length;
    }
    const horizon = Math.ceil((this.time + ahead) * rate);
    for (const { start, end, buffer } of track.chunks) {
      if (end <= this.queued) continue;
      if (start >= horizon) break;
      const node = context.createBufferSource();
      node.buffer = buffer;
      node.loop = this.native && this.repeat;
      node.connect(this.gain);
      this.nodes.add(node);
      node.onended = () => {
        if (!this.nodes.delete(node)) return;
        node.disconnect();
        if (this.nodes.size === 0) {
          this.cursor = this.queued / rate;
          if (this.queued === this.length) {
            if (!this.repeat) { this.stop(); this.change(); return; }
            this.cursor = 0;
            this.epoch++;
          }
          this.change();
        }
        this.pump();
      };
      node.start(this.origin + this.queued / rate, (this.queued - start) / rate);
      if (!this.native) node.stop(this.origin + end / rate);
      this.queued = end;
    }
    if (starting && this.source) {
      this.settled?.();
      this.settled = null;
      this.change();
    }
  }
}
