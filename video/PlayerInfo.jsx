import React, { useRef } from "react";
import { ChevronDown, Info, X } from "../src/icons.js";
import reactLicense from "../node_modules/react/LICENSE?raw";
import lucideLicense from "../node_modules/lucide-react/LICENSE?raw";
import letteringLicense from "../generated/recipes/video/lettering/OFL.txt?raw";

const sunvox = import.meta.glob("../sunvox_lib/sunvox_lib/docs/license/*.txt", {
  eager: true, query: "?raw", import: "default",
});
const names = {
  "LICENSE.txt": "SunVox Lib",
  "sundog.txt": "SunDog Engine",
  "libflac.txt": "libFLAC",
  "tremor.txt": "Tremor",
};
const notices = [
  ...Object.entries(sunvox).map(([file, text]) => {
    const name = file.split("/").pop();
    return [names[name] || name, text];
  }),
  ["React / React DOM / Scheduler", reactLicense],
  ["Lucide Icons", lucideLicense],
];

export default function PlayerInfo() {
  const dialog = useRef(null);
  const body = useRef(null);

  function open() {
    dialog.current.querySelectorAll("details[open]").forEach((item) => { item.open = false; });
    dialog.current.showModal();
    body.current.scrollTop = 0;
  }

  function reveal(event) {
    const item = event.currentTarget;
    if (item.open && dialog.current.open) {
      // Keep the selected heading and the start of the license together.
      body.current.scrollTop = item.offsetTop;
    }
  }

  return <>
    <button type="button" className="info-trigger" title="プレイヤー情報とライセンス"
      aria-label="プレイヤー情報" aria-haspopup="dialog" aria-controls="player-info" onClick={open}>
      <Info aria-hidden="true"/><span>プレイヤー情報</span>
    </button>
    <dialog ref={dialog} id="player-info" className="player-info" aria-labelledby="player-info-title" closedby="any">
      <form method="dialog">
        <h2 id="player-info-title">プレイヤー情報</h2>
        <button className="icon" aria-label="閉じる"><X aria-hidden="true"/></button>
      </form>
      <div ref={body} className="info-body">
        <div className="info-intro">
          <h3 lang="en">Ryusei <span>Video</span></h3>
          <p>Ryusei Yamaguchiの<span>個人的なMV置き場です。</span></p>
          <p>ブラウザーで SunVox の楽曲を演奏し、<span>音に合わせて WebGL 2 で映像を描きます。</span></p>
          <div className="engine-credit" lang="en">
            <strong>Powered by SunVox (modular synth &amp; tracker)</strong>
            <p>Copyright (c) 2008 - 2026, Alexander Zolotov &lt;nightradio@gmail.com&gt;, WarmPlace.ru</p>
          </div>
        </div>
        <section aria-labelledby="software-title">
          <h3 id="software-title">ソフトウェアライセンス</h3>
          {notices.map(([name, text]) =>
            <details name="player-license" key={name} onToggle={reveal}>
              <summary><span lang="en">{name}</span><ChevronDown aria-hidden="true"/></summary>
              <div className="license-body" lang="en" data-notice={name}>
                {text.trim().split(/\r?\n\s*\r?\n/).map((part, i) => <p key={i}>{part}</p>)}
              </div>
            </details>)}
        </section>
        <section aria-labelledby="lettering-title">
          <h3 id="lettering-title">映像に使用した書体</h3>
          <details name="player-license" onToggle={reveal}>
            <summary>書体一覧とライセンス<ChevronDown aria-hidden="true"/></summary>
            <div className="license-body">
              <p>「潮待ち線」の和文タイトルにはしっぽり明朝B1、駅名標と隧道の銘板にはしっぽりアンチックB1を使用しています。英字ロゴはオリジナルです。</p>
              <p>「二度見」の英字には Bowlby One、和文には Zen Maru Gothic を使用しています。</p>
              {letteringLicense.trim().split(/\r?\n\s*\r?\n/).map((part, i) => <p key={i} lang="en">{part}</p>)}
            </div>
          </details>
        </section>
      </div>
    </dialog>
  </>;
}
