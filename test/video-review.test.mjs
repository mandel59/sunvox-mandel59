import assert from "node:assert/strict";
import test from "node:test";
import { review } from "../video/catalog.mjs";
import { filmFor } from "../generated/recipes/video/tidewire/recipe.mjs";
import { resolveAction } from "../generated/recipes/video/tidewire/journey.mjs";
import { SceneControls } from "../video/scene-controls.ts";

function sample() {
  const film = filmFor(review.find(v => v.slug === "tidewire"));
  const track = film.controls.groups.flatMap(g => g.tracks).find(t => t.source === "ride");
  return { film, track };
}

function open(film, mode) {
  const clock = { time: 75.3, wanted: false, seek(t) { this.time = t; }, play() { this.wanted = true; } };
  const port = new SceneControls(film, clock, async () => true, undefined, "ride", mode);
  return { clock, port };
}

test("check review metadata in both modes, including collisions with public actions", () => {
  for (const mode of ["view", "review"]) {
    const { film, track } = sample();
    const [tool] = track.reviewActions;
    assert.equal(track.actions, undefined);
    assert.equal(tool.quick, true);
    for (const bad of [null, {}, [tool, tool], [{ ...tool, quick: "yes" }], [{ ...tool, relatedTo: "missing" }]]) {
      track.reviewActions = bad;
      assert.throws(() => open(film, mode));
    }
    track.reviewActions = [tool];
    track.actions = [tool];
    assert.throws(() => open(film, mode), /duplicate action ID/);
  }
  assert.throws(() => open(sample().film, "debug"), /Unknown session mode/);
});

test("one declaration, two sessions, no tool leaking through the related setting or direct invocation", async () => {
  const { film, track } = sample();
  const viewer = open(film);
  const review = open(film, "review");
  const ui = viewer.port.ui;
  assert.equal(ui.settings[0].values.length, 4);
  assert.deepEqual(ui.settings[0].actions, []);
  assert.deepEqual(ui.actions, []);
  assert.deepEqual(ui.navigation, review.port.ui.navigation);
  const tracks = ui => ui.quick.tracks.map(({ id, label, source }) => ({ id, label, source }));
  assert.deepEqual(tracks(ui), tracks(review.port.ui));
  assert.deepEqual(ui.quick.selected, review.port.ui.quick.selected);
  assert.ok(ui.quick.tracks.every(t => !t.actions?.length && !t.reviewActions));
  const [action] = review.port.ui.actions;
  assert.equal(action.id, track.reviewActions[0].id);
  assert.deepEqual(review.port.ui.settings[0].actions, [action]);
  assert.equal(review.port.ui.actions.length, 1);
  let calls = 0;
  viewer.port.bindActions("ride", () => { calls++; return []; });
  assert.equal((await viewer.port.dispatch(action.command)).status, "rejected");
  assert.equal(calls, 0);
  assert.equal(viewer.clock.time, 75.3);
  review.port.bindActions("ride", resolveAction);
  for (const at of [78.4, 86.4]) {
    assert.equal((await review.port.dispatch(action.command)).status, "applied");
    assert.equal(review.clock.time, at);
    assert.equal(review.clock.wanted, true);
  }
  assert.equal((await review.port.dispatch({ type: "select", group: "picture", tracks: ["flat"] })).status, "applied");
  assert.equal(review.port.ui.actions.length, 0);
  assert.equal((await review.port.dispatch(action.command)).status, "rejected");
});

test("a public preview survives the addition of review actions", () => {
  const { film, track } = sample();
  track.actions = [{ id: "trailer", role: "preview", label: "予告編を見る" }];
  const actions = mode => open(film, mode).port.ui.actions.map(a => a.id);
  assert.deepEqual(actions("view"), ["trailer"]);
  assert.deepEqual(actions("review"), ["trailer", "preview-transition"]);
  assert.deepEqual(actions("view"), ["trailer"]);
});
