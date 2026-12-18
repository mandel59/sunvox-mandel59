import assert from "node:assert/strict";
import test from "node:test";
import { review } from "../video/catalog.mjs";
import { filmFor } from "../generated/recipes/video/tidewire/recipe.mjs";
import { resolveAction, transitions } from "../generated/recipes/video/tidewire/journey.mjs";
import { initial, plan, surface, sessionSpec, SceneControls } from "../video/scene-controls.ts";

const film = filmFor(review.find(v => v.slug === "tidewire"));
// These planner cases include the review-only transition command.
const spec = sessionSpec(film.controls, "review");
const choose = (group, ...tracks) => ({ type: "select", group, tracks });
const ride = choose("picture", "ride");
const set = value => ({ type: "set", track: "ride", choice: "transition", value });
const chapter = (set, id) => ({ type: "chapter", set, id });
const selectIndex = set => ({ type: "selectChapterSet", set });
const preview = { type: "invoke", track: "ride", action: "preview-transition" };
const now = (at = 75.3, playing = false) => ({ show: { at, playing } });
function state(work = spec, clocks = now(), supported = work.groups.flatMap(g => g.tracks.map(t => t.id))) {
  return { revision: 1, supported, selection: initial(work, supported), clocks };
}
function apply(work, old, command) {
  const result = plan(work, old, command, old.revision);
  assert.ok(result.next);
  return { ...old, selection: result.next, revision: old.revision + 1 };
}

test("Tidewire uses both picture edits and exposes one shortcut", () => {
  const before = state(spec, now(70));
  const flat = surface(spec, before);
  assert.deepEqual(flat.quick.tracks.map(t => t.label), ["2D", "3D"]);
  assert.deepEqual(flat.menu, []);
  assert.deepEqual(flat.settings, []);
  assert.deepEqual(flat.actions, []);
  assert.equal(flat.navigation[0].items.length, 13);
  assert.equal(flat.navigation[0].current, "whale");
  const result = plan(spec, before, ride, 1);
  assert.deepEqual(result.open, ["ride"]);
  assert.deepEqual(result.close, ["flat"]);
  assert.strictEqual(result.next.groups.sound, before.selection.groups.sound);
  const world = surface(spec, { ...before, selection: result.next });
  assert.equal(world.navigation[0].items.length, 13);
  assert.equal(world.navigation[0].current, "whale");
  assert.equal(world.settings[0].selected, "fade");
  assert.deepEqual(world.actions.map(a => a.command), [preview]);
  assert.deepEqual(world.settings[0].actions, world.actions);
  assert.deepEqual(world.settings[0].values.map(v => v.label), Object.values(transitions));
  assert.equal(surface(spec, state(spec, now(), ["flat", "music"])).quick, undefined);
});

test("the chosen chapter set survives track changes without moving or restarting the clock", async () => {
  const clock = { time: 70, wanted: true, seek(at) { this.time = at; },
    play() { assert.fail("restarted audio"); }, pause() { assert.fail("paused audio"); } };
  const port = new SceneControls(film, clock, async () => true);
  assert.deepEqual(port.ui.navigation.map(n => n.label), ["沿線の風景", "楽曲の構成"]);
  assert.equal(port.ui.chapterSet.current, "whale");
  assert.equal((await port.dispatch(selectIndex("scenes"))).status, "unchanged");
  assert.equal((await port.dispatch(selectIndex("unknown"))).reason, "invalid");
  await port.dispatch(selectIndex("music"));
  const music = port.ui.chapterSet;
  assert.equal(music.current, "shore");
  assert.equal(music.items.length, 14);
  assert.equal((await port.dispatch(chapter("scenes", "whale"), 0)).reason, "stale");
  await port.dispatch(ride);
  assert.equal(port.ui.chapterSet.items, music.items);
  assert.equal(port.ui.chapterSet.current, "shore");
  assert.equal(port.ui.navigation[0].current, "whale");
  assert.equal(clock.time, 70);
  assert.equal(clock.wanted, true);
  clock.time = 73;
  assert.equal(port.ui.chapterSet.current, "open-sea");
  await port.dispatch(selectIndex("scenes"));
  assert.equal(clock.time, 73);
  assert.equal(port.ui.chapterSet.current, "whale");
  await port.dispatch(chapter("scenes", "whale"));
  assert.equal(clock.time, 68);
  await port.dispatch(choose("picture", "flat"));
  await port.dispatch(chapter("scenes", "whale"));
  assert.equal(clock.time, 68);
  await port.dispatch(ride);
  clock.wanted = false;
  await port.dispatch(selectIndex("music"));
  await port.dispatch(chapter("music", "tunnel"));
  assert.equal(clock.time, 48, "pausedOffset is local to the scene variant");
  await port.dispatch(selectIndex("scenes"));
  await port.dispatch(chapter("scenes", "tunnel"));
  assert.equal(clock.time, 45);
});

test("a missing edition falls back to the shared one or hides the unavailable set", () => {
  const work = structuredClone(spec);
  const [scenes] = work.chapterSets;
  const base = state(work);
  const s = apply(work, base, ride);
  scenes.variants.pop();
  assert.deepEqual(surface(work, s).navigation.map(n => n.id), ["music"]);
  assert.equal(surface(work, s).chapterSet.id, "music");
  assert.equal(plan(work, s, chapter("scenes", "whale"), 2).reason, "unavailable");
  assert.equal(plan(work, s, selectIndex("scenes"), 2).reason, "unavailable");
  scenes.variants.unshift({ items: [{ id: "common", at: 0, label: "共通" }] });
  assert.equal(surface(work, base).chapterSet.current, "whale");
  assert.equal(surface(work, s).chapterSet.current, "common");
  assert.equal(surface(work, { ...s, clocks: {} }).chapterSet, undefined);
});

test("reject malformed sets, duplicate editions and ambiguous track references", () => {
  const [scenes, music] = spec.chapterSets;
  const [flat] = scenes.variants;
  const [one] = flat.items;
  for (const bad of [
    { ...scenes, id: music.id }, { ...scenes, timeline: "absent" }, { ...scenes, variants: [] },
    { ...scenes, variants: [flat, flat] }, { ...scenes, variants: [...music.variants, ...music.variants] },
    ...[{ track: "missing" }, { pausedOffset: -1 }, { items: [{ ...one, pausedOffset: -1 }] },
      { items: [{ ...one, pausedOffset: Infinity }] }, { items: [] }, { items: [one, one] },
      { items: [{ ...one, at: 116 }] }, { items: [flat.items[1], one] }]
      .map(overrides => ({ ...scenes, variants: [{ ...flat, ...overrides }] })),
    { ...scenes, variants: [flat, { ...flat, track: "music" }] },
  ]) assert.throws(() => state({ ...spec, chapterSets: [bad, music] }));
});

test("a setting is local and persistent, an action never enters saved selection", () => {
  const world = apply(spec, state(), ride);
  const iris = apply(spec, world, set("iris"));
  assert.deepEqual(iris.selection.choices.ride, { transition: "iris" });
  assert.strictEqual(world.selection.groups, iris.selection.groups);
  assert.equal(world.selection.choices.ride.transition, "fade");
  assert.equal(plan(spec, iris, set("iris"), iris.revision).type, "unchanged");
  const flat = apply(spec, iris, choose("picture", "flat"));
  assert.equal(plan(spec, flat, set("wipe"), iris.revision).reason, "stale");
  assert.equal(plan(spec, flat, set("wipe"), flat.revision).reason, "unavailable");
  assert.equal(plan(spec, iris, set("other"), iris.revision).reason, "invalid");
  const restored = apply(spec, flat, ride);
  assert.equal(surface(spec, restored).settings[0].selected, "iris");
  assert.strictEqual(restored.clocks, world.clocks);
  assert.equal(restored.clocks.show.at, 75.3);
  assert.equal(plan(spec, restored, preview, restored.revision, resolveAction).at, 78.4);
  assert.deepEqual(restored.selection, iris.selection);
});

test("chapters distinguish pause, playback, explicit preview and wrap", () => {
  const world = apply(spec, state(), ride);
  const jump = chapter("scenes", "tunnel");
  const seek = (at, play) => ({ type: "seek", timeline: "show", policy: "reconstruct", at, play });
  assert.deepEqual(plan(spec, world, jump, 2), seek(45, false));
  assert.deepEqual(plan(spec, { ...world, clocks: now(44, true) }, jump, 2), seek(44, true));
  assert.deepEqual(plan(spec, state(), chapter("scenes", "tunnel"), 1), seek(44, false));
  assert.deepEqual(plan(spec, world, preview, 2, resolveAction), seek(78.4, true));
  assert.deepEqual(plan(spec, { ...world, clocks: now(108) }, preview, 2, resolveAction), seek(6.4, true));
  assert.equal(plan(spec, world, chapter("scenes", "sea"), 2).reason, "invalid");
  assert.equal(plan(spec, state(), preview, 1).reason, "unavailable");
});

test("scene jumps use the cut during playback and only skip obscured frames when paused", () => {
  const flat = state(), world = apply(spec, flat, ride);
  for (const s of [flat, world]) {
    for (const [at, expected] of [[43.99, null], [44, "tunnel"], [48, "tunnel"], [56, "tunnel"],
      [64, "tunnel"], [67.99, "tunnel"], [68, "whale"], [72, "whale"], [108, "terminus"]]) {
      const nav = surface(spec, { ...s, clocks: now(at) }).chapterSet;
      if (expected) assert.equal(nav.current, expected);
      else assert.equal(nav.items.find(c => c.id === nav.current).at, 40);
    }
    for (const item of surface(spec, s).chapterSet.items) {
      const jump = chapter("scenes", item.id);
      const playing = plan(spec, { ...s, clocks: now(0, true) }, jump, s.revision);
      assert.equal(playing.at, item.at);
      const offset = s === world ? 1 : [8, 24, 88, 96, 104].includes(item.at) ? .2 : item.at === 108 ? 2 : 0;
      assert.equal(plan(spec, s, jump, s.revision).at, item.at + offset);
    }
    assert.equal(plan(spec, s, chapter("music", "last-light"), s.revision).at, 104);
  }
});

test("multiple independent groups can coexist without expanding the shortcut row", () => {
  // Synthetic metadata only. These are not additional Tidewire assets.
  const track = id => ({ id, source: id, label: id, timeline: "show" });
  const extra = (kind, id, selection, ids) => ({
    kind, role: "auxiliary", id, label: id, quick: true,
    selection, initial: [], tracks: ids.map(track),
  });
  const sound = { ...spec.groups[1], tracks: [...spec.groups[1].tracks, track("alternate")] };
  const work = { ...spec, work: "test", groups: [
    spec.groups[0], sound, extra("audio", "extras", "many", ["narration", "ambience"]),
    extra("video", "inset", "optional", ["sign"]),
  ] };
  let s = state(work);
  assert.equal(plan(work, s, choose("sound", "music", "alternate"), 1).reason, "invalid");
  assert.equal(plan(work, s, choose("sound"), 1).reason, "invalid");
  assert.equal(plan(work, s, choose("inset", "sign", "sign"), 1).reason, "invalid");
  s = apply(work, s, choose("sound", "alternate"));
  s = apply(work, s, choose("extras", "ambience", "narration"));
  s = apply(work, s, choose("inset", "sign"));
  s = apply(work, s, ride);
  assert.deepEqual(s.selection.groups, {
    picture: ["ride"], sound: ["alternate"], extras: ["narration", "ambience"], inset: ["sign"],
  });
  const ui = surface(work, s);
  assert.equal(ui.quick.id, "picture");
  assert.deepEqual(ui.menu.map(m => m.id), ["sound", "extras", "inset"]);
  assert.deepEqual(apply(work, s, choose("inset")).selection.groups.inset, []);
});

test("no timeline required for selection, and seek policy belongs to the target clock", () => {
  const untimed = { ...spec, chapterSets: [], timelines: [], groups: [{ ...spec.groups[0],
    tracks: spec.groups[0].tracks.map(({ id, label, source }) => ({ id, label, source })) }] };
  const s = apply(untimed, state(untimed, {}), ride);
  assert.equal(surface(untimed, s).navigation.length, 0);
  assert.equal(plan(untimed, s, preview, 2).reason, "invalid");
  for (const seek of ["preserve", "reset", "reconstruct"]) {
    const work = { ...spec, timelines: [{ ...spec.timelines[0], seek }] };
    assert.equal(plan(work, state(work), chapter("scenes", "tunnel"), 1).policy, seek);
  }
});

test("an independent auxiliary timeline navigates by its own clock and seek policy", () => {
  const captions = {
    id: "lesson", label: "解説映像", source: "lesson", timeline: "commentary",
  };
  const work = { ...spec, work: "two-clocks",
    chapterSets: [...spec.chapterSets, { id: "notes", label: "解説", timeline: "commentary",
      variants: [{ track: "lesson", items: [
        { id: "intro", label: "開始", at: 0 }, { id: "detail", label: "詳細", at: 8 },
      ] }] }],
    timelines: [...spec.timelines, { id: "commentary", duration: 20, seek: "reset" }],
    groups: [...spec.groups, { id: "inset", label: "副映像", kind: "video", role: "auxiliary",
      selection: "optional", initial: ["lesson"], tracks: [captions] }],
  };
  const s = state(work, { ...now(70), commentary: { at: 2, playing: true } });
  assert.deepEqual(surface(work, s).navigation.map(n => n.current), ["whale", "shore", "intro"]);
  assert.deepEqual(plan(work, s, chapter("notes", "detail"), 1),
    { type: "seek", timeline: "commentary", policy: "reset", at: 8, play: true });
  assert.equal(s.clocks.show.at, 70);
});

test("refuse ambiguous IDs and missing defaults", () => {
  const [group] = spec.groups, [flat, ride] = group.tracks;
  for (const broken of [
    { ...ride, id: flat.id },
    { ...ride, actions: [...ride.actions, ...ride.actions] },
    { ...ride, actions: [{ id: "action", label: "" }] },
    { ...ride, actions: [{ id: "action", label: "Go", role: " " }] },
    { ...ride, choices: [{ ...ride.choices[0], default: "missing" }] },
  ]) assert.throws(() => state({ ...spec, groups: [{ ...group, tracks: [flat, broken] }] }));
});

test("the live port publishes only successful changes and refreshes chapters without structural edits", async () => {
  const clock = { time: 75.3, wanted: false, seek(t) { this.time = t; }, play() { this.wanted = true; } };
  let load = false;
  const port = new SceneControls(film, clock, async () => load, undefined, undefined, "review");
  const changes = [];
  const off = port.subscribe(s => changes.push(s.revision));
  assert.deepEqual(await port.dispatch(ride), { status: "rejected", reason: "failed" });
  assert.equal(port.track.source, "flat");
  assert.equal(port.revision, 0);
  load = true;
  await port.dispatch(ride);
  port.bindActions("ride", resolveAction);
  assert.equal(port.ui.settings[0].actions[0].label, "次の切替を再生");
  await port.dispatch(set("iris"));
  assert.equal((await port.dispatch(set("cut"), 1)).reason, "stale");
  assert.equal(clock.time, 75.3);
  assert.equal(clock.wanted, false);
  assert.equal(port.ui.navigation[0].current, "whale");
  await port.dispatch(chapter("scenes", "tunnel"));
  assert.equal(clock.time, 45);
  assert.equal(port.ui.navigation[0].current, "tunnel");
  await port.dispatch(preview);
  assert.equal(clock.time, 66.4);
  assert.ok(clock.wanted);
  assert.deepEqual(changes, [1, 2]);
  off();
  await port.dispatch(choose("picture", "flat"));
  assert.deepEqual(port.values, {});
  await port.dispatch(ride);
  assert.equal(port.values.transition, "iris");
  assert.deepEqual(changes, [1, 2]);
});

test("the requested track owns link values, preview links must resolve, and extra mixers stay hidden", async () => {
  const copy = structuredClone(film);
  const [flat, ride] = copy.controls.groups[0].tracks;
  flat.choices = ride.choices;
  const port = new SceneControls(copy, { time: 0, wanted: false }, async () => true,
    new URLSearchParams("choice.transition=wipe"), "ride");
  assert.equal(port.values.transition, "wipe");
  await port.dispatch(choose("picture", "flat"));
  assert.equal(port.values.transition, "fade");
  ride.reviewActions[0].relatedTo = "absent";
  assert.throws(() => initial(copy.controls, ["ride","flat","music"]), /action choice/);
  const other = structuredClone(film);
  other.controls.groups[1].tracks.push({ id: "other", label: "other", source: "other", timeline: "show" });
  assert.throws(() => new SceneControls(other, {}, async () => true), /Unsupported/);
});

test("the film resolves joins even without a chapter menu, skipping exact boundaries", () => {
  const work = structuredClone(spec);
  delete work.chapterSets;
  const s = apply(work, state(work), ride);
  assert.deepEqual(surface(work, s).navigation, []);
  for (const [at, target] of [[0, 6.4], [8, 14.4], [44, 66.4], [75.3, 78.4], [108, 6.4], [116, 6.4]]) {
    const result = plan(work, { ...s, clocks: now(at, true) }, preview, 2, resolveAction);
    assert.deepEqual(result, { type: "seek", timeline: "show", policy: "reconstruct", at: target, play: true });
  }
});

test("consecutive previews advance during the lead-in, including at the last and first joins", () => {
  const world = apply(spec, state(), ride);
  const next = (at, playing) => plan(spec, { ...world, clocks: now(at, playing) }, preview, 2, resolveAction).at;
  for (const playing of [false, true]) {
    assert.equal(next(78.39, playing), 78.4);
    assert.equal(next(78.4, playing), 86.4);
    assert.equal(next(79.99, playing), 86.4);
    assert.equal(next(106.4, playing), 6.4);
    assert.equal(next(6.4, playing), 14.4);
  }
});

test("unlinked actions can set a choice without a clock and never acquire one from another track", () => {
  const work = structuredClone(spec);
  const track = work.groups[0].tracks[1];
  delete work.chapterSets;
  delete track.timeline;
  track.actions = [{ id: "shuffle", role: "unfamiliar", label: "別の候補" }];
  const s = apply(work, state(work), ride);
  const ui = surface(work, s);
  assert.equal(ui.settings[0].actions.length, 0);
  const { command } = ui.actions[0];
  const result = plan(work, s, command, 2, (id, input) => {
    assert.equal(id, "shuffle");
    assert.equal(input.clock, undefined);
    assert.equal(input.choices.transition, "fade");
    return [{ type: "set", choice: "transition", value: "wipe" }];
  });
  assert.equal(result.next.choices.ride.transition, "wipe");
  assert.equal(plan(work, s, command, 2, () => [{ type: "seek", position: 2 }]).reason, "invalid");
  assert.equal(plan(work, s, command, 2, () => []).type, "unchanged");
});

test("reject stale IDs, missing bindings and malformed batches before moving or saving anything", async () => {
  const clock = { time: 75.3, wanted: false, seek() { assert.fail("unexpected seek"); }, play() { assert.fail("unexpected play"); } };
  const port = new SceneControls(film, clock, async () => true, undefined, undefined, "review");
  await port.dispatch(ride);
  const before = port.read();
  let calls = 0;
  const old = port.bindActions("flat", () => { calls++; return []; });
  assert.equal((await port.dispatch(preview)).reason, "unavailable");
  const off = port.bindActions("ride", () => { calls++; throw Error("bad action"); });
  old();
  assert.equal((await port.dispatch(preview, 0)).reason, "stale");
  assert.equal((await port.dispatch({ ...preview, action: "absent" })).reason, "invalid");
  assert.equal(calls, 0);
  assert.equal((await port.dispatch(preview)).reason, "failed");
  assert.equal(calls, 1);
  off();
  assert.equal((await port.dispatch(preview)).reason, "unavailable");
  const change = { type: "set", choice: "transition", value: "iris" };
  const seek = { type: "seek", position: 10 };
  for (const effects of [
    null, seek, [null], [change, change], [seek, seek], [change, { type: "invoke" }],
    [seek, { ...change, value: "unknown" }], [{ ...change, track: "flat" }], [{ ...change, choice: "x" }],
    [{ ...seek, play: 1 }], [{ ...seek, timeline: "other" }], [{ ...seek, policy: "reset" }],
    ...[NaN, Infinity, -1, "4", 116].map(position => [change, { ...seek, position }]),
  ]) {
    port.bindActions("ride", () => effects);
    assert.equal((await port.dispatch(preview)).reason, "invalid");
  }
  assert.deepEqual(port.read(), before);
});

test("combined effects see frozen current inputs and apply a single seek with explicit or preserved intent", async () => {
  const calls = [];
  const clock = { time: 10, wanted: true, seek(t) { calls.push(t); this.time = t; },
    play() { calls.push("play"); this.wanted = true; }, pause() { calls.push("pause"); this.wanted = false; } };
  const port = new SceneControls(film, clock, async () => true, undefined, undefined, "review");
  await port.dispatch(ride);
  let input;
  const updates = [];
  port.subscribe(s => updates.push([s.selection.choices.ride.transition, s.clocks.show]));
  port.bindActions("ride", (_, state) => {
    input = state;
    return [{ type: "set", choice: "transition", value: "iris" }, { type: "seek", position: 32, play: false }];
  });
  assert.equal((await port.dispatch(preview)).status, "applied");
  assert.ok([input, input.choices, input.clock].every(Object.isFrozen));
  assert.deepEqual(input, { track: "ride", choices: { transition: "fade" },
    clock: { position: 10, duration: 116, playing: true } });
  assert.equal(port.values.transition, "iris");
  assert.equal(port.revision, 2);
  assert.deepEqual(updates, [["iris", { at: 32, playing: false }]]);
  port.bindActions("ride", () => [{ type: "seek", position: 2 }]);
  await port.dispatch(preview);
  port.bindActions("ride", resolveAction);
  await port.dispatch(preview);
  // The clock may still be at the exact seek target during audio buffering.
  await port.dispatch(preview);
  assert.deepEqual(calls, ["pause", 32, 2, 6.4, "play", 14.4]);
});
