import type { ActionResolver, Command, ControlPort, ControlSpec, Result, Selection, Snapshot, Timeline, Track, TrackGroup } from "./control-contract.ts";

// Pure reference for a host. Only commit a 'replace' after preparing all inputs.
// A 'seek' is consumed once. It must never be restored as part of Selection.
export type Plan =
  | { type: "reject"; reason: "invalid" | "unavailable" | "stale" | "failed" }
  | { type: "unchanged" }
  | { type: "replace"; open: string[]; close: string[]; next: Selection }
  | { type: "update"; track?: string; next: Selection }
  | { type: "seek"; timeline: string; policy: Timeline["seek"]; at: number; play: boolean; next?: Selection };

function unique(entries: readonly { id: string; label?: string }[]) {
  return entries.length > 0 && new Set(entries.map(x => x.id)).size === entries.length &&
    entries.every(x => typeof x.id === "string" && /^[a-zA-Z0-9][\w.-]*$/.test(x.id) && (!("label" in x) || x.label?.trim()));
}

function allowed(group: TrackGroup, ids: readonly string[]) {
  if (!Array.isArray(ids) || !["one", "optional", "many"].includes(group.selection)) return false;
  if (group.selection === "one" && ids.length !== 1) return false;
  if (group.selection === "optional" && ids.length > 1) return false;
  return new Set(ids).size === ids.length && ids.every(id => group.tracks.some(t => t.id === id));
}

function checkedActions(track: Track) {
  const { actions = [], reviewActions = [] } = track;
  if (!Array.isArray(actions) || !Array.isArray(reviewActions)) throw Error("Invalid actions");
  const all = [...actions, ...reviewActions];
  if (all.length && !unique(all)) throw Error("Invalid or duplicate action ID");
  for (const action of all) {
    if (!action.label?.trim() || (action.role !== undefined && !action.role.trim()) ||
        (action.quick !== undefined && typeof action.quick !== "boolean")) throw Error("Invalid action");
    if (action.relatedTo !== undefined && !track.choices?.some(c => c.id === action.relatedTo)) throw Error("Unknown action choice");
  }
  return all;
}

// Resolve once per work so the UI and the command planner see the same actions.
export function sessionSpec(spec: ControlSpec, mode: "view" | "review" = "view"): ControlSpec {
  if (mode !== "view" && mode !== "review") throw Error("Unknown session mode");
  function project(track: Track): Track {
    if (track.reviewActions === undefined) return track;
    const actions = checkedActions(track);
    const { reviewActions, ...publicTrack } = track;
    return mode === "review" ? { ...publicTrack, actions } : publicTrack;
  }
  return { ...spec, groups: spec.groups.map(group => ({
    ...group, tracks: [project(group.tracks[0]), ...group.tracks.slice(1).map(project)],
  })) };
}

function defaults(track: Track, timelines: readonly Timeline[]) {
  const timeline = timelines.find(t => t.id === track.timeline);
  if (track.timeline !== undefined && !timeline) throw Error("Unknown timeline");
  const choices = track.choices ?? [];
  checkedActions(track);
  if (choices.length && !unique(choices)) throw Error("Duplicate choices");
  return Object.fromEntries(choices.map(c => {
    if ((c.shortLabel !== undefined && !c.shortLabel.trim()) || !unique(c.values) || !c.values.some(v => v.id === c.default)) throw Error("Invalid choice");
    return [c.id, c.default];
  }));
}

function validateChapterSets(spec: ControlSpec) {
  const sets = spec.chapterSets ?? [];
  if (!Array.isArray(sets) || (sets.length && !unique(sets))) throw Error("Duplicate chapter sets");
  for (const set of sets) {
    const timeline = spec.timelines.find(t => t.id === set.timeline);
    if (!timeline || !set.label?.trim() || !Array.isArray(set.variants) || !set.variants.length ||
        (set.role !== undefined && !set.role.trim())) throw Error("Invalid chapter set");
    const seen = new Set<string | undefined>();
    let owner: TrackGroup | undefined;
    for (const variant of set.variants) {
      const { track, items, pausedOffset = 0 } = variant;
      if (seen.has(track)) throw Error("Duplicate chapter variant");
      seen.add(track);
      if (track !== undefined) {
        // Two matching editions would make the destination of a jump ambiguous.
        const group = spec.groups.find(g => g.tracks.some(t => t.id === track && t.timeline === set.timeline));
        if (!group || (owner && (group !== owner || group.selection === "many"))) throw Error("Invalid chapter track");
        owner = group;
      }
      if (!Array.isArray(items) || !unique(items) || !Number.isFinite(pausedOffset) || pausedOffset < 0 ||
          items.some(({ at, label, pausedOffset: offset = 0 }, i) =>
            !Number.isFinite(offset) || offset < 0 || !label?.trim() || !Number.isFinite(at) || at < 0 ||
            at >= timeline.duration || (i > 0 && at <= items[i - 1].at))) throw Error("Invalid chapters");
    }
  }
}

// After JSON shape/version checks. Never auto-switch to another presentation.
export function initial(spec: ControlSpec, supported: readonly string[]): Selection {
  const tracks = spec.groups.flatMap(g => g.tracks);
  if (spec.version !== 1 || (tracks.length && !unique(tracks)) ||
      (spec.groups.length && !unique(spec.groups)) ||
      (spec.timelines.length && !unique(spec.timelines)) ||
      spec.timelines.some(t => !Number.isFinite(t.duration) || t.duration <= 0)) throw Error("Invalid work");
  validateChapterSets(spec);
  const choices = Object.fromEntries(tracks.map(t => [t.id, defaults(t, spec.timelines)]));
  const groups = Object.fromEntries(spec.groups.map(g => {
    if (!g.tracks.length || !allowed(g, g.initial)) throw Error("Invalid initial selection");
    const ids = g.initial.filter(id => supported.includes(id));
    if (!ids.length && g.selection === "one") throw Error("Required track unavailable");
    return [g.id, ids];
  }));
  return { groups, choices };
}

function active(spec: ControlSpec, selection: Selection) {
  return spec.groups.flatMap(g => g.tracks.filter(t => selection.groups[g.id].includes(t.id)));
}

// A track-specific edition wins over the shared edition. A missing
// edition hides just this index, leaving all other indexes available.
function chapterNavigation(spec: ControlSpec, state: Snapshot, tracks = active(spec, state.selection)) {
  const navigation = (spec.chapterSets ?? []).flatMap(({ variants, ...set }) => {
    if (!Object.hasOwn(state.clocks, set.timeline)) return [];
    const variant = variants.find(v => v.track !== undefined && tracks.some(t => t.id === v.track))
      ?? variants.find(v => v.track === undefined);
    if (!variant) return [];
    const at = state.clocks[set.timeline].at;
    const current = variant.items.findLast(c => c.at <= at)?.id ?? null;
    return [{ ...set, ...variant, current }];
  });
  const chapterSet = navigation.find(n => n.id === state.selection.chapterSet) ?? navigation[0];
  return { navigation, chapterSet };
}

function setChoice(selection: Selection, track: Track, id: string, value: string): Selection | undefined {
  const choice = track.choices?.find(c => c.id === id);
  if (!choice?.values.some(v => v.id === value)) return undefined;
  const old = selection.choices[track.id];
  if (old[id] === value) return selection;
  const choices = { ...selection.choices, [track.id]: { ...old, [id]: value } };
  return { ...selection, choices };
}

// Resolve on the input gesture, never during layout, rendering or restoration.
// Compile the entire response before touching the live clock or selection.
function invoke(spec: ControlSpec, state: Snapshot, track: Track, id: string, resolve?: ActionResolver): Plan {
  const invalid = { type: "reject", reason: "invalid" } as const;
  if (!track.actions?.some(a => a.id === id)) return invalid;
  if (typeof resolve !== "function") return { type: "reject", reason: "unavailable" };
  const timeline = spec.timelines.find(t => t.id === track.timeline);
  const clock = timeline && Object.hasOwn(state.clocks, timeline.id) ? state.clocks[timeline.id] : undefined;
  const choices = state.selection.choices[track.id];
  try {
    const effects = resolve(id, Object.freeze({
      track: track.id, choices: Object.freeze({ ...choices }),
      clock: timeline && clock && Object.freeze({ position: clock.at, duration: timeline.duration, playing: clock.playing }),
    }));
    if (!Array.isArray(effects) || effects.length > (track.choices?.length ?? 0) + 1) return invalid;
    let seek: Extract<Plan, { type: "seek" }> | undefined;
    let selection = state.selection;
    const changed = new Set<string>();
    for (const effect of effects) {
      if (effect?.type === "set") {
        if (changed.has(effect.choice) || Object.keys(effect).some(k => !["type", "choice", "value"].includes(k))) return invalid;
        changed.add(effect.choice);
        const next = setChoice(selection, track, effect.choice, effect.value);
        if (!next) return invalid;
        selection = next;
      } else if (effect?.type === "seek") {
        const { position, play = clock?.playing } = effect;
        if (seek || !timeline || !clock || !Number.isFinite(position) || position < 0 || position >= timeline.duration ||
            typeof play !== "boolean" || Object.keys(effect).some(k => !["type", "position", "play"].includes(k))) return invalid;
        seek = { type: "seek", timeline: timeline.id, policy: timeline.seek, at: position, play };
      } else return invalid;
    }
    if (selection === state.selection) return seek ?? { type: "unchanged" };
    return seek ? { ...seek, next: selection } : { type: "update", track: track.id, next: selection };
  } catch {
    return { type: "reject", reason: "failed" };
  }
}

export function plan(spec: ControlSpec, state: Snapshot, request: Command, revision: number,
    resolve?: ActionResolver): Plan {
  const { selection, supported, clocks } = state;
  const invalid = { type: "reject", reason: "invalid" } as const;
  const unavailable = { type: "reject", reason: "unavailable" } as const;
  if (revision !== state.revision) return { type: "reject", reason: "stale" };
  if (request.type === "select") {
    const g = spec.groups.find(g => g.id === request.group);
    if (!g || !allowed(g, request.tracks)) return invalid;
    if (request.tracks.some(id => !supported.includes(id))) return unavailable;
    // Canonical order also determines the layer order, independent of click order.
    const ids = g.tracks.filter(t => request.tracks.includes(t.id)).map(t => t.id);
    const old = selection.groups[g.id];
    const open = ids.filter(id => !old.includes(id)), close = old.filter(id => !ids.includes(id));
    if (!open.length && !close.length) return { type: "unchanged" };
    const groups = { ...selection.groups, [g.id]: ids };
    return { type: "replace", open, close, next: { ...selection, groups } };
  }
  if (request.type === "chapter" || request.type === "selectChapterSet") {
    const { navigation, chapterSet } = chapterNavigation(spec, state);
    const nav = navigation.find(n => n.id === request.set);
    if (!nav) return spec.chapterSets?.some(s => s.id === request.set) ? unavailable : invalid;
    if (request.type === "selectChapterSet") {
      if (chapterSet.id === nav.id) return { type: "unchanged" };
      return { type: "update", next: { ...selection, chapterSet: nav.id } };
    }
    const timeline = spec.timelines.find(t => t.id === nav.timeline)!;
    const clock = clocks[timeline.id];
    const i = nav.items.findIndex(c => c.id === request.id);
    if (i < 0) return invalid;
    const start = nav.items[i].at, end = nav.items[i + 1]?.at ?? timeline.duration;
    const still = start + (nav.items[i].pausedOffset ?? nav.pausedOffset ?? 0);
    return { type: "seek", timeline: timeline.id, policy: timeline.seek,
      at: clock.playing || still >= end ? start : still, play: clock.playing };
  }
  const track = active(spec, selection).find(t => t.id === request.track);
  if (!track) return unavailable;
  if (request.type === "invoke") return invoke(spec, state, track, request.action, resolve);
  if (request.type === "set") {
    const next = setChoice(selection, track, request.choice, request.value);
    if (!next) return invalid;
    return next === selection ? { type: "unchanged" } : { type: "update", track: track.id, next };
  }
  return unavailable;
}

// One possible compact player policy. The host chooses the actual widgets.
export function surface(spec: ControlSpec, state: Snapshot) {
  const { selection, supported } = state;
  const selectors = spec.groups.map(g => ({
    ...g, tracks: g.tracks.filter(t => supported.includes(t.id)), selected: selection.groups[g.id],
  })).filter(g => g.tracks.length > (g.selection === "one" ? 1 : 0));
  const quick = selectors.find(g => g.quick && g.selection === "one" && g.tracks.length === 2);
  const tracks = active(spec, selection);

  const actions = tracks.flatMap(t => (t.actions ?? []).map(a => ({
    ...a, track: t.id, command: { type: "invoke" as const, track: t.id, action: a.id },
    relatedTo: t.choices?.some(c => c.id === a.relatedTo && c.values.length > 1) ? a.relatedTo : undefined,
  })));
  const settings = tracks.flatMap(t => (t.choices ?? []).filter(c => c.values.length > 1)
    .map(c => ({ ...c, track: t.id, selected: selection.choices[t.id][c.id],
      actions: actions.filter(a => a.track === t.id && a.relatedTo === c.id) })));
  return { quick, menu: selectors.filter(g => g !== quick), settings, actions, ...chapterNavigation(spec, state, tracks) };
}

// Runtime profile for the current players: one picture at a time, one
// continuous soundtrack, one seekable clock. Do not advertise extra mixers.
type Scene = { id: string; duration: number; controls: ControlSpec; views: readonly {id: string}[] };
type Transport = { time: number; wanted: boolean; seek(at: number): void; play(): unknown; pause(): void };

export class SceneControls implements ControlPort {
  readonly spec: ControlSpec;
  readonly picture: TrackGroup;
  private readonly timeline: Timeline;
  private readonly supported: string[];
  private readonly clock: Transport;
  private readonly switchView: (source: string) => Promise<boolean>;
  private listeners = new Set<(snapshot: Snapshot) => void>();
  private selection: Selection;
  private version = 0;
  get revision() { return this.version; }
  private model?: ReturnType<typeof surface>;
  private pending = 0;
  private binding?: { source: string; resolve: ActionResolver };

  constructor(film: Scene, clock: Transport, switchView: (source: string) => Promise<boolean>,
      query = new URLSearchParams(), source?: string | null, mode: "view" | "review" = "view") {
    const spec = this.spec = sessionSpec(film.controls, mode);
    const picture = spec.groups.find(g => g.kind === "video" && g.role === "main");
    const audio = spec.groups.find(g => g.kind === "audio" && g.role === "main");
    const [timeline] = spec.timelines;
    if (spec.work !== film.id || !picture || picture.selection !== "one" ||
        !audio || audio.selection !== "one" || audio.tracks.length !== 1 ||
        audio.tracks[0].choices?.length || audio.tracks[0].actions?.length ||
        spec.timelines.length !== 1 || timeline.duration !== film.duration || timeline.seek !== "reconstruct" ||
        picture.tracks.length !== film.views.length ||
        !film.views.every(v => picture.tracks.some(t => t.source === v.id)) ||
        spec.groups.some(g => g !== picture && g !== audio && (g.selection === "one" || g.initial.length)) ||
        [...picture.tracks, ...audio.tracks].some(t => t.timeline !== timeline.id)) {
      throw Error("Unsupported scene controls");
    }
    this.picture = picture;
    this.timeline = timeline;
    this.clock = clock;
    this.switchView = switchView;
    this.supported = [...picture.tracks, ...audio.tracks].map(t => t.id);
    this.selection = initial(spec, this.supported);
    const requested = picture.tracks.find(t => t.source === source);
    if (requested) this.show(requested.source);
    // Link values belong to the requested view, even if two tracks reuse a choice ID.
    const track = this.track;
    for (const option of track.choices ?? []) {
      const value = query.get("choice." + option.id) ?? (option.queryKey ? query.get(option.queryKey) : null);
      if (value && option.values.some(v => v.id === value)) {
        this.selection = { ...this.selection, choices: { ...this.selection.choices,
          [track.id]: { ...this.selection.choices[track.id], [option.id]: value } } };
      }
    }
  }
  get track() {
    return this.picture.tracks.find(t => t.id === this.selection.groups[this.picture.id][0])!;
  }
  get values() { return this.selection.choices[this.track.id]; }
  read(): Snapshot {
    return { revision: this.revision, supported: this.supported, selection: this.selection,
      clocks: { [this.timeline.id]: { at: this.clock.time, playing: this.clock.wanted } } };
  }
  // Stable between changes. Chapter highlighting is sampled with the host clock.
  get ui() {
    if (this.model?.navigation.length) {
      const at = this.clock.time;
      if (this.model.navigation.some(n => (n.items.findLast(c => c.at <= at)?.id ?? null) !== n.current)) {
        this.model = undefined;
      }
    }
    return this.model ??= surface(this.spec, this.read());
  }
  subscribe(listener: (snapshot: Snapshot) => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
  private commit(next: Selection) {
    this.selection = next;
    this.version++;
    this.model = undefined;
    const snapshot = this.read();
    for (const listener of this.listeners) listener(snapshot);
  }
  // A renderer owns its binding until released, even across overlapping loads.
  bindActions(source: string, resolve: ActionResolver) {
    const binding = this.binding = { source, resolve };
    return () => { if (this.binding === binding) this.binding = undefined; };
  }
  // Called only after the graphics host accepts the newly loaded view.
  show(source: string) {
    const track = this.picture.tracks.find(t => t.source === source);
    if (!track) throw Error("Unknown presentation");
    if (track !== this.track) this.commit({ ...this.selection,
      groups: { ...this.selection.groups, [this.picture.id]: [track.id] } });
  }
  async dispatch(command: Command, revision = this.revision): Promise<Result> {
    const resolve = this.binding?.source === this.track.source ? this.binding.resolve : undefined;
    const action = plan(this.spec, this.read(), command, revision, resolve);
    if (action.type === "reject") return { status: "rejected", reason: action.reason };
    if (action.type === "unchanged") return { status: "unchanged", snapshot: this.read() };
    if (action.type === "replace") {
      const track = this.picture.tracks.find(t => t.id === action.open[0]);
      if (!track) return { status: "rejected", reason: "unavailable" };
      const token = ++this.pending;
      try {
        const ok = await this.switchView(track.source);
        if (token !== this.pending) return { status: "rejected", reason: "stale" };
        if (!ok) return { status: "rejected", reason: "failed" };
        this.show(track.source);
      } catch {
        return { status: "rejected", reason: token === this.pending ? "failed" : "stale" };
      }
    } else if (action.type === "update") {
      this.commit(action.next);
    } else {
      if (!action.play && this.clock.wanted) this.clock.pause();
      this.clock.seek(action.at);
      if (action.play && !this.clock.wanted) this.clock.play();
      // Choice subscribers must observe the new clock when effects are combined.
      if (action.next) this.commit(action.next);
    }
    return { status: "applied", snapshot: this.read() };
  }
}
