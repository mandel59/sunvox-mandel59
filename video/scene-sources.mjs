import { acceptBlock } from "./scene-runtime.mjs";
import { openSource } from "./scene-audio.mjs";

// Page-owned audio sources. The clock and gain remain local to the player.
// One complete clip and one unfinished prefix at most. Only the latter
// needs a live decoder. Neither may pin an iframe or an AudioContext.
export class SceneSources {
  constructor(open = openSource, limit = 8 * 1024 * 1024) {
    this.factory = open;
    this.limit = limit;
  }

  cancel() {
    this.prepared?.dispose();
    this.prepared = null;
  }

  clear() {
    this.cancel();
    for (const slot of ["clip", "prefix"]) {
      this[slot]?.close();
      this[slot] = null;
    }
  }

  prepare(scene) {
    this.cancel();
    this.prepared = this.acquire(scene);
  }

  open = (scene, signal) => {
    signal.throwIfAborted();
    if (this.prepared?.scene !== scene) this.prepare(scene);
    const source = this.prepared;
    this.prepared = null;
    signal.addEventListener("abort", source.dispose, { once: true });
    return {
      next: source.next,
      dispose() {
        signal.removeEventListener("abort", source.dispose);
        source.dispose();
      },
    };
  };

  acquire(scene) {
    const key = JSON.stringify([scene.url.href, scene.film]);
    const slot = this.clip?.key === key ? "clip" : "prefix";
    let entry = this[slot];
    if (entry?.key === key) {
      clearTimeout(entry.timer);
      this[slot] = null;
    } else {
      entry = this.create(scene, key);
    }
    let offset = 0, pending = null, released = false;
    const pull = async () => {
      if (offset < entry.blocks.length) return entry.blocks[offset++];
      if (entry.done) return null;
      const source = await entry.source;
      entry.abort.signal.throwIfAborted();
      const block = await source.next();
      entry.abort.signal.throwIfAborted();
      entry.end = acceptBlock(scene.film, entry.end, block);
      entry.bytes += block.left.byteLength + block.right.byteLength + (block.features?.values.byteLength ?? 0);
      if (entry.bytes <= this.limit) entry.blocks.push(block);
      else entry.blocks.length = 0;
      offset++;
      if (entry.end === Math.round(scene.film.duration * scene.film.audio.sampleRate)) {
        entry.done = true;
        source.dispose();
        entry.source = null;
      }
      return block;
    };
    const next = () => {
      if (released) throw Error("Released audio source");
      if (pending) throw Error("Concurrent audio request");
      pending = pull().then(block => {
        pending = null;
        return block;
      });
      return pending;
    };
    // Start just the first block during visual setup. No AudioContext, no
    // scheduling, and no second pull until the clock actually requests it.
    let first = next();
    first.catch(() => {}); // An abandoned selection may never consume it.
    const dispose = () => {
      if (released) return;
      released = true;
      if (pending || !entry.blocks.length) return entry.close();
      const dest = entry.done ? "clip" : "prefix";
      this[dest]?.close();
      this[dest] = entry;
      if (!entry.done) entry.timer = setTimeout(() => {
        if (this.prefix === entry) {
          entry.close();
          this.prefix = null;
        }
      }, 30000);
    };
    return {
      scene, dispose,
      next() {
        if (!first) return next();
        const value = first;
        first = null;
        return value;
      },
    };
  }

  create(scene, key) {
    const abort = new AbortController();
    const entry = {
      key, abort, blocks: [], end: 0, bytes: 0,
      source: Promise.resolve(this.factory(scene, abort.signal)),
      close() {
        clearTimeout(entry.timer);
        abort.abort();
        entry.source?.then(source => source.dispose(), () => {});
      },
    };
    return entry;
  }
}
