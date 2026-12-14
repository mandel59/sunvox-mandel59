// A title, cover or sorting change must not change the link to a file.
export function playPath(file) {
  const name = file.split("/").at(-1);
  const stem = name.replace(/\.(sunvox|sunsynth)$/iu, "");
  const slug = stem.normalize("NFC").toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-").replace(/^-|-$/g, "");
  if (!slug || stem === name) throw new Error("Invalid player file: " + file);
  // Local preview roots may contain another version of a distributed file.
  if (!/^(?:generated\/)?(?:music|instruments)\//.test(file)) {
    return "/play/preview/" + file.split("/").map((part) => encodeURIComponent("_" + part)).join("/") + "/";
  }
  const group = /\.sunsynth$/iu.test(file) ? "instruments/" : "";
  return "/play/" + group + encodeURIComponent(slug) + "/";
}

export function playLink(file, seconds, search = "") {
  const params = new URLSearchParams(search);
  params.delete("t");
  if (seconds !== undefined) params.set("t", seconds);
  const path = file ? playPath(file) : "/play/";
  return params.size ? path + "?" + params : path;
}

export function playerRoutes(paths) {
  const routes = new Map();
  for (const file of paths) {
    const path = playPath(file);
    if (routes.has(path)) throw new Error("Duplicate player URL " + path + " for " + routes.get(path) + " and " + file);
    routes.set(path, file);
  }
  return routes;
}

export function readPlayUrl(url, routes) {
  const hash = url.hash.startsWith("#file=") ? new URLSearchParams(url.hash.slice(1)) : null;
  const pathname = url.pathname.replace(/\/index\.html$/, "/").replace(/\/?$/, "/");
  const home = pathname === "/" || pathname === "/play/";
  const file = hash ? hash.get("file") : routes.get(pathname);
  // A legacy fragment is data, never an address to fetch or navigate to.
  if (hash && ![...routes.values()].includes(file)) return null;
  if (!home && !file) return null;
  const raw = (hash ?? url.searchParams).get("t");
  const seconds = raw !== null && /^\d+(?:\.\d+)?$/.test(raw) && Number.isFinite(Number(raw))
    ? Number(raw) : undefined;
  const href = playLink(file, seconds, url.search) + (hash ? "" : url.hash);
  return { path: file, seconds: seconds ?? 0, href };
}
