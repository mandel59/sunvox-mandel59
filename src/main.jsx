import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  Clapperboard,
  Download,
  Info,
  Layers,
  LibraryBig,
  Link2,
  ListMusic,
  Music2,
  Piano,
  Timer,
  Workflow,
  X,
} from "lucide-react";
import { Lines, Sleeve } from "./Art.jsx";
import { groupProjectsByCreationDate, Library } from "./Library.jsx";
import { clock, Player, PlayIcon, usePlayer } from "./Player.jsx";
import Instrument from "./Instrument.jsx";
import Inspector from "./Inspector.jsx";
import "./styles.css";
import Licenses from "./Licenses.jsx";
import GenerationTools from "./GenerationTools.jsx";
import { playLink, playPath, playerRoutes, readPlayUrl } from "./play-routes.js";
import { musicCard, updateCard } from "./social-cards.js";

const PROJECT_INDEX_PATH = "site-data/library.json";
const SITE_DATA_UPDATE_EVENT = "sunvox-site-data:update";
const PREVIEW_ROOTS_PARAM = "previewRoots";

function projectPermalinkUrl(path) {
  return new URL(playLink(path, undefined, location.search), location.origin).href;
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall back for embedded browsers that expose Clipboard API but reject writes.
    }
  }
  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.setAttribute("readonly", "");
  textArea.style.position = "fixed";
  textArea.style.left = "-9999px";
  document.body.append(textArea);
  textArea.focus();
  textArea.select();
  textArea.setSelectionRange(0, text.length);
  const copied = document.execCommand("copy");
  textArea.remove();
  if (!copied) {
    throw new Error("Copy command failed");
  }
}

function siteDataUrl(file) {
  if (typeof window === "undefined") {
    return file;
  }
  const params = new URLSearchParams();
  for (const value of new URLSearchParams(window.location.search).getAll(PREVIEW_ROOTS_PARAM)) {
    params.append("roots", value);
  }
  const query = params.toString();
  return "/" + file + (query ? "?" + query : "");
}

function downloadSize(bytes) {
  if (!Number.isSafeInteger(bytes) || bytes < 0) return "";
  if (bytes < 1000) return `${bytes} B`;
  const kb = Math.round(bytes / 100) / 10;
  if (kb < 1000) return `${kb} KB`;
  return `${(bytes / 1_000_000).toFixed(2)} MB`;
}

function ProjectActions({ project, player }) {
  const size = downloadSize(project.bytes);
  const [copyLabel, setCopyLabel] = useState("");
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    clearTimeout(timer.current);
    try {
      await copyText(projectPermalinkUrl(project.path));
      setCopyLabel("コピーしました");
    } catch {
      setCopyLabel("コピーできませんでした");
    }
    timer.current = setTimeout(() => setCopyLabel(""), 1800);
  }
  const playText = player.playing(project) ? "一時停止" : player.paused(project) ? "再開" : "再生";
  return (
    <div className="actions">
      {project.type === "project" && (
        <button
          className="primary"
          aria-label={playText}
          onClick={() => player.toggle(project)}
          disabled={player.loading(project)}
        >
          <PlayIcon player={player} project={project} />
          <span>{playText}</span>
        </button>
      )}
      <a
        className="download"
        aria-label={size ? `ダウンロード ${size}` : "ダウンロード"}
        download
        href={"/" + project.path}
        title={size ? `${project.path} (${project.bytes.toLocaleString("ja-JP")} バイト)` : project.path}
      >
        <Download size={18} />
        <span>ダウンロード</span>
        {size && <small>{size}</small>}
      </a>
      <button
        className="project-permalink icon"
        title="リンクをコピー"
        aria-label="リンクをコピー"
        onClick={copy}
        data-permalink-path={playPath(project.path)}
      >
        {copyLabel === "コピーしました" ? <Check size={20} /> : <Link2 size={20} />}
        <span role="status">{copyLabel}</span>
      </button>
    </div>
  );
}

function ProjectInspector({ summary, panel, focusRequest, onPanel, player }) {
  const [project, setProject] = useState(null);
  const [failed, setFailed] = useState(false);
  // Load lazily, then keep the data so returning from notes can restore a deep scroll position.
  const needsDetail = panel !== "notes" && !project;
  useEffect(() => {
    if (!needsDetail) return;
    setFailed(false);
    const controller = new AbortController();
    fetch(siteDataUrl(summary.detail), { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw Error("HTTP " + response.status);
      const detail = await response.json();
      if (detail.path !== summary.path) throw Error("Project mismatch");
      if (!controller.signal.aborted) setProject(detail);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [needsDetail, summary.detail, summary.path]);
  if (panel === "notes") return null;
  if (failed) return <p role="alert">作品の詳細を読み込めませんでした。ページを再読み込みしてください。</p>;
  if (!project) return <p role="status" className="muted">詳細を読み込んでいます…</p>;
  return (
    <>
      {project.type === "synth" && <Instrument project={project} visible={panel === "instrument"} player={player} />}
      <Inspector project={project} panel={panel} focusRequest={focusRequest} onPanel={onPanel} />
    </>
  );
}

function Details({ project, player, onCue }) {
  const synth = project.type === "synth";
  const [view, setView] = useState({ panel: synth ? "instrument" : project.note ? "notes" : "info" });
  const { panel } = view;
  const nav = useRef(null);
  const offsets = useRef(new Map());

  function showPanel(next, focusRequest) {
    const detail = nav.current.closest(".details");
    const headerHeight = detail.querySelector(".details-header").offsetHeight;
    let scrollTop = detail.scrollTop;
    const offset = scrollTop - headerHeight;
    offsets.current.set(panel, Math.max(0, offset));
    // Keep a visible header in place. Once pinned, restore the panel's own reading position.
    // scrollTop can be fractional while offsetHeight is rounded.
    if (next === "instrument") scrollTop = 0;
    else if (offset > -1) scrollTop = headerHeight + (offsets.current.get(next) ?? 0);
    setView({ panel: next, focusRequest, scrollTop });
  }

  function selectTab(button, key) {
    const bar = nav.current;
    if (bar.scrollWidth > bar.clientWidth) {
      const tab = button.getBoundingClientRect();
      const bounds = bar.getBoundingClientRect();
      if (tab.left < bounds.left) bar.scrollLeft += tab.left - bounds.left;
      else if (tab.right > bounds.right) bar.scrollLeft += tab.right - bounds.right;
    }
    if (key !== panel) showPanel(key);
  }

  useLayoutEffect(() => {
    if (view.scrollTop !== undefined) nav.current.closest(".details").scrollTop = view.scrollTop;
  }, [view]);

  const info = project.project;
  const tabs = [
    ...(project.note ? [["notes", "制作ノート", BookOpen]] : []),
    ...(synth ? [["instrument", "楽器", Piano]] : []),
    ["info", "基本情報", Info],
    ...(project.hasScore ? [["score", "タイムライン", ListMusic]] : []),
    ...(project.hasGraph ? [["graph", "モジュール", Workflow]] : []),
    ...(project.hasEmbedded ? [["embedded", "埋め込み", Layers]] : []),
  ];
  return (
    <>
      <div className={"details-header" + (synth ? " is-synth" : "")}>
        <Lines />
        <div className="hero">
          <Sleeve project={project} active={player.playing(project)} />
          <div className="headline">
            <div className="format">
              {synth ? <Piano size={16} /> : <Music2 size={16} />} {synth ? "SUNSYNTH" : "SUNVOX"}
            </div>
            <h2>{project.title}</h2>
            <div className="metadata">
              {info && (
                <>
                  <span>
                    <Timer size={16} />
                    {clock(Math.round(project.duration))}
                  </span>
                  <span>
                    <Activity size={17} />
                    {info.bpm} BPM
                  </span>
                </>
              )}
              {synth && <span>{project.synth.type}</span>}
              {project.createdOn && (
                <span>
                  <CalendarDays size={16} />
                  <time dateTime={project.createdOn}>{project.createdOn.replaceAll("-", ".")}</time>
                </span>
              )}
            </div>
            {!synth && <ProjectActions key={project.path} project={project} player={player} />}
          </div>
          {synth && <ProjectActions key={project.path} project={project} player={player} />}
        </div>
      </div>
      <nav className="panels" aria-label="作品の詳細" ref={nav}>
        {tabs.map(([key, label, Icon]) => (
          <button
            key={key}
            data-panel={key}
            aria-pressed={panel === key}
            onClick={(event) => selectTab(event.currentTarget, key)}
          >
            <Icon size={18} />
            {label}
          </button>
        ))}
      </nav>
      <div className={panel === "instrument" ? "performance" : "content"}>
        {panel === "notes" && (
          <article
            className="notes"
            onClick={(e) => {
              const link = e.target.closest("a.cue");
              if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onCue(new URL(link.href));
            }}
          >
            <h3>{project.note.title}</h3>
            <div dangerouslySetInnerHTML={{ __html: project.note.html }} />
          </article>
        )}
        {panel === "notes" && <GenerationTools tools={project.generationTools} />}
        <ProjectInspector
          key={project.detail}
          summary={project}
          player={player}
          panel={panel}
          focusRequest={view.focusRequest}
          onPanel={showPanel}
        />
      </div>
    </>
  );
}

function App() {
  const [projects, setProjects] = useState([]);
  const [queue, setQueue] = useState([]);
  const [url, setUrl] = useState(() => new URL(location.href));
  const routes = useMemo(() => playerRoutes(projects.map((p) => p.path)), [projects]);
  const cue = useMemo(() => readPlayUrl(url, routes), [url, routes]);
  useLayoutEffect(() => {
    if (cue && cue.href !== location.pathname + location.search + location.hash) {
      history.replaceState(history.state, "", cue.href);
    }
  }, [cue]);
  const [error, setError] = useState("");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const details = useRef(null);
  const readingPosition = useRef(null);
  useLayoutEffect(() => {
    const saved = readingPosition.current;
    if (!saved) return;
    const article = details.current.querySelector(".notes");
    if (article) details.current.scrollTop += article.getBoundingClientRect().top - saved.top;
    readingPosition.current = null;
  }, [cue]);
  const toggleLibrary = () => setLibraryOpen((open) => !open);
  const first = useMemo(() => groupProjectsByCreationDate(projects, true)[0]?.projects[0], [projects]);
  const selected = cue && (cue.path ? projects.find((p) => p.path === cue.path) : first);
  const target = selected && cue.seconds < selected.duration ? cue : null;
  const player = usePlayer(projects, selected, target);
  useEffect(() => {
    if (projects.length) updateCard(musicCard(cue?.path ? selected : null));
  }, [selected, cue?.path, projects.length]);
  useEffect(() => {
    let alive = true;
    async function refresh() {
      try {
        const response = await fetch(siteDataUrl(PROJECT_INDEX_PATH), { cache: "no-store" });
        if (!response.ok) throw Error("HTTP " + response.status);
        const data = await response.json();
        if (alive) {
          setProjects(data.projects);
          setError(data.projects.length ? "" : "作品はありません");
        }
      } catch (e) {
        if (alive) setError("一覧を読み込めませんでした。" + e.message);
      }
    }
    function navigate() {
      setUrl(new URL(location.href));
      setLibraryOpen(false);
      details.current?.scrollTo(0, 0);
    }
    refresh();
    window.addEventListener("popstate", navigate);
    window.addEventListener("hashchange", navigate);
    import.meta.hot?.on(SITE_DATA_UPDATE_EVENT, refresh);
    return () => {
      alive = false;
      window.removeEventListener("popstate", navigate);
      window.removeEventListener("hashchange", navigate);
      import.meta.hot?.off(SITE_DATA_UPDATE_EVENT, refresh);
    };
  }, []);
  useEffect(() => {
    if (libraryOpen) {
      document.querySelector(".library .mobile")?.focus({ preventScroll: true });
    }
  }, [libraryOpen]);
  function select(project, keepOpen = false, seconds, keepPosition = false) {
    const href = playLink(project.path, seconds, location.search);
    if (location.pathname + location.search + location.hash !== href) history.pushState(null, "", href);
    setUrl(new URL(location.href));
    if (!keepOpen) setLibraryOpen(false);
    if (!keepPosition) details.current.scrollTop = 0;
    if (libraryOpen && !keepOpen) requestAnimationFrame(() => details.current.focus({ preventScroll: true }));
  }
  function playCue(link) {
    const point = readPlayUrl(link, routes);
    const project = projects.find((p) => p.path === point?.path);
    if (!project || point.seconds >= project.duration) {
      player.setError("指定された曲または再生位置が見つかりません。");
      return;
    }
    const article = details.current.querySelector(".notes");
    if (article) readingPosition.current = { top: article.getBoundingClientRect().top };
    select(project, false, point.seconds, true);
    if (player.playing(project)) player.seek(point.seconds);
    else player.start(project, point.seconds);
  }
  return (
    <div
      className="app"
      onKeyDown={(e) => {
        if (e.key === "Escape") setLibraryOpen(false);
      }}
    >
      <header className="topbar">
        <h1>
          <i className="brand" aria-hidden="true">
            {[14, 25, 34, 22, 29, 14].map((height, i) => <i key={i} style={{ height }} />)}
          </i>SunVox <span>Projects</span>
        </h1>
        <button
          className="mobile library-toggle"
          aria-expanded={libraryOpen}
          aria-controls="library"
          onClick={toggleLibrary}
        >
          <LibraryBig size={17} />ライブラリ
        </button>
        <div className="site-links">
          {__HAS_VIDEOS__ && <a href="/video/" aria-label="動画プレイヤー" className="video-link">
            <Clapperboard size={18} /><span>動画</span>
          </a>}
          <Licenses project={selected} />
          <a href="https://github.com/mandel59/sunvox-mandel59" target="_blank" rel="noopener noreferrer">
            GitHub<ArrowUpRight size={17} />
          </a>
        </div>
      </header>
      <main className={"app-shell" + (libraryOpen ? " browsing" : "")}>
        <Library
          projects={projects}
          selectedPath={selected?.path}
          player={player}
          onSelect={select}
          open={libraryOpen}
          onToggle={toggleLibrary}
          onQueue={setQueue}
        />
        <section id="project-details" className="details" tabIndex="-1" ref={details} aria-label="作品">
          {selected
            ? <Details key={selected.note?.path ?? selected.path} project={selected} player={player} onCue={playCue} />
            : <div role="status" className="empty-state">{error || (projects.length ? "指定された作品が見つかりません。" : "ライブラリを読み込んでいます…")}</div>}
        </section>
      </main>
      {selected && (
        <Player
          player={player}
          selected={selected}
          cue={target}
          onSelect={select}
          queue={queue}
          onToggle={toggleLibrary}
          libraryOpen={libraryOpen}
        />
      )}
      {player.error && (
        <button className="error" role="alert" onClick={() => player.setError("")}>
          {player.error}
          <X />
        </button>
      )}
    </div>
  );
}
createRoot(document.getElementById("app-root")).render(<App />);
