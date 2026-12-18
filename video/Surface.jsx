import React, { useEffect, useRef, useState } from "react";
import {
  Maximize, Minimize, Pause, Play, RectangleHorizontal, Repeat, Repeat1, RotateCcw, Settings,
  SkipBack, SkipForward, Volume1, Volume2, VolumeX,
} from "../src/icons.js";
import PlaybackSettings from "./PlaybackSettings.jsx";
import { clock, mediaPath } from "./routes.js";

const repeatModes = {
  off: { label: "ループオフ", next: "all" },
  all: { label: "全体ループ", next: "one" },
  one: { label: "単曲ループ", next: "off" },
};

function Action({ name, onClick, children, ...props }) {
  return <button className="icon" aria-label={name} title={name} onClick={onClick} {...props}>{children}</button>;
}

export default function Surface({ video, player, volume, adjust, theater, toggleTheater, skip, repeat, setRepeat }) {
  const stage = useRef(null);
  const pan = useRef(null);
  const world = player.currentView?.mode === "world";
  const level = useRef(volume || .8);
  const [full, setFull] = useState(() => !!document.fullscreenElement);
  const [panel, setPanel] = useState(false);
  const [idle, setIdle] = useState(false);
  const [tick, wake] = useState(0);
  const [notice, setNotice] = useState("");
  const { time, playing, dragging, ended, error, buffering, opened } = player;
  useEffect(() => {
    if (world) setNotice("ドラッグで見回せます");
    else pan.current = null;
  }, [world]);
  function startLook(e) {
    if (!world || !e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pan.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  }
  function moveLook(e) {
    const from = pan.current;
    if (!from || from.id !== e.pointerId || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!from.moved && Math.hypot(dx, dy) < 5) return;
    from.moved = true;
    from.x = e.clientX;
    from.y = e.clientY;
    player.look(-dx * 133 / e.currentTarget.clientWidth, dy * 87 / e.currentTarget.clientHeight);
  }
  const show = () => { setIdle(false); wake(performance.now()); };
  const showOnMouse = (e) => { if (e.pointerType === "mouse") show(); };
  const hidden = idle && playing && !dragging && !panel;
  const movie = mediaPath(video);
  const isFile = video.kind === "mp4";
  // Keep this src stable while switching so the iframe and audio clock survive.
  const initial = player.initialQuery;
  const quick = player.controls?.quick;
  const action = playing ? "一時停止" : ended ? "もう一度再生" : "再生";
  const settings = isFile ? ["0.5", "0.75", "1", "1.25", "1.5", "2"] : ["auto", "1080", "720", "540"];
  const mode = repeatModes[repeat];
  function cycleRepeat() {
    setRepeat(mode.next);
    setNotice(repeatModes[mode.next].label);
    show();
  }
  function mute() {
    if (volume) level.current = volume;
    adjust(volume ? 0 : level.current);
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await stage.current.closest(".app").requestFullscreen();
    } catch {
      setNotice("この環境では全画面を利用できません。");
    }
  }
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  useEffect(() => {
    // A seek can briefly stop playback. Preserve a mouse exit until re-entry or input.
    if (panel || !playing || dragging || player.waiting || idle) return;
    const id = setTimeout(() => setIdle(true), 2600);
    return () => clearTimeout(id);
  }, [tick, playing, dragging, player.waiting, idle, panel]);
  // A bottom sheet can extend past the stage. Give controls their full visible time on close.
  useEffect(() => { if (!panel) setIdle(false); }, [panel]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 1500);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const key = (e) => {
      if (panel || e.altKey || e.ctrlKey || e.metaKey || e.target.closest("input,select,dialog")) return;
      if (e.code === "Space" && e.target.closest("button,a,summary")) return;
      if (e.code === "Space" || e.code === "KeyK") player.toggle();
      else if (e.code === "ArrowLeft" || e.code === "ArrowRight") player.seek(time + (e.code === "ArrowLeft" ? -5 : 5));
      else if (e.code === "KeyM") mute();
      else if (e.code === "KeyF") fullscreen();
      else if (e.code === "KeyR" && !e.repeat) cycleRepeat();
      else return;
      show();
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  return <section ref={stage} aria-label={video.title + " 動画プレイヤー"}
    className={"surface" + (hidden ? " idle" : "") + (video.portrait ? " portrait" : "")}
    style={video.portrait ? { backgroundImage: 'url("' + movie + 'backdrop.webp")' } : undefined}
    onPointerEnter={showOnMouse} onPointerMove={showOnMouse}
    onPointerLeave={(e) => { if (!panel && e.pointerType === "mouse") setIdle(true); }}
    onFocus={show} onKeyDown={show}>
    {isFile ? <video ref={player.element} key={player.retry} src={movie + "movie.mp4"} preload="metadata"
      playsInline aria-label={video.title}/> :
      <iframe ref={player.element} key={player.retry} src={movie + "?surface" + initial} tabIndex="-1"
        title={video.title + " 映像"} allow="autoplay" aria-hidden="true"/>}
    {!opened && <img alt="" className="poster" src={movie + "poster.webp"} fetchPriority="high"/>}
    <button className={world ? "tap world" : "tap"} onPointerDown={startLook} onPointerMove={moveLook}
      onPointerCancel={() => { pan.current = null; }} tabIndex="-1" aria-label={action + "（映像）"}
      onClick={() => {
        if (pan.current?.moved) { pan.current = null; return; }
        if (hidden && matchMedia("(pointer: coarse)").matches) show();
        else player.toggle();
      }}>
      {!playing && !dragging && !error && <span>{ended ? <RotateCcw/> : <Play fill="currentColor"/>}</span>}
    </button>
    {!error && (world || quick) &&
      <div className="view-picker" role="group" aria-label={(quick?.label ?? "映像") + "の切り替え"} aria-busy={player.switching}>
        {world && <button type="button" onClick={() => player.look()} title="ドラッグで見回す・正面に戻す">正面に戻す</button>}
        {quick?.tracks.map(track =>
          <button key={track.id} type="button" aria-pressed={player.view === track.source}
            disabled={player.switching} onClick={() => player.changeView(track.source)}
            title={track.actionLabel ?? track.label}>{track.label}</button>)}
      </div>}
    {error ? <div className="error" role="alert">{error}<button onClick={player.reload}>再読み込み</button></div>
      : (notice || player.message || buffering) &&
        <div className="notice" role="status">{notice || player.message || "読み込み中…"}</div>}
    <div className="transport">
      <div className="progress">
        <div className="progress-track" aria-hidden="true" style={{ "--fill": (time / video.duration) * 100 + "%" }}>
          {player.chapters.slice(1).map(({ at }) =>
            <i key={at} style={{ left: (at / video.duration) * 100 + "%" }}/>)}
        </div>
        <input type="range" min="0" max={video.duration} value={time} step=".01"
          aria-label="再生位置" aria-valuetext={clock(time) + " / " + clock(video.duration)}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); player.beginDrag(); }}
          onChange={(e) => player.seek(e.target.valueAsNumber)}
          onLostPointerCapture={(e) => player.finishDrag(e.currentTarget.valueAsNumber)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              player.seek(time + (e.key === "ArrowLeft" ? -5 : 5));
            }
          }}/>
      </div>
      <div className="bar">
        {skip && <Action name="前の動画" onClick={() => skip(-1)}><SkipBack fill="currentColor"/></Action>}
        <Action name={action} onClick={player.toggle}>{playing ? <Pause fill="currentColor"/> : <Play fill="currentColor"/>}</Action>
        {skip && <Action name="次の動画" onClick={() => skip(1)}><SkipForward fill="currentColor"/></Action>}
        <Action name={volume ? "ミュート" : "ミュート解除"} onClick={mute}>
          {volume > .5 ? <Volume2/> : volume ? <Volume1/> : <VolumeX/>}
        </Action>
        <input type="range" min="0" max="1" step=".01" value={volume} aria-label="音量"
          style={{ "--fill": volume * 100 + "%" }} onChange={(e) => adjust(e.target.valueAsNumber)}/>
        <span className="clock">{clock(time)} <span>/</span> {clock(video.duration)}</span>
        <Action name={"ループ設定（" + mode.label + "）"} title={repeatModes[mode.next].label + "に切り替え（R）"}
          data-repeat={repeat} aria-keyshortcuts="R" onClick={cycleRepeat}>
          {repeat === "one" ? <Repeat1/> : <Repeat/>}
        </Action>
        {player.controls && (player.controls.settings.length || player.controls.menu.length || player.controls.actions.length) ?
          <PlaybackSettings player={player} settings={settings} onPanel={setPanel} key={player.view}/> :
        <label className="icon settings" title={isFile ? "再生速度" : "画質"}>
          <Settings/>
          <select aria-label={isFile ? "再生速度" : "画質"} value={player.setting}
            onChange={(e) => player.changeSetting(e.target.value)}>
            {settings.map((s) => <option key={s} value={s}>{isFile ? s + "×" : s === "auto" ? "画質・自動" : s + "p"}</option>)}
          </select>
        </label>}
        {!full && <Action name={theater ? "標準表示" : "シアターモード"} onClick={toggleTheater}
          aria-pressed={theater}><RectangleHorizontal/></Action>}
        {document.fullscreenEnabled && <Action name={full ? "全画面を終了" : "全画面"} onClick={fullscreen}>
          {full ? <Minimize/> : <Maximize/>}
        </Action>}
      </div>
    </div>
  </section>;
}
