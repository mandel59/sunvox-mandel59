// One request per visible stretch of playback. Power-saving policies can
// deny or revoke the lock, so wait for the next play or return to the tab.
export function keepScreenAwake(page = document, wakeLock = navigator.wakeLock) {
  if (!wakeLock) return;
  let request;

  function release() {
    // A pause or tab switch can happen before the browser grants the lock.
    request?.then(lock => lock?.release()).catch(() => {});
    request = null;
  }
  function update() {
    if (page.visibilityState !== "visible") return release();
    request ??= wakeLock.request("screen").catch(() => null);
  }

  page.addEventListener("visibilitychange", update);
  update();
  return () => {
    page.removeEventListener("visibilitychange", update);
    release();
  };
}
