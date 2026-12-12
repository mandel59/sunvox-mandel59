import React, { useEffect, useMemo, useRef, useState } from "react";
import { buildGraphLayout, graphNodeSize } from "./project-graph.js";
import Instrument from "./Instrument.jsx";
import "./inspector.css";

const GRAPH_LABEL_INSET = 2;
const TIMELINE_LANE_HEIGHT = 32;
const TIMELINE_PATTERN_HEIGHT = 28;
const TIMELINE_PATTERN_Y_INSET = (TIMELINE_LANE_HEIGHT - TIMELINE_PATTERN_HEIGHT) / 2;
const TIMELINE_ICON_ONLY_LINE_LIMIT = 63;
const TIMELINE_Y_PADDING = 16;
const LEGACY_SUNSYNTH_RECIPE_PREFIX = "generated/recipes/sunsynth/";
const SUNVOX_EDIT_RECIPE_PREFIX = "generated/recipes/sunvox-edit/";
const MAIN_MODULE_GRAPH_ID = "main-module-graph";
const PROJECT_PROPERTIES_SECTION_ID = "project-properties-section";
function compact(value) {
  return value === undefined || value === null || value === "" ? "-" : value;
}

function sourceRecipeLink(sourceRecipe) {
  if (!sourceRecipe) {
    return undefined;
  }
  const path = sourceRecipe.path?.startsWith(LEGACY_SUNSYNTH_RECIPE_PREFIX)
    ? sourceRecipe.path.replace(LEGACY_SUNSYNTH_RECIPE_PREFIX, SUNVOX_EDIT_RECIPE_PREFIX)
    : sourceRecipe.path;
  return { ...sourceRecipe, path };
}

function moduleHexId(value) {
  return value.toString(16).toUpperCase().padStart(2, "0");
}

function embeddedGraphId(embedded, parentGraphId = MAIN_MODULE_GRAPH_ID) {
  const prefix = parentGraphId === MAIN_MODULE_GRAPH_ID ? "embedded" : `${parentGraphId}-embedded`;
  return svgId(`${prefix}-${embedded.hostModule}-${embedded.dataChunkIndex}-${embedded.hostName}`);
}

function embeddedTitle(embedded) {
  return embedded.document?.project?.name || embedded.document?.title || embedded.document?.path || "(unnamed)";
}

function embeddedTargetsForModule(embedded, hostModule, parentGraphId = MAIN_MODULE_GRAPH_ID) {
  return (embedded ?? [])
    .filter((entry) => entry.hostModule === hostModule)
    .map((entry) => ({
      dataChunkIndex: entry.dataChunkIndex,
      title: embeddedTitle(entry),
      _sectionId: embeddedGraphId(entry, parentGraphId),
      _graphId: embeddedGraphId(entry, parentGraphId),
    }));
}

function svgId(value) {
  return value.replaceAll(/[^A-Za-z0-9_-]/g, "-");
}

function flagList(flags) {
  if (!flags) {
    return [];
  }
  if (Array.isArray(flags)) {
    return flags;
  }
  return Object.entries(flags)
    .filter(([, value]) => value === true)
    .map(([name]) => name);
}

function visiblePatterns(project) {
  return (project.patterns ?? []).filter(
    (pattern) => pattern.eventCount > 0 || Boolean(pattern.name?.trim()) || isClonePattern(pattern),
  );
}

function patternCount(project) {
  return visiblePatterns(project).length;
}

function embeddedProjectCount(project) {
  return project.stats?.embeddedContainers ?? project.synth?.embeddedCount ?? project.embedded?.length;
}

function listedPatterns(project) {
  return visiblePatterns(project).filter((pattern) => !isClonePattern(pattern));
}

function isClonePattern(pattern) {
  return pattern.infoFlags?.clone === true;
}

function isIconOnlyTimelinePattern(pattern) {
  return pattern.lines <= TIMELINE_ICON_ONLY_LINE_LIMIT && Boolean(pattern.icon);
}

function timelinePatterns(project) {
  if (project.type !== "project") {
    return [];
  }
  return visiblePatterns(project).filter(
    (pattern) =>
      Number.isFinite(pattern.position?.x) &&
      Number.isFinite(pattern.position?.y) &&
      Number.isFinite(pattern.lines) &&
      pattern.lines > 0,
  );
}

function timelineLayout(project) {
  const patterns = timelinePatterns(project);
  if (!patterns.length) {
    return undefined;
  }
  const supertracks = Boolean(project.project?.flags?.supertracks);
  const minLine = Math.min(...patterns.map((pattern) => pattern.position.x));
  const maxLine = Math.max(...patterns.map((pattern) => pattern.position.x + pattern.lines));
  const minY = Math.min(...patterns.map((pattern) => pattern.position.y));
  const maxY = Math.max(...patterns.map((pattern) => pattern.position.y + TIMELINE_LANE_HEIGHT));
  const startLine = Math.floor(minLine / 64) * 64;
  const endLine = Math.ceil(maxLine / 64) * 64;
  const startY = Math.floor(minY / TIMELINE_LANE_HEIGHT) * TIMELINE_LANE_HEIGHT;
  const endY = Math.ceil(maxY / TIMELINE_LANE_HEIGHT) * TIMELINE_LANE_HEIGHT;
  const duration = Math.max(1, endLine - startLine);
  const ticks = [];
  for (let line = startLine; line <= endLine; line += 64) {
    ticks.push(line);
  }
  const laneGuides = [];
  if (supertracks) {
    const occupiedLanes = new Map();
    for (const pattern of patterns) {
      const lane = Math.max(0, Math.round(pattern.position.y / TIMELINE_LANE_HEIGHT));
      if (!occupiedLanes.has(lane)) {
        const laneTop = pattern.position.y - startY + TIMELINE_Y_PADDING;
        occupiedLanes.set(lane, {
          lane,
          y: pattern.position.y,
          label: String(lane),
          lineTop: laneTop,
          labelTop: laneTop + TIMELINE_LANE_HEIGHT / 2,
        });
      }
    }
    laneGuides.push(...[...occupiedLanes.values()].sort((a, b) => a.y - b.y || a.lane - b.lane));
  }
  return {
    startLine,
    endLine,
    startY,
    duration,
    ticks,
    laneGuides,
    patterns: patterns.sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x || a.index - b.index),
    width: duration,
    height: Math.max(96, endY - startY + TIMELINE_Y_PADDING * 2),
    supertracks,
  };
}

function percent(value) {
  return `${value.toFixed(3)}%`;
}

function rectEdgePoint(from, to, moduleScale) {
  const dx = to.position.x - from.position.x;
  const dy = to.position.y - from.position.y;
  if (dx === 0 && dy === 0) {
    return from.position;
  }
  const { halfWidth, halfHeight } = graphNodeSize(from, moduleScale);
  const tx = dx === 0 ? Number.POSITIVE_INFINITY : halfWidth / Math.abs(dx);
  const ty = dy === 0 ? Number.POSITIVE_INFINITY : halfHeight / Math.abs(dy);
  const ratio = Math.min(tx, ty);
  return {
    x: from.position.x + dx * ratio,
    y: from.position.y + dy * ratio,
  };
}

function graphEdgePoints(from, to, moduleScale) {
  const start = rectEdgePoint(from, to, moduleScale);
  const end = rectEdgePoint(to, from, moduleScale);
  return { x1: start.x, y1: start.y, x2: end.x, y2: end.y };
}

function classNames(...values) {
  return values.filter(Boolean).join(" ");
}

function moduleLinks(graph, moduleIndex) {
  return {
    inputs: graph.edges.filter((link) => link.to === moduleIndex),
    outputs: graph.edges.filter((link) => link.from === moduleIndex),
  };
}

function isGraphEdgeConnected(link, selectedModuleIndex) {
  return link.from === selectedModuleIndex || link.to === selectedModuleIndex;
}

function isGraphNodeConnected(graph, moduleIndex, selectedModuleIndex) {
  return graph.edges.some(
    (link) =>
      (link.from === selectedModuleIndex && link.to === moduleIndex) ||
      (link.to === selectedModuleIndex && link.from === moduleIndex),
  );
}

function ModuleGraphSvg({ graph, graphId, label = "Module graph", selectedModuleIndex, onSelectModule }) {
  const markerId = `${graphId}-arrow`;
  const selectedMarkerId = `${graphId}-arrow-selected`;
  const hasSelection = selectedModuleIndex !== undefined;
  return (
    <svg className="module-graph" viewBox={graph.viewBox} role="group" aria-label={label}>
      <defs>
        <marker
          id={markerId}
          markerHeight="10"
          markerUnits="userSpaceOnUse"
          markerWidth="10"
          orient="auto"
          refX="9"
          refY="5"
        >
          <path className="graph-arrow" d="M0,0 L10,5 L0,10 z" />
        </marker>
        <marker
          id={selectedMarkerId}
          markerHeight="10"
          markerUnits="userSpaceOnUse"
          markerWidth="10"
          orient="auto"
          refX="9"
          refY="5"
        >
          <path className="graph-arrow-selected" d="M0,0 L10,5 L0,10 z" />
        </marker>
      </defs>
      <g className="graph-edges">
        {graph.edges.map((link, index) => {
          const from = graph.nodes.find((module) => module.index === link.from);
          const to = graph.nodes.find((module) => module.index === link.to);
          const edge = graphEdgePoints(from, to, graph.moduleScale);
          const selected = hasSelection && isGraphEdgeConnected(link, selectedModuleIndex);
          return (
            <line
              key={`${link.from}-${link.to}-${index}`}
              className={classNames(
                "graph-edge",
                selected && "is-selected",
                hasSelection && !selected && "is-dimmed",
              )}
              x1={edge.x1}
              y1={edge.y1}
              x2={edge.x2}
              y2={edge.y2}
              markerEnd={`url(#${selected ? selectedMarkerId : markerId})`}
            >
              <title>
                {moduleHexId(link.from)} {link.fromName} to {moduleHexId(link.to)} {link.toName}
              </title>
            </line>
          );
        })}
      </g>
      <g className="graph-nodes">
        {graph.nodes.map((module) => {
          const clipId = `${graphId}-node-clip-${module.index}`;
          const { halfWidth, halfHeight } = graphNodeSize(module, graph.moduleScale);
          const nodeWidth = halfWidth * 2;
          const nodeHeight = halfHeight * 2;
          const selected = module.index === selectedModuleIndex;
          const connected = hasSelection && isGraphNodeConnected(graph, module.index, selectedModuleIndex);
          return (
            <g
              key={module.index}
              className={classNames(
                "graph-node",
                selected && "is-selected",
                connected && "is-connected",
              )}
              data-module-index={module.index}
              style={{ "--module-color": module.color }}
              transform={`translate(${module.position.x} ${module.position.y})`}
              onClick={() => onSelectModule?.(module.index)}
            >
              <clipPath id={clipId}>
                <rect
                  className="graph-node-clip"
                  x={-halfWidth}
                  y={-halfHeight}
                  width={nodeWidth}
                  height={nodeHeight}
                />
              </clipPath>
              <rect
                className="graph-node-focus-ring"
                x={-halfWidth - 3}
                y={-halfHeight - 3}
                width={nodeWidth + 6}
                height={nodeHeight + 6}
              />
              <rect
                className="graph-node-box"
                x={-halfWidth}
                y={-halfHeight}
                width={nodeWidth}
                height={nodeHeight}
              />
              <text
                className="graph-node-id"
                x={-halfWidth + GRAPH_LABEL_INSET}
                y={-halfHeight - 7}
              >
                {moduleHexId(module.index)}
              </text>
              <text
                className="graph-node-name"
                clipPath={`url(#${clipId})`}
                x={-halfWidth + GRAPH_LABEL_INSET}
                y={-halfHeight + 7}
              >
                {module.name}
              </text>
              <text
                className="graph-node-type"
                clipPath={`url(#${clipId})`}
                x={-halfWidth + GRAPH_LABEL_INSET}
                y={halfHeight - 6}
              >
                {module.type || module.kind}
              </text>
              <title>
                {moduleHexId(module.index)} {module.name} [{module.type || module.kind}]
              </title>
              <foreignObject
                className="graph-node-hit-area"
                x={-halfWidth - 3}
                y={-halfHeight - 3}
                width={nodeWidth + 6}
                height={nodeHeight + 6}
              >
                <button
                  type="button"
                  className="graph-node-button"
                  aria-label={`${moduleHexId(module.index)} ${module.name} ${module.type || module.kind}`}
                  aria-pressed={selected ? "true" : "false"}
                  data-module-index={module.index}
                />
              </foreignObject>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function ModuleReferencePill({ module, count, suffix, className, onSelect }) {
  const type = moduleReferenceType(module);
  const pillClassName = classNames("module-reference-pill", onSelect && "is-clickable", className);
  const pillContent = (
    <>
      <span className="module-reference-id">{moduleHexId(module.index)}</span>
      <span className="module-reference-name">{module.name}</span>
      {type ? <span className="module-reference-type">{type}</span> : null}
    </>
  );
  return (
    <span className="module-reference" style={{ "--module-color": module.color }}>
      {onSelect
        ? (
          <button
            type="button"
            className={pillClassName}
            aria-label={`Show module ${moduleHexId(module.index)} ${module.name} details`}
            onClick={() => onSelect(module)}
          >
            {pillContent}
          </button>
        )
        : <span className={pillClassName}>{pillContent}</span>}
      {count !== undefined ? <span className="module-reference-meta module-reference-count">{count}</span> : null}
      {suffix ? <span className="module-reference-meta">{suffix}</span> : null}
    </span>
  );
}

function moduleReferenceType(module) {
  if (!module.type || !module.name) {
    return module.type;
  }
  const normalizedName = module.name.toLowerCase();
  const normalizedType = module.type.toLowerCase();
  if (normalizedName === normalizedType || normalizedName.startsWith(normalizedType)) {
    return undefined;
  }
  return module.type;
}

function controllerDisplayValue(controller) {
  const value = controller.displayValue ?? controller.value;
  const suffix = controller.unit ? ` ${controller.unit}` : "";
  return `${value}${suffix}`;
}

function userControllerTarget(controller, targetModules = []) {
  const link = controller.link;
  if (!link || !Number.isInteger(link.module)) {
    return undefined;
  }
  const targetModule = targetModules.find((module) => module.index === link.module);
  const selectable = Boolean(targetModule);
  const module = {
    index: link.module,
    name: targetModule?.name ?? link._moduleName ?? `Module ${link.module}`,
    ...(targetModule?.type ?? link._moduleType ? { type: targetModule?.type ?? link._moduleType } : {}),
    ...(targetModule?.kind ? { kind: targetModule.kind } : {}),
    ...(targetModule?.color ? { color: targetModule.color } : {}),
    ...(targetModule?._graphId ? { _graphId: targetModule._graphId } : {}),
  };
  const controllerName = link._controllerLabel ?? link._controllerName ??
    (Number.isInteger(link.controller) ? `Controller ${link.controller}` : undefined);
  return { module, suffix: controllerName, selectable };
}

function controllerRows(controllers, userControllers, targetModules = []) {
  const rootRows = (controllers ?? []).map((controller) => ({
    key: `root-${controller.index}-${controller.path ?? ""}`,
    label: controller.label ?? controller.path ?? `Controller ${controller.index}`,
    path: controller.path,
    value: controllerDisplayValue(controller),
  }));
  const userRows = (userControllers ?? []).map((controller) => {
    const index = Number.isInteger(controller.index) ? controller.index : 0;
    return {
      key: `user-${index}-${controller.label ?? ""}`,
      label: controller.label ?? `User ${index + 1}`,
      value: controllerDisplayValue(controller),
      target: userControllerTarget(controller, targetModules),
    };
  });
  return [...rootRows, ...userRows];
}

function ControllerList({ controllers, userControllers, targetModules, onSelectModule }) {
  const rows = controllerRows(controllers, userControllers, targetModules);
  if (!rows.length) {
    return <span className="muted">none</span>;
  }
  return (
    <div className="controller-list">
      {rows.map((row) => (
        <div className="controller-row" key={row.key}>
          <span className="controller-label">{row.label}</span>
          <span className="controller-value" title={row.path}>
            {row.value}
          </span>
          {row.target
            ? (
              <span className="controller-target">
                <ModuleReferencePill
                  module={row.target.module}
                  suffix={row.target.suffix}
                  onSelect={row.target.selectable ? onSelectModule : undefined}
                />
              </span>
            )
            : null}
        </div>
      ))}
    </div>
  );
}

function dataChunkMeta(chunk) {
  const parts = [];
  if (chunk.count > 1) {
    parts.push(`x${chunk.count}`);
  }
  if (chunk.details?.length) {
    parts.push(chunk.details.slice(0, 2).join(", "));
  }
  return parts.join(" · ");
}

function DataChunkPill({ chunk, meta, onSelect }) {
  const className = classNames("data-chunk-pill", onSelect && "is-clickable");
  const content = (
    <>
      <span className="data-chunk-label">{chunk.label}</span>
      {meta ? <span className="data-chunk-meta">{meta}</span> : null}
    </>
  );
  if (onSelect) {
    return (
      <button type="button" className={className} onClick={onSelect}>
        {content}
      </button>
    );
  }
  return <span className={className}>{content}</span>;
}

function DataChunkList({ chunks, embeddedTargets = [], onSelectEmbeddedTarget }) {
  if (!chunks?.length) {
    return <span className="muted">none</span>;
  }
  return (
    <div className="data-chunk-list">
      {(chunks ?? []).flatMap((chunk) => {
        const key = `${chunk.name}-${chunk.indexes?.join("-") ?? ""}`;
        if (!embeddedTargets.length || !onSelectEmbeddedTarget) {
          return <DataChunkPill key={key} chunk={chunk} meta={dataChunkMeta(chunk)} />;
        }
        const indexes = new Set(chunk.indexes ?? []);
        const targets = embeddedTargets.filter((target) => !indexes.size || indexes.has(target.dataChunkIndex));
        if (!targets.length) {
          return <DataChunkPill key={key} chunk={chunk} meta={dataChunkMeta(chunk)} />;
        }
        return targets.map((target) => (
          <DataChunkPill
            key={`${key}-${target.dataChunkIndex}`}
            chunk={chunk}
            meta={target.title}
            onSelect={() => onSelectEmbeddedTarget(target)}
          />
        ));
      })}
    </div>
  );
}

function GraphLinkList({ graph, links, direction, onSelectModule }) {
  if (!links.length) {
    return <span className="muted">none</span>;
  }
  return (
    <div className="graph-detail-links">
      {links.map((link, index) => {
        const moduleIndex = direction === "input" ? link.from : link.to;
        const moduleName = direction === "input" ? link.fromName : link.toName;
        const slot = direction === "input" ? link.toSlot : link.fromSlot;
        const module = graph.nodes.find((candidate) => candidate.index === moduleIndex) ?? {
          index: moduleIndex,
          name: moduleName,
          color: undefined,
          type: undefined,
        };
        return (
          <ModuleReferencePill
            key={`${direction}-${moduleIndex}-${slot ?? index}`}
            module={module}
            suffix={slot !== undefined ? `slot ${slot}` : undefined}
            onSelect={onSelectModule}
          />
        );
      })}
    </div>
  );
}

function ModuleGraphDetail({
  graph,
  selectedModuleIndex,
  onSelectModule,
  controllerTargetModules,
  dataChunkTargets,
}) {
  const module = graph.nodes.find((candidate) => candidate.index === selectedModuleIndex) ??
    graph.nodes.find((candidate) => candidate.flags?.includes("selected")) ??
    graph.nodes[0];
  const selected = module.index === selectedModuleIndex;
  const { inputs, outputs } = moduleLinks(graph, module.index);
  const targetModules = controllerTargetModules?.(module) ?? graph.nodes;
  const embeddedTargets = dataChunkTargets?.(module) ?? [];
  const controllerCount = controllerRows(module.controllers, module.userControllers, targetModules).length;
  return (
    <aside className="graph-detail" aria-label="Selected module details">
      <div className="graph-detail-heading">
        <ModuleReferencePill module={module} className="graph-detail-module-pill" />
      </div>
      {!selected ? <p className="graph-detail-hint">Select a node to inspect links.</p> : null}
      <div className="graph-detail-section">
        <h4>Controllers {controllerCount ? `(${controllerCount})` : ""}</h4>
        <ControllerList
          controllers={module.controllers}
          userControllers={module.userControllers}
          targetModules={targetModules}
          onSelectModule={onSelectModule}
        />
      </div>
      <div className="graph-detail-section">
        <h4>Data</h4>
        <DataChunkList
          chunks={module.dataChunks}
          embeddedTargets={embeddedTargets}
          onSelectEmbeddedTarget={onSelectModule}
        />
      </div>
      <div className="graph-detail-section">
        <h4>Inputs</h4>
        <GraphLinkList graph={graph} links={inputs} direction="input" onSelectModule={onSelectModule} />
      </div>
      <div className="graph-detail-section">
        <h4>Outputs</h4>
        <GraphLinkList graph={graph} links={outputs} direction="output" onSelectModule={onSelectModule} />
      </div>
    </aside>
  );
}

function defaultSelectedGraphModule(graph) {
  return graph.nodes.find((module) => module.flags?.includes("selected"))?.index ?? graph.nodes[0]?.index;
}

function ModuleGraphPanel({
  graph,
  graphId,
  label = "Module graph",
  focusRequest,
  controllerTargetModules,
  dataChunkTargets,
  onSelectModuleTarget,
}) {
  const [selectedModuleIndex, setSelectedModuleIndex] = useState(() => defaultSelectedGraphModule(graph));
  const graphRef = useRef(null);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setSelectedModuleIndex(defaultSelectedGraphModule(graph));
  }, [graph]);

  useEffect(() => {
    if (focusRequest?.graphId !== graphId || !Number.isInteger(focusRequest.moduleIndex)) {
      return;
    }
    if (!graph.nodes.some((module) => module.index === focusRequest.moduleIndex)) {
      return;
    }
    setSelectedModuleIndex(focusRequest.moduleIndex);
    window.requestAnimationFrame(() => {
      graphRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  }, [focusRequest, graph, graphId]);

  function selectModule(module) {
    if ((module._sectionId || module._graphId) && module._graphId !== graphId && onSelectModuleTarget) {
      onSelectModuleTarget(module);
      return;
    }
    if (!Number.isInteger(module.index)) {
      return;
    }
    setSelectedModuleIndex(module.index);
  }

  return (
    <div className="graph-workspace" ref={graphRef} data-graph-id={graphId}>
      <div className="graph-picker">
        <select
          aria-label="モジュールを選択"
          value={selectedModuleIndex ?? ""}
          onChange={(e) => setSelectedModuleIndex(Number(e.target.value))}
        >
          {graph.nodes.map((node) => (
            <option key={node.index} value={node.index}>
              {moduleHexId(node.index)}
              {node.name} / {node.type ?? node.kind}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setZoomed(!zoomed)} aria-pressed={zoomed}>
          {zoomed ? "全体表示" : "拡大"}
        </button>
      </div>
      <div className={classNames("graph-panel", zoomed && "zoomed")}>
        <ModuleGraphSvg
          graph={graph}
          graphId={graphId}
          label={label}
          selectedModuleIndex={selectedModuleIndex}
          onSelectModule={setSelectedModuleIndex}
        />
      </div>
      <ModuleGraphDetail
        graph={graph}
        selectedModuleIndex={selectedModuleIndex}
        onSelectModule={selectModule}
        controllerTargetModules={controllerTargetModules}
        dataChunkTargets={dataChunkTargets}
      />
    </div>
  );
}

function ModuleGraphSection({ project, focusRequest, onSelectModuleTarget }) {
  const graph = useMemo(() => buildGraphLayout(project), [project]);
  const storedModules = project.project?.moduleCount;
  if (!graph) {
    return <p className="muted">表示できる配線がありません。</p>;
  }
  function controllerTargetModules(module) {
    const embeddedTargets = embeddedTargetsForModule(project.embedded, module.index);
    const embeddedModules = (project.embedded ?? [])
      .filter((embedded) => embeddedTargets.some((target) => target.dataChunkIndex === embedded.dataChunkIndex))
      .flatMap((embedded) =>
        (embedded.document?.modules ?? []).map((target) => ({ ...target, _graphId: embeddedGraphId(embedded) }))
      );
    return [
      ...embeddedModules,
      ...graph.nodes.map((target) => ({ ...target, _graphId: MAIN_MODULE_GRAPH_ID })),
    ];
  }
  function dataChunkTargets(module) {
    return embeddedTargetsForModule(project.embedded, module.index);
  }
  return (
    <section className="section-grid" aria-labelledby="graph-heading">
      <h3 id="graph-heading">Module Graph</h3>
      {storedModules !== undefined ? <p className="section-meta">Stored modules {compact(storedModules)}</p> : null}
      <ModuleGraphPanel
        graph={graph}
        graphId={MAIN_MODULE_GRAPH_ID}
        focusRequest={focusRequest}
        controllerTargetModules={controllerTargetModules}
        dataChunkTargets={dataChunkTargets}
        onSelectModuleTarget={onSelectModuleTarget}
      />
    </section>
  );
}

function PropertyRow({ label, value }) {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  return (
    <div className="property-row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function FlagPills({ flags }) {
  const entries = flagList(flags);
  if (!entries.length) {
    return <span className="muted">none</span>;
  }
  return (
    <div className="property-flags">
      {entries.map((flag) => (
        <span className="property-flag" key={flag}>
          {flag}
        </span>
      ))}
    </div>
  );
}

function synthControllerTargetModules(project) {
  const embeddedModules = (project.embedded ?? []).flatMap((embedded) =>
    (embedded.document?.modules ?? []).map((module) => ({ ...module, _graphId: embeddedGraphId(embedded) }))
  );
  return embeddedModules.length
    ? embeddedModules
    : (project.modules ?? []).map((module) => ({ ...module, _graphId: MAIN_MODULE_GRAPH_ID }));
}

function formatCatalogNumber(value, suffix = "", digits = 0) {
  if (!Number.isFinite(value)) {
    return undefined;
  }
  return `${digits ? value.toFixed(digits) : Math.round(value)}${suffix}`;
}

function formatCatalogLevel(level) {
  if (!level) {
    return undefined;
  }
  const rms = Number.isFinite(level.rms) ? `${level.rms.toFixed(2)} RMS` : undefined;
  return [level.loudness, rms].filter(Boolean).join(" / ");
}

function catalogStatusLabel(catalog) {
  return catalog?.deployment?.previewOnly ? "preview-only" : undefined;
}

function CatalogOptionalRow({ label, value }) {
  return value ? <PropertyRow label={label} value={value} /> : null;
}

function CatalogSection({ catalog }) {
  const measurement = catalog?.measurement;
  const sourceRecipe = sourceRecipeLink(catalog?.sourceRecipe);
  if (!catalog) {
    return null;
  }
  return (
    <section className="section-grid" aria-labelledby="catalog-heading">
      <h3 id="catalog-heading">Catalog</h3>
      <div className="properties-panel">
        <dl className="property-grid">
          <CatalogOptionalRow label="Status" value={catalogStatusLabel(catalog)} />
          {sourceRecipe
            ? <PropertyRow label="Source" value={<a href={sourceRecipe.path}>{sourceRecipe.name}</a>} />
            : null}
          {measurement
            ? (
              <>
                <PropertyRow label="Probe" value={measurement.input?.id} />
                <PropertyRow label="Level" value={formatCatalogLevel(measurement.level)} />
                <CatalogOptionalRow
                  label="Body"
                  value={[
                    formatCatalogNumber(measurement.spectrum?.bodyCentroidHz, "Hz"),
                    formatCatalogNumber(measurement.spectrum?.bodyInharmonicityCents, "c", 1),
                  ]
                    .filter(Boolean)
                    .join(" / ")}
                />
                <CatalogOptionalRow
                  label="Envelope"
                  value={[
                    formatCatalogNumber(measurement.envelope?.attackMs, "ms atk"),
                    measurement.envelope?.releaseMs === undefined
                      ? measurement.envelope?.releaseStatus
                      : formatCatalogNumber(measurement.envelope.releaseMs, "ms rel"),
                  ]
                    .filter(Boolean)
                    .join(" / ")}
                />
              </>
            )
            : null}
        </dl>
        {measurement?.tags?.length
          ? (
            <div className="property-block">
              <h4>Tags</h4>
              <FlagPills flags={measurement.tags} />
            </div>
          )
          : null}
      </div>
    </section>
  );
}

function ProjectPropertiesSection({ project, onSelectModuleTarget }) {
  const projectInfo = project.project;
  const synthInfo = project.synth;
  const timeline = projectInfo?.timeline;
  const targetModules = synthInfo ? synthControllerTargetModules(project) : project.modules;
  const synthEmbeddedTargets = synthInfo ? embeddedTargetsForModule(project.embedded, synthInfo.index ?? 0) : [];
  if (!projectInfo && !synthInfo) {
    return null;
  }

  return (
    <section id={PROJECT_PROPERTIES_SECTION_ID} className="section-grid" aria-labelledby="properties-heading">
      <h3 id="properties-heading">{project.type === "synth" ? "Synth Properties" : "Project Properties"}</h3>
      <div className={classNames("properties-panel", project.type === "synth" && "is-synth")}>
        {projectInfo
          ? (
            <>
              <dl className="property-grid">
                <PropertyRow
                  label="Created"
                  value={project.createdOn ? <time dateTime={project.createdOn}>{project.createdOn}</time> : undefined}
                />
                <PropertyRow label="BPM" value={projectInfo.bpm} />
                <PropertyRow label="Speed" value={projectInfo.speed} />
                <PropertyRow label="Global volume" value={projectInfo.globalVolume} />
                <PropertyRow
                  label="Timeline grid"
                  value={timeline ? `${compact(timeline.grid)} / ${compact(timeline.grid2)}` : undefined}
                />
              </dl>
              <div className="property-block">
                <h4>Flags</h4>
                <FlagPills flags={projectInfo.flags} />
              </div>
            </>
          )
          : null}
        {synthInfo
          ? (
            <>
              <ModuleReferencePill module={synthInfo} className="graph-detail-module-pill" />
              <div className="property-block">
                <h4>Data</h4>
                <DataChunkList
                  chunks={synthInfo.dataChunks}
                  embeddedTargets={synthEmbeddedTargets}
                  onSelectEmbeddedTarget={onSelectModuleTarget}
                />
              </div>
              <div className="property-block">
                <h4>Flags</h4>
                <FlagPills flags={synthInfo.flags} />
              </div>
              <div className="property-block is-controllers">
                <h4>Controllers</h4>
                <ControllerList
                  controllers={synthInfo.controllers}
                  userControllers={synthInfo.userControllers}
                  targetModules={targetModules}
                  onSelectModule={onSelectModuleTarget}
                />
              </div>
            </>
          )
          : null}
      </div>
    </section>
  );
}

function TimelinePattern({ pattern, layout }) {
  const primaryModule = pattern.moduleReferences?.[0];
  const left = ((pattern.position.x - layout.startLine) / layout.duration) * 100;
  const width = (pattern.lines / layout.duration) * 100;
  const top = pattern.position.y - layout.startY + TIMELINE_Y_PADDING + TIMELINE_PATTERN_Y_INSET;
  const clone = isClonePattern(pattern);
  const iconOnly = isIconOnlyTimelinePattern(pattern);
  return (
    <div
      className={`timeline-pattern${clone ? " is-clone" : ""}${iconOnly ? " is-icon-only" : ""}`}
      data-pattern-index={pattern.index}
      data-pattern-lines={pattern.lines}
      style={{
        "--pattern-color": primaryModule?.color,
        left: percent(left),
        top: `${top}px`,
        width: percent(width),
      }}
      title={`#${pattern.index} ${pattern.name || "(unnamed)"}${
        clone ? ` clone of #${pattern.parent}` : ""
      } lines=${pattern.lines} events=${pattern.eventCount}`}
    >
      {pattern.icon
        ? (
          <img
            className="timeline-pattern-icon"
            src={pattern.icon.src}
            width={pattern.icon.width}
            height={pattern.icon.height}
            alt=""
            aria-hidden="true"
          />
        )
        : null}
      {iconOnly ? null : (
        <span className="timeline-pattern-label">
          #{pattern.index} {pattern.name || "(unnamed)"}
        </span>
      )}
    </div>
  );
}

function TimelineSection({ project }) {
  const layout = useMemo(() => timelineLayout(project), [project]);
  if (!layout) {
    return null;
  }
  return (
    <section className="section-grid" aria-labelledby="timeline-heading">
      <h3 id="timeline-heading">Timeline</h3>
      <div
        className="timeline-panel"
        role="img"
        aria-label={`${project.title} ${layout.supertracks ? "supertracks" : "classic"} timeline`}
      >
        <div className="timeline-canvas" style={{ "--timeline-width": `${layout.width}px` }}>
          <div className="timeline-header">
            <div className="timeline-lane-label" />
            <div className="timeline-axis">
              {layout.ticks.map((line) => (
                <span
                  className="timeline-tick-label"
                  key={line}
                  style={{ left: percent(((line - layout.startLine) / layout.duration) * 100) }}
                >
                  {line}
                </span>
              ))}
            </div>
          </div>
          <div className="timeline-body" style={{ height: `${layout.height}px` }}>
            <div className="timeline-lane-column">
              {layout.laneGuides.map((lane) => (
                <span
                  className="timeline-lane-number"
                  key={lane.lane}
                  style={{ top: `${lane.labelTop}px` }}
                  aria-label={`Supertrack ${lane.label}`}
                >
                  {lane.label}
                </span>
              ))}
            </div>
            <div className="timeline-plot">
              {layout.ticks.map((line) => (
                <span
                  className="timeline-grid-line"
                  key={line}
                  style={{ left: percent(((line - layout.startLine) / layout.duration) * 100) }}
                />
              ))}
              {layout.laneGuides.map((lane) => (
                <span className="timeline-lane-guide" key={lane.lane} style={{ top: `${lane.lineTop}px` }} />
              ))}
              {layout.patterns.map((pattern) => (
                <TimelinePattern key={pattern.index} pattern={pattern} layout={layout} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PatternList({ patterns, graphId, onSelectModuleTarget }) {
  return (
    <div className="pattern-grid">
      {patterns.map((pattern) => {
        const moduleReferences = pattern.moduleReferences ?? [];
        return (
          <div className="pattern-row" key={pattern.index}>
            <div className="pattern-title">
              {pattern.icon
                ? (
                  <img
                    className="pattern-icon"
                    src={pattern.icon.src}
                    width={pattern.icon.width}
                    height={pattern.icon.height}
                    alt=""
                    aria-hidden="true"
                  />
                )
                : null}
              <span className="pattern-name">
                #{pattern.index} {pattern.name || "(unnamed)"}
              </span>
            </div>
            <div className="pattern-meta">
              lines={compact(pattern.lines)} tracks={compact(pattern.tracks)} events={compact(pattern.eventCount)}
            </div>
            {moduleReferences.length
              ? (
                <div className="module-reference-list" aria-label={`Modules used by pattern ${pattern.index}`}>
                  {moduleReferences.map((module) => {
                    const targetModule = graphId ? { ...module, _graphId: graphId } : module;
                    return (
                      <ModuleReferencePill
                        key={module.index}
                        module={targetModule}
                        count={module.eventCount}
                        onSelect={onSelectModuleTarget}
                      />
                    );
                  })}
                </div>
              )
              : null}
          </div>
        );
      })}
    </div>
  );
}

function PatternSection({ project, onSelectModuleTarget }) {
  const patterns = listedPatterns(project);
  const storedPatterns = project.project?.patternCount;
  if (!patterns.length && storedPatterns === undefined) {
    return null;
  }
  return (
    <section className="section-grid" aria-labelledby="patterns-heading">
      <h3 id="patterns-heading">Patterns</h3>
      {storedPatterns !== undefined ? <p className="section-meta">Stored patterns {compact(storedPatterns)}</p> : null}
      {patterns.length
        ? (
          <PatternList
            patterns={patterns}
            graphId={MAIN_MODULE_GRAPH_ID}
            onSelectModuleTarget={onSelectModuleTarget}
          />
        )
        : <p className="muted">No listed source patterns.</p>}
    </section>
  );
}

function EmbeddedSection({ project, focusRequest, onSelectModuleTarget }) {
  const embeddedCount = embeddedProjectCount(project);
  if (!project.embedded.length && embeddedCount === undefined) {
    return null;
  }
  return (
    <section className="section-grid" aria-labelledby="embedded-heading">
      <h3 id="embedded-heading">Embedded</h3>
      {embeddedCount !== undefined ? <p className="section-meta">Embedded projects {compact(embeddedCount)}</p> : null}
      {project.embedded.length
        ? (
          <div className="embedded-grid">
            {project.embedded.map((embedded) => (
              <EmbeddedProject
                key={`${embedded.hostModule}-${embedded.dataChunkIndex}`}
                embedded={embedded}
                hostTarget={project.type === "synth"
                  ? { _sectionId: PROJECT_PROPERTIES_SECTION_ID }
                  : { _graphId: MAIN_MODULE_GRAPH_ID }}
                focusRequest={focusRequest}
                onSelectModuleTarget={onSelectModuleTarget}
              />
            ))}
          </div>
        )
        : <p className="muted">No embedded projects.</p>}
    </section>
  );
}

function EmbeddedProject(
  { embedded, parentGraphId = MAIN_MODULE_GRAPH_ID, hostTarget, focusRequest, onSelectModuleTarget },
) {
  const graph = useMemo(() => buildGraphLayout(embedded.document), [embedded.document]);
  const patterns = listedPatterns(embedded.document);
  const childEmbedded = embedded.document.embedded ?? [];
  const graphId = embeddedGraphId(embedded, parentGraphId);
  const title = embedded.document.project?.name || embedded.document.title || embedded.document.path || "(unnamed)";
  const hostModule = {
    index: embedded.hostModule,
    name: embedded.hostName,
    kind: embedded.hostKind,
    type: embedded.hostType,
    color: embedded.hostColor,
    ...hostTarget,
  };
  function controllerTargetModules(module) {
    const childTargets = embeddedTargetsForModule(childEmbedded, module.index, graphId);
    const embeddedModules = childEmbedded
      .filter((child) => childTargets.some((target) => target.dataChunkIndex === child.dataChunkIndex))
      .flatMap((child) =>
        (child.document?.modules ?? []).map((target) => ({ ...target, _graphId: embeddedGraphId(child, graphId) }))
      );
    return [
      ...embeddedModules,
      ...(graph?.nodes ?? []).map((target) => ({ ...target, _graphId: graphId })),
    ];
  }
  function dataChunkTargets(module) {
    return embeddedTargetsForModule(childEmbedded, module.index, graphId);
  }
  return (
    <article id={graphId} className="embedded-row">
      <div className="embedded-header">
        <div>
          <span className="embedded-title">{title}</span>
          <div className="embedded-host">
            <ModuleReferencePill module={hostModule} onSelect={onSelectModuleTarget} />
          </div>
        </div>
        <div className="module-meta">
          modules={embedded.document.stats.activeModules} links={embedded.document.stats.links} patterns=
          {patternCount(embedded.document)}
        </div>
      </div>
      {graph
        ? (
          <ModuleGraphPanel
            graph={graph}
            graphId={graphId}
            label={`Embedded module graph for ${title}`}
            focusRequest={focusRequest}
            controllerTargetModules={controllerTargetModules}
            dataChunkTargets={dataChunkTargets}
            onSelectModuleTarget={onSelectModuleTarget}
          />
        )
        : null}
      {patterns.length
        ? (
          <section className="embedded-patterns" aria-label={`${title} patterns`}>
            <h4>Patterns</h4>
            <PatternList patterns={patterns} graphId={graphId} onSelectModuleTarget={onSelectModuleTarget} />
          </section>
        )
        : null}
      {childEmbedded.length
        ? (
          <section className="embedded-nested" aria-label={`${title} embedded projects`}>
            <h4>Embedded</h4>
            <div className="embedded-grid">
              {childEmbedded.map((child) => (
                <EmbeddedProject
                  key={`${graphId}-${child.hostModule}-${child.dataChunkIndex}`}
                  embedded={child}
                  parentGraphId={graphId}
                  hostTarget={{ _graphId: graphId }}
                  focusRequest={focusRequest}
                  onSelectModuleTarget={onSelectModuleTarget}
                />
              ))}
            </div>
          </section>
        )
        : null}
    </article>
  );
}

export default function Inspector({ project, panel, onPanel }) {
  const [graphFocusRequest, setGraphFocusRequest] = useState();
  const synth = project.type === "synth";

  function selectModuleTarget(module) {
    if (module?._sectionId) {
      onPanel(module._sectionId === PROJECT_PROPERTIES_SECTION_ID ? "info" : "embedded");
      requestAnimationFrame(() => document.getElementById(module._sectionId)?.scrollIntoView({ block: "start" }));
    } else if (Number.isInteger(module?.index)) {
      const graphId = module._graphId ?? MAIN_MODULE_GRAPH_ID;
      onPanel(graphId === MAIN_MODULE_GRAPH_ID ? "graph" : "embedded");
      setGraphFocusRequest({ graphId, moduleIndex: module.index });
    }
  }

  const graphProps = { project, focusRequest: graphFocusRequest, onSelectModuleTarget: selectModuleTarget };
  const properties = <ProjectPropertiesSection project={project} onSelectModuleTarget={selectModuleTarget} />;
  return (
    <>
      {synth && <Instrument project={project} visible={panel === "instrument"} />}
      <div hidden={panel !== "info"}>
        <div className="section-grid">
          {properties}
          <CatalogSection catalog={project.catalog} />
          <div className="project-files">
            <code>{project.path}</code>
            {project.sourceRecipe && (
              <a href={sourceRecipeLink(project.sourceRecipe).path} target="_blank" rel="noopener noreferrer">
                レシピを開く ↗
              </a>
            )}
          </div>
        </div>
      </div>
      {panel === "graph" && <ModuleGraphSection {...graphProps} />}
      {panel === "score" && (
        <div className="section-grid">
          <TimelineSection project={project} />
          <PatternSection project={project} onSelectModuleTarget={selectModuleTarget} />
        </div>
      )}
      {panel === "embedded" && <EmbeddedSection {...graphProps} />}
    </>
  );
}
