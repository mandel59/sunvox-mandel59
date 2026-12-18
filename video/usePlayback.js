import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { keepScreenAwake } from "./screen-wake-lock.js";
import { seekPreview } from "./seek-preview.js";
import { writeChoices } from "./routes.js";
import { loadScene } from "./scene-runtime.mjs";
import { SceneSources } from "./scene-sources.mjs";

const sources = new SceneSources();

function filePlayer(node) {
  return {
    play: () => node.play(),
    pause: () => node.pause(),
    seek(at) { node.currentTime = at; },
    volume(value) { node.volume = value; node.muted = !value; },
    setLoop(enabled) { node.loop = enabled; },
    setQuality(value) { node.playbackRate = Number(value); },
    read() {
      return {
        ready: node.readyState >= 1,
        time: node.currentTime,
        playing: !node.paused && !node.ended,
        waiting: !node.paused && node.readyState < 3,
        ended: node.ended,
        error: node.error ? "動画を読み込めませんでした。" : "",
      };
    },
    dispose() { node.pause(); node.removeAttribute("src"); node.load(); },
  };
}

// A fresh keyed surface owns a single decoder. User actions can arrive while
// the iframe is booting, so keep the requested time and play intent until ready.
export function usePlayback({ video, start, view, sessionMode, autoplay, volume, loop, onEnd }) {
  const element = useRef(null);
  const driver = useRef(null);
  const intent = useRef({ time: start, playing: autoplay, level: volume, loop });
  const ended = useRef(onEnd);
  ended.current = onEnd;
  const [state, setState] = useState({
    time: start, playing: autoplay, waiting: autoplay, ready: false, ended: false, error: "",
  });
  const [message, setMessage] = useState("");
  const [opened, setOpened] = useState(start > 0);
  const [buffering, setBuffering] = useState(false);
  const [setting, setSetting] = useState(video.kind === "mp4" ? "1" : "auto");
  const [views, setViews] = useState([]);
  // Never navigate the iframe when a setting changes.
  const initialQuery = useRef(null);
  if (initialQuery.current === null) {
    const params = new URLSearchParams();
    if (view) params.set("view", view);
    if (sessionMode === "review") params.set("review", "1");
    for (const [key, value] of new URLSearchParams(location.search)) {
      if (key.startsWith("choice.")) params.set(key, value);
    }
    initialQuery.current = params.size ? "&" + params : "";
  }
  const [switching, setSwitching] = useState(false);
  const [retry, setRetry] = useState(0);
  const [dragging, setDragging] = useState(false);
  const preview = useRef(null);
  const waiting = !dragging && state.waiting;

  function play() {
    intent.current.playing = true;
    setMessage("");
    if (!driver.current || preview.current) {
      setState((s) => ({ ...s, playing: true, waiting: true }));
      return;
    }
    const owner = driver.current;
    Promise.resolve(owner.play()).catch(() => {
      if (owner !== driver.current || !intent.current.playing) return;
      intent.current.playing = false;
      setMessage("再生ボタンを押してください。");
    });
  }
  function pause() {
    intent.current.playing = false;
    sources.cancel();
    driver.current?.pause();
    setState((s) => ({ ...s, playing: false, waiting: false }));
  }
  function drawPosition(time) {
    intent.current.time = time;
    driver.current?.seek(time);
    setOpened(true);
  }
  function seek(at) {
    const time = Math.max(0, Math.min(video.duration, at));
    if (preview.current) preview.current.move(time);
    else drawPosition(time);
    setState((s) => ({ ...s, time }));
  }
  function beginDrag() {
    if (preview.current) return;
    // Silence the decoder without changing what the user wants to do on release.
    driver.current?.pause();
    preview.current = seekPreview(drawPosition);
    setDragging(true);
  }
  function finishDrag(time) {
    if (!preview.current) return;
    preview.current.finish(time);
    preview.current = null;
    setDragging(false);
    setState((s) => ({ ...s, time }));
    // At the very end let the normal repeat/playlist rules decide what follows.
    if (intent.current.playing && time < video.duration) play();
  }
  function reflect(next) {
    setState(next);
    const url = new URL(location.href);
    if (next.view === views[0]?.id) url.searchParams.delete("view");
    else url.searchParams.set("view", next.view);
    writeChoices(url.searchParams, next.controls);
    history.replaceState(history.state, "", url);
  }
  async function control(command) {
    const owner = driver.current;
    if (!owner || switching || preview.current) return;
    const result = await owner.control(command, state.revision);
    if (owner !== driver.current || !result) return;
    if (result.status === "rejected") {
      setMessage("映像の設定を更新できませんでした。");
      return;
    }
    const next = owner.read();
    setMessage("");
    if (command.type === "selectChapterSet") return setState(next);
    if (next.revision !== state.revision) reflect(next);
    else setState(next);
    if (next.playing !== state.playing || next.time !== state.time) {
      intent.current.time = next.time;
      intent.current.playing = next.playing;
      setOpened(true);
    }
  }
  async function changeView(id) {
    const owner = driver.current;
    if (!owner?.setView || switching || id === state.view) return;
    setMessage("");
    setSwitching(true);
    try {
      if (!await owner.setView(id) || owner !== driver.current) return;
      setOpened(true);
      reflect(owner.read());
    } catch {
      if (owner === driver.current) setMessage("映像を切り替えられませんでした。");
    } finally {
      if (owner === driver.current) setSwitching(false);
    }
  }
  function changeSetting(value) {
    setSetting(value);
    driver.current?.setQuality(value);
  }

  useLayoutEffect(() => {
    intent.current.loop = loop;
    driver.current?.setLoop?.(loop);
  }, [loop]);
  useEffect(() => {
    intent.current.level = volume;
    driver.current?.volume(volume);
  }, [volume]);
  useEffect(() => {
    if (state.playing && !state.waiting) return keepScreenAwake();
  }, [state.playing, state.waiting]);
  useEffect(() => {
    if (!waiting) { setBuffering(false); return; }
    const timer = setTimeout(() => setBuffering(true), 700);
    return () => clearTimeout(timer);
  }, [waiting]);

  useLayoutEffect(() => {
    const node = element.current;
    const first = performance.now();
    let timer, api = video.kind === "mp4" ? filePlayer(node) : null;
    // The iframe and the manifest can load in parallel. Keep the decoder
    // in this realm so switching a keyed surface does not destroy its PCM.
    const lifetime = new AbortController();
    if (!api && video.scene) {
      const scene = loadScene(new URL(video.scene, node.src), lifetime.signal);
      node.sceneHost = { scene, open: sources.open };
      node.addEventListener("scene-ready", refresh, { signal: lifetime.signal });
      scene.then(film => {
        if (!lifetime.signal.aborted && intent.current.playing) sources.prepare(film);
      }).catch(() => {}); // The frame reports manifest errors via movie.read().
    }
    let last;
    function fail(error) {
      sources.cancel();
      intent.current.playing = false;
      setState((s) => ({ ...s, playing: false, waiting: false, error }));
    }
    function sample() {
      if (!api || !driver.current) {
        if (performance.now() - first > 15000) return fail("動画を準備できませんでした。");
        if (!api) api = node.contentWindow?.movie;
      }
      if (api) {
        let next = api.read();
        if (next.error) return fail(next.error);
        if (next.ready && !driver.current) {
          driver.current = api;
          if (api.views) {
            setViews(api.views);
            if (next.view !== api.views[0].id) setOpened(true);
          }
          api.volume(intent.current.level);
          api.setQuality(setting);
          api.setLoop?.(intent.current.loop);
          if (intent.current.time > 0) api.seek(intent.current.time);
          if (intent.current.playing) play();
          next = api.read();
        }
        // The scrub pause must not replace the play intent or trigger end handling.
        if (next.ready && !preview.current) {
          // Only advance on a playing-to-ended transition. A paused seek to
          // the last frame must not start a loop or open the next item.
          const finished = next.ended && intent.current.playing;
          if (finished && intent.current.loop) {
            // Runtimes without native looping can replay their cached audio.
            api.seek(0);
            play();
            next = api.read();
          }
          if (next.time > 0 || (next.playing && !next.waiting)) setOpened(true);
          if (!last || Object.keys(next).some((key) => next[key] !== last[key])) {
            setState(next);
            if (next.quality) setSetting(next.quality);
            last = next;
          }
          intent.current.playing = next.playing;
          intent.current.time = next.time;
          if (finished && !intent.current.loop) ended.current();
        }
      }
      const interval = document.hidden && last ? 250 : !last || last.playing ? 40 : 90;
      timer = setTimeout(sample, interval);
    }
    function refresh() {
      clearTimeout(timer);
      sample();
    }
    sample();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      preview.current?.cancel();
      preview.current = null;
      driver.current = null;
      api?.dispose();
      lifetime.abort();
      sources.cancel();
      delete node.sceneHost;
    };
  }, [video, retry]);

  return {
    ...state, waiting, buffering, message, opened, element, retry,
    initialQuery: initialQuery.current, views, changeView, switching, control,
    chapters: state.controls ? (state.controls.chapterSet?.items ?? []) :
      video.chapters.map(([at, label]) => ({ at, label })),
    currentView: views.find(item => item.id === state.view),
    look: (dx, dy) => driver.current?.look?.(dx, dy),
    dragging, beginDrag, finishDrag, setting, changeSetting,
    toggle: () => intent.current.playing ? pause() : play(), seek, pause,
    reload() {
      setState((s) => ({ ...s, ready: false, error: "" }));
      setSwitching(false);
      setViews([]);
      setRetry((n) => n + 1);
    },
  };
}
