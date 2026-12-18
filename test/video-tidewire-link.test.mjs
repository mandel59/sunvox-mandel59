import assert from "node:assert/strict";
import { test } from "node:test";
import { linkPrograms } from "../generated/recipes/video/tidewire/tide-light.mjs";

function fixture({ parallel = true, success = true } = {}) {
  const linked = [], checked = [], deleted = [], shaders = [], freed = [];
  const gl = {
    VERTEX_SHADER: 0, FRAGMENT_SHADER: 1, LINK_STATUS: 2,
    getExtension(name) {
      assert.equal(name, "KHR_parallel_shader_compile");
      return parallel ? { COMPLETION_STATUS_KHR: 3 } : null;
    },
    createShader(kind) { const s = { kind }; shaders.push(s); return s; },
    shaderSource() {}, compileShader() {}, attachShader() {}, flush() {},
    createProgram() { return {}; },
    linkProgram(id) { linked.push(id); },
    isContextLost: () => false,
    getProgramParameter(id, key) {
      if (key === 3) return gl.ready;
      assert.equal(key, 2);
      checked.push(id);
      return success;
    },
    getProgramInfoLog: () => "bad link",
    getShaderParameter: () => true,
    deleteShader(s) { freed.push(s); },
    deleteProgram(p) { deleted.push(p); },
  };
  return { gl, linked, checked, deleted, shaders, freed };
}

const inputs = { first: ["v", "a"], second: ["v", "b"] };

test("submit all materials, share the vertex shader and defer blocking status checks", async () => {
  const { gl, linked, checked, deleted, shaders, freed } = fixture();
  const pending = linkPrograms(gl, inputs, new AbortController().signal);
  assert.equal(linked.length, 2);
  assert.equal(shaders.length, 3);
  assert.equal(checked.length, 0);
  gl.ready = true;
  const programs = await pending;
  assert.deepEqual(Object.values(programs), linked);
  assert.deepEqual(checked, linked);
  assert.deepEqual(freed, shaders);
  assert.deepEqual(deleted, []);
});

test("abandoning a view during a link releases every pending program without waiting for it", async () => {
  const { gl, linked, checked, deleted, shaders, freed } = fixture();
  const controller = new AbortController();
  const pending = linkPrograms(gl, inputs, controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.deepEqual(checked, []);
  assert.deepEqual(deleted, linked);
  assert.deepEqual(freed, shaders);
});

test("WebGL without parallel compilation still validates links and cleans up on errors", async () => {
  for (const success of [true, false]) {
    const { gl, linked, deleted, checked } = fixture({ parallel: false, success });
    const pending = linkPrograms(gl, inputs, new AbortController().signal);
    if (success) {
      await pending;
      assert.deepEqual(checked, linked);
    } else {
      await assert.rejects(pending, /bad link/);
      assert.deepEqual(deleted, linked);
    }
  }
});
