import assert from "node:assert/strict";
import test from "node:test";
import { deploy } from "../tools/cloudflare-deploy.mjs";

const sha = "a".repeat(40);
const approved = "--approved-commit=" + sha;
const clean = { head: sha, main: sha, dirty: false };

// All commands, including quality checks and the simulated upload, stay in memory.
function simulation(...states) {
  const calls = [];
  return {
    calls,
    run: (...args) => deploy(args, {
      checkout: () => states.shift() ?? clean,
      execute: command => calls.push(command),
    }),
  };
}

test("deployment requires explicit approval for one exact commit", () => {
  const { run, calls } = simulation();
  for (const args of [[], ["--approved-commit=main"], ["--approved-commit=abcdef0"],
    ["--dry-run", approved], [approved, "--env", "other"], ["--dry-run=false"]]) {
    assert.throws(() => run(...args), /Deployment blocked/);
  }
  assert.deepEqual(calls, []);
});

test("dry run can validate a local candidate without publishing", () => {
  const { run, calls } = simulation({ ...clean, dirty: true });
  run("--dry-run");
  assert.deepEqual(calls, ["npm run quality", "wrangler deploy --dry-run"]);
});

test("changes to HEAD, main or the working tree block release even during checks", () => {
  for (const change of [{ head: "b".repeat(40) }, { main: "b".repeat(40) }, { dirty: true }]) {
    const changed = { ...clean, ...change };
    const before = simulation(changed);
    assert.throws(() => before.run(approved), /Deployment blocked/);
    assert.deepEqual(before.calls, []);
    const during = simulation(clean, changed);
    assert.throws(() => during.run(approved), /Deployment blocked/);
    assert.deepEqual(during.calls, ["npm run quality"]);
  }
});

test("failed quality checks stop deployment", () => {
  const calls = [];
  assert.throws(() => deploy([approved], {
    checkout: () => clean,
    execute(command) {
      calls.push(command);
      throw new Error("check failed");
    },
  }), /check failed/);
  assert.deepEqual(calls, ["npm run quality"]);
});

test("only the unchanged approved main revision reaches the publish step", () => {
  const { run, calls } = simulation();
  run(approved);
  assert.deepEqual(calls, ["npm run quality", "wrangler deploy"]);
});
