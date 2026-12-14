import React from "react";
import fontLicenseUrl from "../generated/recipes/video/lettering/OFL.txt?url&no-inline";
import { ArrowUpRight, Bot, Layers, Wrench } from "../src/icons.js";

const sections = [
  ["materials", "使用素材", Layers],
  ["tools", "ツール", Wrench],
  ["agents", "エージェント", Bot],
];

export function CreditLinks({ credits }) {
  return <nav aria-label="制作記録の目次" className="credit-links">
    {sections.map(([id, title]) => credits[id] && <a key={id} href={"#" + id}>
      {title}<span>{credits[id].length}</span>
    </a>)}
  </nav>;
}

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

export default function VideoCredits({ credits }) {
  return <div className="video-credits">
    {sections.map(([id, title, Icon]) => credits[id] &&
      <section key={id} id={id} aria-labelledby={id + "-title"}>
        <h2 id={id + "-title"}><Icon aria-hidden="true"/>{title}</h2>
        <ul>{credits[id].map((entry, i) => <Credit key={i} entry={entry}/>)}</ul>
      </section>)}
    <a className="back-to-notes" href="#notes">制作ノートの先頭へ ↑</a>
  </div>;
}
