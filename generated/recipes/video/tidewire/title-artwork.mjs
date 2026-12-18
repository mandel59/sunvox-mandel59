// Build-time bridge from coast.h::title to the 3D lettering atlas.
// Capture vector geometry before the flat renderer blends in the window and grain.
export async function titleArtwork(wasm) {
  const layers = new Map();
  const { instance: { exports: api } } = await WebAssembly.instantiate(wasm, { env: {
    sin: Math.sin, cos: Math.cos, exp: Math.exp, pow: Math.pow, batch,
  } });

  // During the opening fade the lettering has a common ink and opacity.
  // Identify it by the four Japanese glyphs so the window glints stay out.
  function batch(ptr, count) {
    const vertices = new Float32Array(api.memory.buffer, ptr, count * 8);
    for (let i = 0; i < vertices.length; i += 24) {
      const alpha = vertices[i + 5];
      if (alpha <= 0 || alpha >= 1) continue;
      const ink = vertices.subarray(i + 2, i + 6).join(",");
      if (!layers.has(ink)) layers.set(ink, { faces: [], cells: new Map() });
      const { faces, cells } = layers.get(ink);
      const triangle = [];
      for (let j = i; j < i + 24; j += 8) {
        const [x, y] = vertices.subarray(j, j + 2);
        const u = vertices[j + 6], v = vertices[j + 7];
        if (u === 0) triangle.push(x, y);
        else {
          const id = Math.floor(u * 8) + 8 * Math.floor(v * 2);
          if (!cells.has(id)) cells.set(id, []);
          cells.get(id).push([x, y]);
        }
      }
      if (triangle.length === 6) faces.push(triangle);
    }
  }
  api.frame(4, 0, 0, 0);
  api.front();
  const titles = [...layers.values()].filter(({ cells }) =>
    cells.size === 4 && [0, 1, 2, 3].every(id => cells.get(id)?.length === 6));
  if (titles.length !== 1) throw Error("Missing or ambiguous Tidewire opening title");
  const [{ faces, cells }] = titles;
  // Undo the placement in scenes.h. Keep 1/32 of a design unit in the path.
  const scale = 765 / 796;
  const path = faces.map(face => {
    const points = face.map((value, i) => Math.round((value - (i % 2 ? 428 : 660)) * scale * 32));
    if (points.some((n, i) => i % 2 ? n < -70 * 32 || n > 154 * 32 : Math.abs(n) > 448 * 32)) {
      throw Error("Tidewire lettering exceeds atlas bounds");
    }
    return "M" + points.join(" ") + "Z";
  }).join("");
  if (!path) throw Error("Missing Tidewire wordmark");
  const glyphs = [...cells].map(([id, points]) => {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2;
    const y = (Math.min(...ys) + Math.max(...ys)) / 2;
    // glyphs() in engine.h insets the texture coordinates by .001 on each side.
    const design = value => Math.round(value * scale * 32) / 32;
    return { id, x: design(x - 660), y: design(y - 428), size: design((Math.max(...xs) - Math.min(...xs)) / .998) };
  });
  return { path, glyphs };
}
