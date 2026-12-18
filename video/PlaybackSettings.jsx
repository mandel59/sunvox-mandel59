import React, { useEffect, useRef } from "react";
import { ChevronDown, Play, Settings, X } from "../src/icons.js";

function Group({ label, values, selected, change, children }) {
  return <section className="playback-group">
    <strong>{label}</strong>
    {values.length <= 4 ?
      <div className="playback-values" role="group" aria-label={label}>
        {values.map(v => <button key={v.id} aria-pressed={v.id === selected}
          onClick={() => change(v.id)}>{v.label}</button>)}
      </div> :
      <select aria-label={label} value={selected} onChange={e => change(e.target.value)}>
        {values.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}
      </select>}
    {children}
  </section>;
}

// Use the existing gear. A native dialog keeps focus and stays in fullscreen.
export default function PlaybackSettings({ player, settings, onPanel }) {
  const dialog = useRef(null), anchor = useRef(null);
  const { settings: options, menu, actions } = player.controls;
  function place() {
    const el = dialog.current;
    if (!el?.open) return;
    const frame = anchor.current.closest(".surface").getBoundingClientRect();
    const point = anchor.current.getBoundingClientRect();
    const right = Math.min(innerWidth - el.offsetWidth - 12, Math.max(12, innerWidth - frame.right + 16));
    const bottom = Math.min(innerHeight - el.offsetHeight - 12, Math.max(12, innerHeight - point.top + 18));
    el.style.right = right + "px";
    el.style.bottom = bottom + "px";
  }
  useEffect(() => {
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("resize", place); onPanel(false); };
  }, [onPanel]);
  const close = () => dialog.current.close();
  function actionButton(action) {
    const preview = action.role === "preview";
    return <button className="playback-preview" key={action.track + "/" + action.id} onClick={() => {
      if (preview) close();
      player.control(action.command);
    }}>{preview && <Play fill="currentColor"/>}{action.label}</button>;
  }
  return <>
    <button ref={anchor} className="icon" title="再生設定" aria-label="再生設定" aria-haspopup="dialog"
      onClick={() => { onPanel(true); dialog.current.showModal(); place(); }}><Settings/></button>
    <dialog className="playback-settings" ref={dialog} aria-label="再生設定" onClose={() => onPanel(false)}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div>
        <div className="playback-heading">再生設定
          <button className="icon" onClick={close} aria-label="設定を閉じる"><X/></button>
        </div>
        {menu.map(group => <Group key={group.id} label={group.label}
          values={group.tracks} selected={group.selected[0]}
          change={id => { close(); player.changeView(group.tracks.find(t => t.id === id).source); }}/>)}
        {options.map(c => <Group key={c.track + "/" + c.id} label={c.label} values={c.values}
          selected={c.selected} change={value => player.control({ type: "set", track: c.track, choice: c.id, value })}>
          {c.actions.map(actionButton)}
        </Group>)}
        {actions.some(a => !a.relatedTo) && <section className="playback-group">
          {actions.filter(a => !a.relatedTo).map(actionButton)}
        </section>}
        <label className="playback-quality">画質
          <span>{player.setting === "auto" ? "自動" : player.setting + "p"}<ChevronDown/></span>
          <select aria-label="画質" value={player.setting} onChange={e => player.changeSetting(e.target.value)}>
            {settings.map(s => <option key={s} value={s}>{s === "auto" ? "自動" : s + "p"}</option>)}
          </select>
        </label>
      </div>
    </dialog>
  </>;
}
