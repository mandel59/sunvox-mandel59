// Loaded after the trusted split TIDEWIRE runtime. Keep its rendering, audio
// clock, worker and seek logic. The parent owns the visible transport.
if (new URLSearchParams(location.search).has("surface")) {
  const style = document.createElement("style");
  style.textContent = "#cover,#transport,#status,#toast{display:none!important}";
  document.head.append(style);
  window.movie = {
    play: start, pause, seek, volume,
    setQuality(value) {
      quality.value = value;
      quality.dispatchEvent(new Event("change"));
    },
    read() {
      return {
        ready, playing: wanted, waiting: wanted && !active, time: audiblePosition(),
        ended: position >= total && !wanted, error: failed ? $("status").textContent : "",
        quality: quality.value,
      };
    },
    dispose() {
      pause();
      worker?.terminate();
      if (workerURL) URL.revokeObjectURL(workerURL);
      context?.close();
    },
  };
}
