import { useEffect, useLayoutEffect, useRef, useState } from "react";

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
export function usePlayback({ video, start, autoplay, volume, loop, onEnd }) {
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
  const [retry, setRetry] = useState(0);
  const [drag, setDrag] = useState(null);
  const resume = useRef(false);

  function play() {
    intent.current.playing = true;
    setMessage("");
    if (!driver.current) {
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
    driver.current?.pause();
    setState((s) => ({ ...s, playing: false, waiting: false }));
  }
  function seek(at) {
    const time = Math.max(0, Math.min(video.duration, at));
    intent.current.time = time;
    driver.current?.seek(time);
    setOpened(true);
    setState((s) => ({ ...s, time }));
  }
  function beginDrag() {
    resume.current = state.playing;
    pause();
    setDrag(state.time);
  }
  function finishDrag(value) {
    if (drag === null) return;
    setDrag(null);
    seek(value);
    if (resume.current) play();
    resume.current = false;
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
    if (!state.waiting) { setBuffering(false); return; }
    const timer = setTimeout(() => setBuffering(true), 700);
    return () => clearTimeout(timer);
  }, [state.waiting]);

  useLayoutEffect(() => {
    const node = element.current;
    const first = performance.now();
    let timer, api = video.kind === "mp4" ? filePlayer(node) : null;
    let last;
    function fail(error) {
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
          api.volume(intent.current.level);
          api.setQuality(setting);
          api.setLoop?.(intent.current.loop);
          if (intent.current.time > 0) api.seek(intent.current.time);
          if (intent.current.playing) play();
          next = api.read();
        }
        if (next.ready) {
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
      driver.current = null;
      api?.dispose();
    };
  }, [video, retry]);

  return {
    ...state, time: drag ?? state.time, buffering, message, opened, element, retry,
    dragging: drag !== null, beginDrag, finishDrag, setDrag, setting, changeSetting,
    toggle: () => intent.current.playing ? pause() : play(), seek, pause,
    reload() {
      setState((s) => ({ ...s, ready: false, error: "" }));
      setRetry((n) => n + 1);
    },
  };
}
