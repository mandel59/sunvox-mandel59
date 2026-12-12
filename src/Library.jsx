import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownWideNarrow, AudioLines, BookOpen, ChevronDown, Piano, Play, Search, X } from "lucide-react";
import { Cover } from "./Art.jsx";
import { clock } from "./Player.jsx";

const PROJECT_FILE_FILTERS = [
  { id: "all", label: "すべて" },
  { id: "music", label: "楽曲" },
  { id: "synth", label: "音色" },
  { id: "generated", label: "生成" },
];
const PROJECT_GROUP_LABELS = new Map([
  ["generated/instruments", "生成音色"],
  ["generated/music", "生成楽曲"],
  ["instruments", "音色"],
  ["music", "楽曲"],
]);

function typeLabel(project) {
  return project.type === "synth" ? "SunSynth" : "SunVox";
}

function projectFileGroup(project) {
  const [firstPart, secondPart] = project.path.split("/");
  if (firstPart === "generated" && secondPart) {
    return `${firstPart}/${secondPart}`;
  }
  return firstPart || "other";
}

function projectGroupLabel(group) {
  return PROJECT_GROUP_LABELS.get(group) ?? group;
}

function projectMatchesFileFilter(project, filter) {
  switch (filter) {
    case "music":
      return project.type !== "synth";
    case "synth":
      return project.type === "synth";
    case "generated":
      return project.path.startsWith("generated/");
    default:
      return true;
  }
}

function projectSearchText(project) {
  return [
    project.title,
    project.note?.title,
    project.path,
    typeLabel(project),
    project.sourceRecipe?.name,
    project.sourceRecipe?.path,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function groupProjects(projects) {
  const groups = new Map();
  for (const project of projects) {
    const group = projectFileGroup(project);
    if (!groups.has(group)) {
      groups.set(group, []);
    }
    groups.get(group).push(project);
  }
  return [...groups].map(([group, groupProjects]) => ({
    id: group,
    label: projectGroupLabel(group),
    projects: groupProjects,
  }));
}

export function groupProjectsByCreationDate(projects, newestFirst) {
  const music = projects.filter((project) => project.type !== "synth");
  const synthGroups = groupProjects(projects.filter((project) => project.type === "synth"));
  if (!music.length) return synthGroups;
  music.sort((left, right) => {
    if (!left.createdOn || !right.createdOn) {
      return Number(Boolean(right.createdOn)) - Number(Boolean(left.createdOn));
    }
    const byDate = left.createdOn.localeCompare(right.createdOn);
    return (newestFirst ? -byDate : byDate) || left.title.localeCompare(right.title);
  });
  return [{ id: "music", label: projectGroupLabel("music"), projects: music }, ...synthGroups];
}

export function Library({ projects, selectedPath, onSelect, open, onToggle, player, onQueue }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const list = useRef(null);
  const normalizedQuery = query.trim().normalize("NFKC").toLowerCase();
  const filtered = useMemo(() =>
    projects.filter((p) =>
      projectMatchesFileFilter(p, filter) &&
      (!normalizedQuery || projectSearchText(p).normalize("NFKC").includes(normalizedQuery))
    ), [filter, normalizedQuery, projects]);
  const groups = useMemo(
    () => sort === "path" ? groupProjects(filtered) : groupProjectsByCreationDate(filtered, sort === "newest"),
    [filtered, sort],
  );
  useEffect(() => {
    list.current.scrollTop = 0;
    onQueue(groups.flatMap((group) => group.projects.filter((p) => p.type === "project")));
  }, [groups, onQueue]);

  function clear() {
    setQuery("");
    setFilter("all");
  }

  return (
    <aside id="library" className={open ? "library is-open" : "library"} aria-label="ライブラリ">
      <div className="library-tools">
        <div className="library-heading">
          <h2>ライブラリ</h2>
          <span className="project-list-meta" role="status">
            {filtered.length === projects.length ? projects.length : filtered.length + " / " + projects.length}
          </span>
          <label className="sort">
            <ArrowDownWideNarrow size={17} />
            <select aria-label="並び順" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="newest">新しい順</option>
              <option value="oldest">古い順</option>
              <option value="path">ファイル順</option>
            </select>
            <ChevronDown size={15} />
          </label>
          <button className="icon mobile" aria-label="ライブラリを閉じる" onClick={onToggle}>
            <X />
          </button>
        </div>
        <div className="search">
          <Search size={19} />
          <input
            type="search"
            id="project-file-search"
            aria-label="ライブラリを検索"
            placeholder="曲名・音色・ファイル名を検索"
            value={query}
            autoComplete="off"
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="filters" role="group" aria-label="種類で絞り込む">
          {PROJECT_FILE_FILTERS.map(({ id, label }) => (
            <button
              key={id}
              className="file-filter-tab"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              <span>{label}</span>
              <span className="file-filter-count">
                {projects.filter((p) => projectMatchesFileFilter(p, id)).length}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div ref={list} className="list-scroll">
        {groups.map((group) => (
          <section className="project-group" key={group.id}>
            <h3 className="project-group-header">
              <span>{group.label}</span>
              <span>{group.projects.length}</span>
            </h3>
            {group.projects.map((project) => {
              const music = project.type === "project";
              const active = player.playing(project);
              const selected = project.path === selectedPath;
              return (
                <div key={project.path} className={"item" + (selected ? " selected" : "")}>
                  <button
                    className="project-button"
                    title={project.path}
                    aria-current={selected}
                    onClick={() => onSelect(project)}
                  >
                    <Cover project={project} />
                    <span className="row-info">
                      <strong className="project-title">{project.title}</strong>
                      <span className="project-path visually-hidden">{project.path}</span>
                      <span className="row-meta">
                        {music
                          ? (
                            <>
                              {project.project?.bpm} BPM<span className="dot" />
                              {clock(Math.round(project.duration))}
                            </>
                          )
                          : <span>{project.synth?.type || "SunSynth"}</span>}
                        {project.note && <BookOpen size={15} aria-label="制作ノートあり" />}
                        {project.createdOn && (
                          <time className="visually-hidden" dateTime={project.createdOn}>{project.createdOn}</time>
                        )}
                      </span>
                    </span>
                    {!music && <Piano size={20} className="muted" />}
                  </button>
                  {music && (
                    <button
                      className="row-play icon"
                      aria-label={project.title + (active ? " を一時停止" : " を再生")}
                      disabled={player.loading(project)}
                      onClick={() => {
                        onSelect(project, true);
                        player.toggle(project);
                      }}
                    >
                      {active ? <AudioLines /> : <Play size={16} fill="currentColor" />}
                    </button>
                  )}
                </div>
              );
            })}
          </section>
        ))}
        {!groups.length && projects.length > 0 && (
          <div className="empty-state">
            <p>該当する作品がありません</p>
            <button onClick={clear}>絞り込みを解除</button>
          </div>
        )}
      </div>
    </aside>
  );
}
