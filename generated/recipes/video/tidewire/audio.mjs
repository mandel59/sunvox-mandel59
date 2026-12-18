// The supplied worker is sequential. Request exactly the next slice so
// only the host decides how far ahead to decode and when to pause.
export async function createAudio({ signal }) {
  async function bytes(file) {
    const response = await fetch(new URL(file, import.meta.url), { signal });
    if (!response.ok) throw Error(file);
    return new Uint8Array(await response.arrayBuffer());
  }
  const [binary, project] = await Promise.all([bytes("sunvox.wasm"), bytes("portal.sunvox")]);
  signal.throwIfAborted();
  const worker = new Worker(new URL("./sound-worker.js", import.meta.url));
  let pending, total, end = 0, failure;
  function dispose() {
    signal.removeEventListener("abort", dispose);
    worker.terminate();
    failure ??= signal.reason ?? new DOMException("Disposed", "AbortError");
    pending?.reject(failure);
    pending = null;
  }
  function fail(message) {
    failure = Error(message);
    dispose();
  }
  signal.addEventListener("abort", dispose, { once: true });
  worker.onerror = e => fail(e.message);
  worker.onmessage = ({ data }) => {
    if (data.kind === "ready") {
      total = data.total;
      return;
    }
    if (data.kind === "error") return fail(data.message);
    if (!pending || data.kind !== "block" || data.start !== end) return fail("Invalid worker response");
    const { start, frames, left, right, control } = data;
    end += frames;
    const features = { start: Math.round(start * 200 / 44100), values: Float32Array.from(control, n => n / 255) };
    pending.resolve({ start, frames, left, right, features });
    pending = null;
  };
  worker.postMessage({ kind: "init", binary, project }, [binary.buffer, project.buffer]);
  return {
    async next() {
      if (failure) throw failure;
      if (pending) throw Error("Concurrent audio request");
      if (end === total) return null;
      return new Promise((resolve, reject) => {
        pending = { resolve, reject };
        worker.postMessage({ kind: "until", frame: end + 1 });
      });
    },
    dispose
  };
}
