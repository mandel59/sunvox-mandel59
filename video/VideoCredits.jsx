import React, { useEffect, useRef, useState } from "react";
import fontLicenseUrl from "../generated/recipes/video/lettering/OFL.txt?url&no-inline";
import { ArrowUpRight, Bot, ChevronDown, CornerDownLeft, Layers, Wrench } from "../src/icons.js";

const sections = [
  ["materials", "使用素材", Layers],
  ["tools", "ツール", Wrench],
  ["agents", "エージェント", Bot],
];

function Credit({ entry }) {
  const { name, source, url, version, model, role, license, cue } = entry;
  const linked = url && <a className="credit-link" href={url} target="_blank" rel="noopener noreferrer">
    {source || name}<ArrowUpRight aria-hidden="true"/>
  </a>;
  return <li>
    <div className="credit-heading">
      <strong>{source || !url ? name : linked}{version && " " + version}</strong>
      {cue && <a className="scene-link" href={cue.href} data-seconds={cue.seconds}
        aria-label={name + "の場面へ " + cue.time}>{cue.time}</a>}
    </div>
    {model && <div className="credit-model">モデル　{model}</div>}
    <p>{role}</p>
    {source && <p className="credit-source">{linked || source}</p>}
    {license && <p className="credit-license">
      {license === "SIL Open Font License 1.1"
        ? <a className="credit-link" href={fontLicenseUrl} target="_blank" rel="noopener noreferrer">
          {license}<ArrowUpRight aria-hidden="true"/>
        </a>
        : license}
    </p>}
  </li>;
}

export default function VideoCredits({ credits, onSeek }) {
  const panel = useRef(null);
  const [lastCue, setLastCue] = useState(null);
  const back = useRef(null);

  useEffect(() => {
    function reveal() {
      const target = document.getElementById(location.hash.slice(1));
      if (!target || !panel.current.contains(target)) return;
      if (target.tagName === "DETAILS") target.open = true;
      target.scrollIntoView({ block: "start" });
    }
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);

  function jump(event) {
    const cue = event.target.closest("a[data-seconds]");
    if (!cue || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setLastCue(cue);
    onSeek(Number(cue.dataset.seconds));
    if (!event.detail) requestAnimationFrame(() => back.current?.focus({ preventScroll: true }));
  }

  function returnToCredit() {
    lastCue.closest("details").open = true;
    lastCue.focus({ preventScroll: true });
    lastCue.scrollIntoView({ block: "center" });
    setLastCue(null);
  }

  return <section className="video-credits" id="credits" aria-label="制作クレジット">
    {lastCue && <button type="button" className="credit-back" ref={back} onClick={returnToCredit}>
      <CornerDownLeft aria-hidden="true"/>使用素材に戻る
    </button>}
    <div ref={panel}>
      {sections.map(([id, title, Icon]) => credits[id] &&
        <details key={id} id={id} name="credit-group">
          <summary>
            <Icon aria-hidden="true"/>{title}<span>{credits[id].length}</span>
            <ChevronDown aria-hidden="true"/>
          </summary>
          <ul onClick={jump}>{credits[id].map((entry, i) => <Credit key={i} entry={entry}/>)}</ul>
        </details>)}
    </div>
  </section>;
}
