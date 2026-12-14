import { BuildCache } from "./build-cache.mjs";
import { playerFiles } from "./player-data.mjs";
import { defineConfig } from "vite";
import { videoPages } from "./video-pages.mjs";
import react from "@vitejs/plugin-react";
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { collectSiteData, DEFAULT_ROOTS, mergeRootLists, parsePreviewRoots } from "./generate-site-data.mjs";
import { createAsyncRootsCache } from "./async-roots-cache.mjs";
import { GENERATED_MANIFEST_DIRECTORY } from "./build-generated-assets.mjs";

const PROJECT_INDEX_PATH = "/site-data/sunvox-projects.json";
const SITE_DATA_UPDATE_EVENT = "sunvox-site-data:update";
const LOCAL_SERVER_CONFIG_PATH = "var/local-server.config.json";
const SITE_DATA_WATCH_PATHS = [
  "music-notes",
  "music",
  "instruments",
  "generated/music",
  "generated/instruments",
  "generated/recipes/sunvox-edit",
  "generated/recipes/music",
  GENERATED_MANIFEST_DIRECTORY,
  "var/synth-lab",
];
const WORKSPACE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function resolveWorkspacePath(pathValue) {
  return resolve(WORKSPACE_ROOT, pathValue);
}

function assertStringArray(value, name) {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
    throw new Error(`${name} must be an array of strings`);
  }
  return value;
}

function readLocalServerConfig() {
  const resolvedPath = resolveWorkspacePath(LOCAL_SERVER_CONFIG_PATH);
  if (!existsSync(resolvedPath)) {
    return {};
  }

  let config;
  try {
    config = JSON.parse(readFileSync(resolvedPath, "utf8"));
  } catch (error) {
    throw new Error(`Failed to read ${LOCAL_SERVER_CONFIG_PATH}: ${error.message}`);
  }
  const server = config?.server ?? config;
  if (!server || typeof server !== "object" || Array.isArray(server)) {
    throw new Error(`${LOCAL_SERVER_CONFIG_PATH} must contain an object or a { "server": ... } object`);
  }

  const viteServerConfig = {};
  if (server.host !== undefined) {
    if (typeof server.host !== "string" && typeof server.host !== "boolean") {
      throw new Error(`${LOCAL_SERVER_CONFIG_PATH} server.host must be a string or boolean`);
    }
    viteServerConfig.host = server.host;
  }
  if (server.port !== undefined) {
    if (!Number.isInteger(server.port)) {
      throw new Error(`${LOCAL_SERVER_CONFIG_PATH} server.port must be an integer`);
    }
    viteServerConfig.port = server.port;
  }
  if (server.strictPort !== undefined) {
    if (typeof server.strictPort !== "boolean") {
      throw new Error(`${LOCAL_SERVER_CONFIG_PATH} server.strictPort must be a boolean`);
    }
    viteServerConfig.strictPort = server.strictPort;
  }
  if (server.allowedHosts !== undefined) {
    viteServerConfig.allowedHosts = server.allowedHosts === true
      ? true
      : assertStringArray(server.allowedHosts, `${LOCAL_SERVER_CONFIG_PATH} server.allowedHosts`);
  }

  return viteServerConfig;
}

function isSiteDataInput(filePath) {
  const relativePath = relative(WORKSPACE_ROOT, filePath).replaceAll("\\", "/");
  return (
    relativePath.startsWith("music/") ||
    relativePath.startsWith("instruments/") ||
    relativePath.startsWith("generated/music/") ||
    relativePath.startsWith("generated/instruments/") ||
    relativePath.startsWith("music-notes/") ||
    relativePath.startsWith("generated/recipes/sunvox-edit/") ||
    relativePath.startsWith("generated/recipes/music/") ||
    relativePath.startsWith(`${GENERATED_MANIFEST_DIRECTORY}/`) ||
    relativePath.startsWith("var/synth-lab/")
  );
}

function normalizeSiteDataRoots(roots) {
  return mergeRootLists(
    roots.map((root) => relative(WORKSPACE_ROOT, resolveWorkspacePath(root)).replaceAll("\\", "/")),
  );
}

function siteDataPathAffectsRoots(filePath, roots) {
  const relativePath = relative(WORKSPACE_ROOT, filePath).replaceAll("\\", "/");
  if (
    relativePath.startsWith("music-notes/") ||
    relativePath.startsWith("generated/recipes/sunvox-edit/") ||
    relativePath.startsWith("generated/recipes/music/") ||
    relativePath.startsWith(`${GENERATED_MANIFEST_DIRECTORY}/`)
  ) {
    return true;
  }
  return roots.some((root) => relativePath === root || relativePath.startsWith(`${root}/`));
}

function localPreviewSiteDataPlugin() {
  return {
    name: "local-preview-site-data",
    configureServer(server) {
      const siteDataCache = createAsyncRootsCache(async (roots) => {
        const cache = roots.length === DEFAULT_ROOTS.length ? new BuildCache(resolveWorkspacePath("var/build-cache")) : null;
        const data = await collectSiteData(roots, { cache });
        return { data, files: playerFiles(data) };
      }, { pathAffectsRoots: siteDataPathAffectsRoots });
      server.watcher.add(SITE_DATA_WATCH_PATHS.map(resolveWorkspacePath));
      const notifySiteDataUpdate = (filePath) => {
        if (isSiteDataInput(filePath)) {
          siteDataCache.invalidatePath(filePath);
          server.ws.send({ type: "custom", event: SITE_DATA_UPDATE_EVENT });
        }
      };
      server.watcher.on("add", notifySiteDataUpdate);
      server.watcher.on("change", notifySiteDataUpdate);
      server.watcher.on("unlink", notifySiteDataUpdate);
      server.middlewares.use(async (req, res, next) => {
        const requestUrl = req.url ? new URL(req.url, "http://127.0.0.1") : null;
        const name = requestUrl?.pathname.slice(1) ?? "";
        if (
          requestUrl?.pathname !== PROJECT_INDEX_PATH &&
          !/^site-data\/(library|project-[a-f0-9]{24})\.json$/u.test(name)
        ) {
          next();
          return;
        }
        try {
          const environmentPreviewRoots = parsePreviewRoots(process.env.SUNVOX_DEV_ROOTS);
          const requestPreviewRoots = requestUrl.searchParams
            .getAll("roots")
            .flatMap((value) => parsePreviewRoots(value));
          const roots = normalizeSiteDataRoots(
            mergeRootLists(DEFAULT_ROOTS, environmentPreviewRoots, requestPreviewRoots),
          );
          const { data, files } = await siteDataCache.get(roots);
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          if (requestUrl.pathname === PROJECT_INDEX_PATH) res.end(JSON.stringify(data));
          else if (files.has(name)) res.end(files.get(name));
          else {
            res.statusCode = 404;
            res.end("{}");
          }
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

const CROSS_ORIGIN_ISOLATION_HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};

export default defineConfig({
  base: "/",
  plugins: [react(), localPreviewSiteDataPlugin(), videoPages(WORKSPACE_ROOT)],
  server: {
    ...readLocalServerConfig(),
    headers: CROSS_ORIGIN_ISOLATION_HEADERS,
  },
  preview: {
    headers: CROSS_ORIGIN_ISOLATION_HEADERS,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
