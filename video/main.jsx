import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight, AudioLines, Check, ChevronDown, Clapperboard, Keyboard, Link2, ListVideo,
  Music2, RectangleGoggles, X,
} from "../src/icons.js";
import { clock, matchVideo, mediaPath, nextVideoIndex, playbackPath, startTime, supportsTheater, takeSessionMode, videoPath } from "./routes.js";
import { BrandMark } from "../src/brand.js";
import { playPath } from "../src/play-routes.js";
import { updateCard, videoCard } from "../src/social-cards.js";
import { usePlayback } from "./usePlayback.js";
import Surface from "./Surface.jsx";
import PlayerInfo from "./PlayerInfo.jsx";
import VideoCredits from "./VideoCredits.jsx";
import "../src/brand.css";
import "./video.css";

const videos = __VIDEOS__;
const sessionMode = takeSessionMode(location, history);
function readRoute() {
  const video = matchVideo(location.pathname, videos);
  const view = video?.scene ? new URLSearchParams(location.search).get("view") : null;
  return { video, view, start: startTime(location.search, video?.duration ?? 0), autoplay: false };
}

function Header() {
  const help = useRef(null);
  return <header className="top">
    <a className="brand wordmark" href="/video/" aria-label="Ryusei Video ホーム">
      <BrandMark/>Ryusei <span>Video</span>
    </a>
    <nav>
      <a href="/play/"><AudioLines size={18}/>楽曲プレイヤー<ArrowUpRight size={15}/></a>
      <button className="icon keys" title="キーボード操作" aria-label="キーボード操作" onClick={() => help.current.showModal()}><Keyboard/></button>
      <PlayerInfo/>
    </nav>
    <dialog ref={help} aria-labelledby="shortcuts">
      <form method="dialog"><h2 id="shortcuts">キーボード操作</h2><button className="icon" aria-label="閉じる"><X/></button></form>
      {["再生・一時停止", "5秒戻る・進む", "ミュート", "全画面", "ループ切り替え"].map((name, i) =>
        <p key={name}>{name}<kbd>{["Space / K", "←　→", "M", "F", "R"][i]}</kbd></p>)}
    </dialog>
  </header>;
}

function Ambient() {
  return <div className="ambient" aria-hidden="true">
    <svg viewBox="0 0 1440 420" preserveAspectRatio="none">
      <defs><linearGradient id="wave">
        <stop stopColor="var(--accent)"/><stop offset=".62" stopColor="var(--glow)"/>
        <stop offset="1" stopColor="var(--secondary)"/>
      </linearGradient></defs>
      <g fill="none" stroke="url(#wave)" strokeWidth=".85">
        {Array.from({ length: 17 }, (_, i) => <path key={i}
          d={`M-10 ${70+i*13} C375 ${395-i*6} 530 ${225-i*9} 790 ${270-i*3} S1160 ${580-i*17} 1450 ${140-i*7}`}/>)}
      </g>
    </svg>
  </div>;
}

function Share({ video, view, controls }) {
  const [done, setDone] = useState(false);
  const prompt = useRef(null);
  const url = new URL(playbackPath(video, { view, controls }), location.origin).href;
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 1900);
    return () => clearTimeout(timer);
  }, [done]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setDone(true);
    } catch {
      prompt.current.showModal();
      prompt.current.querySelector("input").select();
    }
  }
  return <>
    <button className="copy" onClick={copy} aria-live="polite" aria-label={done ? "コピーしました" : "リンクをコピー"}>
      {done ? <Check/> : <Link2/>}<span>{done ? "コピーしました" : "リンクをコピー"}</span>
    </button>
    <dialog ref={prompt}>
      <form method="dialog"><h2>動画のリンク</h2><button aria-label="閉じる" className="icon"><X/></button></form>
      <input readOnly value={url} aria-label="動画のURL"/>
    </dialog>
  </>;
}

function Playlist({ video, select, auto, repeat, update, playing }) {
  return <section className="playlist" aria-label="再生リスト">
    <div className="section-top">
      <h2><ListVideo/>再生リスト</h2>
      {repeat === "off" ?
        <button role="switch" aria-checked={auto} onClick={() => update({ auto: !auto })}>連続再生<i/></button> :
        <button className="repeat-mode" aria-label="ループを解除" onClick={() => update({ repeat: "off" })}>
          {repeat === "all" ? "全体ループ" : "単曲ループ"}<X aria-hidden="true"/>
        </button>}
    </div>
    {videos.map((item) => <a key={item.slug} href={videoPath(item)}
      aria-current={video === item ? "page" : undefined}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
        event.preventDefault();
        if (item !== video) select(item);
        else if (location.pathname !== videoPath(item)) {
          history.replaceState(null, "", videoPath(item) + location.search);
          updateCard(videoCard(item));
        }
      }}>
      <div className="thumb">
        <img alt="" src={mediaPath(item) + "thumb.webp"}/>
        <time>{clock(item.duration)}</time>
      </div>
      <div className="label"><strong>{item.title}</strong><span>{item.subtitle}</span></div>
      {item === video && <div aria-hidden="true" className={"equalizer" + (playing ? " live" : "")}><i/><i/><i/><i/></div>}
    </a>)}
  </section>;
}

function Viewing({ route, go, preferences, update, showTheme }) {
  const { video } = route;
  const index = videos.indexOf(video);
  const move = (offset, playing) => go(videos[(index + offset + videos.length) % videos.length], playing);
  const { theater, auto, volume, repeat } = preferences;
  const next = nextVideoIndex(index, videos.length, repeat, auto);
  const player = usePlayback({ ...route, sessionMode, volume, loop: next === index, onEnd() {
    if (next !== null && next !== index) go(videos[next], true, repeat === "all");
  } });
  // Synchronous WebGL linking can consume the entire CSS transition in Firefox.
  // Start the fade once the surface can paint. A slow download must not keep
  // the previous palette on screen indefinitely.
  const settled = player.ready || !!player.error;
  useLayoutEffect(() => {
    if (settled || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      showTheme(video.theme);
      return;
    }
    const timer = setTimeout(() => showTheme(video.theme), 700);
    return () => clearTimeout(timer);
  }, [settled, video, showTheme]);

  function jumpToScene(seconds) {
    player.seek(seconds);
    player.element.current?.closest(".surface")?.scrollIntoView({ block: "nearest" });
  }

  const chapters = player.chapters, nav = player.controls?.chapterSet;
  function jumpToChapter(item) {
    if (!nav) return jumpToScene(item.at);
    player.control({ type: "chapter", set: nav.id, id: item.id });
    player.element.current?.closest(".surface")?.scrollIntoView({ block: "nearest" });
  }
  const selected = chapters.findLastIndex(({ at }) => at <= player.time);
  const link = playPath(video.project);
  const selectedView = player.view !== player.views[0]?.id ? player.view : null;
  // Let the theater choose its preferred view when the regular player used its default.
  const theaterLink = supportsTheater(video) && playbackPath(video, {
    theater: true, view: player.view && player.view !== route.view ? selectedView : route.view,
    time: player.time, controls: player.controls,
  });
  return <main className={theater ? "wide" : ""}>
    <article>
      <Surface video={video} player={player} volume={volume} adjust={(value) => update({ volume: value })}
        repeat={repeat} setRepeat={(value) => update({ repeat: value })}
        theater={theater} toggleTheater={() => update({ theater: !theater })}
        skip={videos.length > 1 ? (n) => move(n, player.playing) : null}/>
      <div className="meta">
        <h1>{video.title}<span>{video.subtitle}{sessionMode === "review" && " · 試写"}</span></h1>
        <div className="actions">
          {theaterLink && <a className="vr-link" href={theaterLink} aria-label="VRシアターで開く" title="VRシアターで開く">
            <RectangleGoggles/><span>VRシアター</span>
          </a>}
          <a href={link} aria-label="楽曲を開く"><Music2/><span>楽曲を開く</span></a>
          <Share video={video} controls={player.controls} view={selectedView}/>
        </div>
      </div>
      {video.credits && <VideoCredits credits={video.credits} onSeek={jumpToScene}/>}
    </article>
    <aside>
      <Playlist video={video} select={(item) => go(item, player.playing)} playing={player.playing} auto={auto}
        repeat={repeat} update={update}/>
      {chapters.length > 0 && <section className="chapters">
        <h2>{nav?.role === "sections" ? <AudioLines/> : <Clapperboard/>}
          {player.controls?.navigation.length > 1 ?
            <label className="chapter-picker">
              <span>{nav.label}</span><ChevronDown/>
              <select aria-label="目次" value={nav.id} disabled={player.switching}
                onChange={e => player.control({ type: "selectChapterSet", set: e.target.value })}>
                {player.controls.navigation.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}
              </select>
            </label> : nav?.label ?? "チャプター"}
        </h2>
        <div className="list">
          {chapters.map(({ at, label }, i) =>
            <button key={chapters[i].id ?? at} aria-current={i === selected ? "true" : undefined} onClick={() => jumpToChapter(chapters[i])}>
              <i/>{label}<time>{clock(at)}</time>
            </button>)}
        </div>
      </section>}
    </aside>
  </main>;
}

function App() {
  const [route, setRoute] = useState(readRoute);
  const [prefs, setPrefs] = useState({ auto: false, repeat: "off", volume: .8, theater: false });
  const { video } = route;
  const [theme, showTheme] = useState(video?.theme);
  useEffect(() => {
    const change = () => setRoute(readRoute());
    window.addEventListener("popstate", change);
    return () => window.removeEventListener("popstate", change);
  }, []);
  useEffect(() => {
    const home = /^\/video\/(?:index\.html)?$/.test(location.pathname);
    updateCard(videoCard(home ? null : video));
  }, [route]);
  useEffect(() => {
    if (theme) document.querySelector('meta[name="theme-color"]').content = theme.background;
  }, [theme]);
  function go(item, autoplay, replace = false) {
    // A long-running loop should not fill up the browser's history.
    if (replace) history.replaceState(null, "", videoPath(item));
    else history.pushState(null, "", videoPath(item));
    setRoute({ video: item, autoplay, start: 0 });
    if (window.scrollY > 0) window.scrollTo(0, 0);
  }
  const vars = Object.fromEntries(Object.entries(theme ?? {}).map(([name, color]) => ["--" + name, color]));
  return <div className="app" style={vars}>
    <Ambient/>
    <Header/>
    {video ? <Viewing key={video.slug + "/" + route.start} route={route} go={go}
      preferences={prefs} showTheme={showTheme} update={(value) => setPrefs((p) => ({ ...p, ...value }))}/> :
      <section className="empty"><Clapperboard size={34}/><h1>公開中の動画はありません</h1><a href="/play/">楽曲プレイヤーへ</a></section>}
  </div>;
}

createRoot(document.getElementById("video-root")).render(<App/>);
