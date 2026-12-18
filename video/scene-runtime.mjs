// v1 scene host. Only load manifests from the verified video catalog.
// Selection is independent of the audio source and of any XR session.
function entry(base, path) {
  if (typeof path !== "string" || !/^[\w-]+\.mjs$/.test(path)) throw Error("Invalid entry");
  return new URL(path, base).href;
}

export function scenePackage(film, url) {
  const { version, kind, id, duration, views, audio } = film;
  if (version !== 1 || kind !== "scene" || !id || !Number.isFinite(duration) || duration <= 0 ||
      !Array.isArray(views) || !views.length) throw Error("Invalid scene manifest");
  if (film.posterTime !== undefined && (!Number.isFinite(film.posterTime) ||
      film.posterTime < 0 || film.posterTime >= duration)) throw Error("Invalid poster time");
  const ids = new Set();
  for (const view of views) {
    if (!view.id || ids.has(view.id) || !["flat", "stage", "world"].includes(view.mode) ||
        !Array.isArray(view.aspect) || view.aspect.length !== 2 ||
        !view.aspect.every(n => Number.isFinite(n) && n > 0)) throw Error("Invalid scene view");
    ids.add(view.id);
    entry(url, view.entry);
  }
  let features = null;
  if (audio !== null) {
    entry(url, audio.entry);
    if (!Number.isSafeInteger(audio.sampleRate) || audio.sampleRate <= 0) throw Error("Invalid sample rate");
    if (audio.features) {
      const { rate, names } = audio.features;
      if (!Number.isFinite(rate) || rate <= 0 || !Array.isArray(names) || !names.length ||
          names.some(name => typeof name !== "string" || !name)) throw Error("Invalid feature format");
      features = { rate, names, available: 0, values: new Float32Array(Math.round(duration * rate) * names.length) };
    }
  }
  return { film, url, features };
}

export async function loadScene(path, signal) {
  const url = new URL(path, location.href);
  if (url.origin !== location.origin) throw Error("Expected local film");
  const response = await fetch(url, { signal, redirect: "error" });
  if (!response.ok) throw Error("Missing film manifest");
  return scenePackage(await response.json(), url);
}

// Only import the chosen module. Keep displaying the previous view until a
// replacement is ready. A superseded import must never reclaim the screen.
export function sceneViews(gl, scene, controls) {
  let current, pending, disposed = false;
  function release(view) {
    view?.unbind?.();
    view?.controller.abort();
    view?.renderer?.dispose();
  }
  return {
    get active() { return current?.view; },
    async select(id) {
      const view = scene.film.views.find(v => v.id === id);
      if (disposed || !view) throw Error("Unavailable scene view");
      pending?.controller.abort();
      pending = null;
      if (view === current?.view) return true;
      const request = pending = { view, controller: new AbortController() };
      const { signal } = request.controller;
      try {
        const module = await import(entry(scene.url, view.entry));
        if (signal.aborted) return false;
        request.renderer = await module.createRenderer({ gl, signal });
        if (signal.aborted) {
          release(request);
          return false;
        }
        if (controls && typeof module.resolveAction === "function") {
          request.unbind = controls.bindActions(view.id, module.resolveAction);
        }
        release(current);
        current = request;
        return true;
      } catch (error) {
        if (signal.aborted) return false;
        release(request);
        throw error;
      } finally {
        if (request === pending) pending = null;
      }
    },
    prepare(time, epoch, choices = {}) {
      current.renderer.prepare({ time, epoch, features: scene.features, choices });
    },
    draw(view, target) { current.renderer.draw(view, target); },
    dispose() {
      disposed = true;
      release(pending);
      release(current);
      pending = current = null;
    },
  };
}

export function acceptBlock(film, received, block) {
  if (!film.audio) throw Error("No audio source");
  const { sampleRate, features } = film.audio;
  const total = Math.round(film.duration * sampleRate);
  if (!block) {
    if (received !== total) throw Error("Early end of audio");
    return received;
  }
  const end = received + block.frames;
  if (block.start !== received || !Number.isSafeInteger(block.frames) ||
      block.frames <= 0 || end > total || block.left.length !== block.right.length ||
      block.left.length < block.frames) throw Error("Invalid audio range");
  if (features) {
    const at = i => Math.round(i * features.rate / sampleRate);
    const count = (at(end) - at(received)) * features.names.length;
    if (block.features?.start !== at(received) || block.features.values.length !== count) {
      throw Error("Invalid feature range");
    }
  } else if (block.features) throw Error("Unexpected features");
  return end;
}
