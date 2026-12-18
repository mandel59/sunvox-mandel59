// Adapt the existing 15-second release worker. No playback clock lives here.
export async function createAudio({ signal }) {
  signal.throwIfAborted();
  const worker = new Worker(new URL("./sound-worker.js", import.meta.url));
  let rejectPending, consumed = false;
  function dispose() {
    worker.terminate();
    signal.removeEventListener("abort", dispose);
    rejectPending?.(signal.reason ?? new DOMException("Disposed", "AbortError"));
    rejectPending = null;
  }
  signal.addEventListener("abort", dispose, { once: true });
  const result = new Promise((resolve, reject) => {
    rejectPending = reject;
    worker.onerror = e => reject(Error(e.message));
    worker.onmessage = ({ data }) => {
      if (data.error) return reject(Error(data.error));
      const { pcm, rate, levels } = data;
      if (rate !== 48000 || pcm?.length !== 2 * 15 * rate || levels?.length !== 450)
        return reject(Error("Invalid Double Take audio"));
      const frames = pcm.length / 2;
      const left = new Float32Array(frames), right = new Float32Array(frames);
      for (let i = 0; i < frames; i++) {
        left[i] = pcm[2*i];
        right[i] = pcm[2*i+1];
      }
      resolve({ start: 0, frames, left, right, features: { start: 0, values: levels } });
    };
  });
  return {
    async next() {
      if (consumed) return null;
      consumed = true;
      return result;
    },
    dispose
  };
}
