export const vrPath = "/video/vr/";

export function supportsTheater(video) {
  return video.kind === "sunvox" && Boolean(video.scene);
}

export function videoPath(video) {
  return "/video/" + video.slug + "/";
}

export function writeChoices(params, controls) {
  for (const key of [...params.keys()]) {
    if (key.startsWith("choice.")) params.delete(key);
  }
  for (const option of controls?.settings ?? []) {
    if (option.selected !== option.default) params.set("choice." + option.id, option.selected);
  }
}

// Rebuild links from the active work. Session flags and headset settings stay local.
export function playbackPath(video, { theater = false, view, time, controls } = {}) {
  const params = new URLSearchParams();
  if (theater) params.set("film", video.slug);
  if (view) params.set("view", view);
  if (Number.isFinite(time) && time > 0) {
    params.set("t", String(Math.round(Math.min(time, video.duration) * 1000) / 1000));
  }
  writeChoices(params, controls);
  return (theater ? vrPath : videoPath(video)) + (params.size ? "?" + params : "");
}

export function matchVideo(path, videos) {
  const directory = path.replace(/\/index\.html$/, "/");
  const normalized = directory.endsWith("/") ? directory : directory + "/";
  if (normalized === "/video/") return videos[0];
  return videos.find((item) => videoPath(item) === normalized);
}

// Consume the launch option once, before reading the first route. A reload,
// copied address or playlist link starts a normal viewing session.
export function takeSessionMode(location, history) {
  const url = new URL(location.href);
  const values = url.searchParams.getAll("review");
  if (!values.length) return "view";
  url.searchParams.delete("review");
  history.replaceState(history.state, "", url);
  return values.length === 1 && values[0] === "1" ? "review" : "view";
}

export function startTime(search, duration) {
  const time = Number(new URLSearchParams(search).get("t"));
  return Number.isFinite(time) ? Math.min(duration, Math.max(0, time)) : 0;
}

export function clock(seconds) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

// A repeated index keeps the current decoder, including in a one-item list.
export function nextVideoIndex(index, count, repeat, auto) {
  if (!count) return null;
  if (repeat === "one") return index;
  if (repeat === "all") return (index + 1) % count;
  return auto && index + 1 < count ? index + 1 : null;
}

export function mediaPath(video) {
  return "/video-media/" + video.slug + "/";
}
