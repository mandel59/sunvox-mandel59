import React, { useEffect, useRef, useState } from "react";
import { ListMusic, LoaderCircle, Pause, Play, SkipBack, SkipForward, Square, Volume2, VolumeX } from "lucide-react";
import { Cover } from "./Art.jsx";

export function clock(seconds) {
  if (!Number.isFinite(seconds)) return "–:––";
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

export function usePlayer(projects, selected, cue) {
  const [state, setState] = useState(() => window.getPlayerState?.() ?? {});
  const [volume, setVolume] = useState(256);
  const [error, setError] = useState("");
  const [pending, setPending] = useState("");
  const request = useRef(0);
  useEffect(() => {
    const sync = (event) => setState(event.detail);
    window.addEventListener("sunvox-player-state", sync);
    return () => window.removeEventListener("sunvox-player-state", sync);
  }, []);
  useEffect(() => {
    const apply = () => window.setMasterVolume?.(volume);
    apply();
    window.addEventListener("sunvox-player-api-ready", apply);
    return () => window.removeEventListener("sunvox-player-api-ready", apply);
  }, [volume]);

  const current = projects.find((p) =>
    p.type === "project" && p.path === (pending ||
        ((state.isPlaying || state.isPaused) && state.loadedPath))
  ) ?? (selected?.type === "project" ? selected : null);
  const playing = (p) => state.isPlaying && state.loadedPath === p?.path;
  const paused = (p) => state.isPaused && state.loadedPath === p?.path;
  const loading = (p) => Boolean(p && pending === p.path);
  async function run(action, path = "") {
    const id = ++request.current;
    setError("");
    setPending(path);
    try {
      await action();
    } catch (failure) {
      if (id === request.current) setError("再生できませんでした。" + failure.message);
    } finally {
      if (id === request.current) setPending("");
    }
  }
  function start(p, seconds = 0) {
    return run(() => window.loadAndPlay(p.path, seconds), p.path);
  }
  function toggle(p) {
    if (!p || loading(p)) return;
    if (playing(p)) return run(() => window.pauseProject());
    if (paused(p)) return run(() => window.resumeProject());
    return start(p, p.path === cue?.path ? cue.seconds : 0);
  }
  function stop() {
    window.dispatchEvent(new Event("sunvox-stop-input"));
    return run(() => window.stopPlayback());
  }
  function seek(seconds) {
    if (playing(current) || paused(current)) return run(() => window.seekProject(seconds));
    if (current) return start(current, seconds);
  }
  const stableAudio = state.ready && window.getAudioTransportState?.().shared ? state.stableInstrumentAudio : null;
  const setStableAudio = (enabled) => window.setStableInstrumentAudio(enabled)
    .catch(() => setError("演奏設定を変更できませんでした。"));
  return { current, playing, paused, loading, toggle, stop, volume, setVolume, stableAudio, setStableAudio, seek, start, error, setError };
}

export function PlayIcon({ player, project, size = 19 }) {
  if (player.loading(project)) return <LoaderCircle className="loading" size={size} />;
  const Icon = player.playing(project) ? Pause : Play;
  return <Icon size={size} fill="currentColor" strokeWidth={1.5} />;
}

function Progress({ project, player, initial }) {
  const [time, setTime] = useState(0);
  const [preview, setPreview] = useState(null);
  const playing = player.playing(project);
  const paused = player.paused(project);
  useEffect(() => {
    if (!playing) return;
    let alive = true, timer;
    async function tick() {
      try {
        const pos = await window.positionSeconds();
        if (alive) setTime(pos);
      } finally {
        if (alive) timer = setTimeout(tick, 200);
      }
    }
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [playing]);
  const duration = project?.duration || 0;
  const pos = preview ?? (playing || paused ? time : initial);
  function jump(seconds) {
    setPreview(null);
    setTime(seconds);
    player.seek(seconds);
  }
  return (
    <div className="progress">
      <span>{clock(pos)}</span>
      <input
        type="range"
        className="track"
        aria-label="再生位置"
        min="0"
        max={duration}
        disabled={!duration || player.loading(project)}
        aria-valuetext={clock(pos)}
        step="0.01"
        value={pos}
        style={{ "--level": (duration ? pos / duration * 100 : 0) + "%" }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setPreview(pos);
        }}
        onChange={(e) => preview === null ? jump(e.target.valueAsNumber) : setPreview(e.target.valueAsNumber)}
        onPointerUp={(e) => jump(e.currentTarget.valueAsNumber)}
        onPointerCancel={() => setPreview(null)}
        onKeyDown={(e) => {
          if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
            e.preventDefault();
            jump(Math.max(0, Math.min(duration, pos + (e.key === "ArrowLeft" ? -5 : 5))));
          }
        }}
      />
      <span>{clock(Math.round(duration))}</span>
    </div>
  );
}

export function Player({ player, selected, onSelect, queue, onToggle, libraryOpen, cue }) {
  const { current, volume, setVolume } = player;
  const [volumeOpen, setVolumeOpen] = useState(false);
  const unmuted = useRef(256);
  const item = current ?? selected;
  const index = queue.indexOf(current);
  function skip(step) {
    const next = queue[(index < 0 ? (step > 0 ? 0 : queue.length - 1) : index + step + queue.length) % queue.length];
    if (next) {
      onSelect(next, true);
      player.start(next);
    }
  }
  function mute() {
    if (volume) unmuted.current = volume;
    setVolume(volume ? 0 : unmuted.current);
  }
  const level = Math.round(volume / 256 * 100);
  const Volume = volume ? Volume2 : VolumeX;
  return (
    <footer className={"player" + (current ? "" : " instrument-player")} aria-label="プレイヤー">
      <button className="now" onClick={() => onSelect(item)} aria-label={item.title + " を表示"}>
        <Cover project={item} />
        <span>
          <strong>{item.title}</strong>
          <small>{current ? current.project.bpm + " BPM" : "SunSynth"}</small>
        </span>
      </button>
      <div className="transport">
        <button className="icon" aria-label="前の曲" disabled={!queue.length} onClick={() => skip(-1)}>
          <SkipBack fill="currentColor" size={19} />
        </button>
        <button
          className="primary icon"
          aria-label={player.playing(current) ? "一時停止" : "再生"}
          disabled={!current || player.loading(current)}
          onClick={() => player.toggle(current)}
        >
          <PlayIcon player={player} project={current} size={22} />
        </button>
        <button className="icon" aria-label="次の曲" disabled={!queue.length} onClick={() => skip(1)}>
          <SkipForward fill="currentColor" size={19} />
        </button>
        <button className="icon stop" aria-label="停止" title="停止（もう一度押すと余韻を消去）" onClick={player.stop}>
          <Square size={16} fill="currentColor" />
          {!current && "停止"}
        </button>
      </div>
      <Progress
        project={current}
        key={current?.path}
        player={player}
        initial={cue?.path === current?.path ? cue?.seconds ?? 0 : 0}
      />
      <div
        className="mixer"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setVolumeOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setVolumeOpen(false);
        }}
      >
        {!current && player.stableAudio != null && (
          <label className="stable-audio" title="先読みを増やして音飛びを減らします。鍵盤の反応が少し遅くなります。">
            <input
              type="checkbox"
              checked={player.stableAudio}
              onChange={(e) => player.setStableAudio(e.target.checked)}
            />
            安定優先
          </label>
        )}
        <button
          className="icon mobile"
          aria-label="音量"
          aria-expanded={volumeOpen}
          onClick={() => setVolumeOpen(!volumeOpen)}
        >
          <Volume size={20} />
        </button>
        <div className={"volume-control" + (volumeOpen ? " is-open" : "")}>
          <button className="icon" aria-label={volume ? "ミュート" : "ミュート解除"} onClick={mute}>
            <Volume size={20} />
          </button>
          <input
            aria-label="マスター音量"
            className="track"
            type="range"
            min="0"
            max="256"
            step="1"
            value={volume}
            style={{ "--level": level + "%" }}
            onChange={(e) => setVolume(e.target.valueAsNumber)}
          />
          <output>{level}%</output>
        </div>
      </div>
      <button className="icon mobile queue" aria-label="曲と音色を選ぶ" aria-expanded={libraryOpen} onClick={onToggle}>
        <ListMusic size={22} />
      </button>
    </footer>
  );
}
