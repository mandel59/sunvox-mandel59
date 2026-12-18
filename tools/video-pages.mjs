import { resolve } from "node:path";
import { published, review } from "../video/catalog.mjs";
import { withVideoCredits } from "./video-credits.mjs";
import { videoCard } from "../src/social-cards.js";
import { cardPage } from "./social-html.mjs";
import { matchVideo, mediaPath, supportsTheater, videoPath, vrPath } from "../video/routes.js";

export function validateVideos(videos) {
  const slugs = new Set();
  for (const { slug, kind, duration, chapters } of videos) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slugs.has(slug) || slug === "index" || videoPath({ slug }) === vrPath) {
      throw new Error("Invalid or duplicate video slug: " + slug);
    }
    slugs.add(slug);
    if (!["mp4", "sunvox"].includes(kind) || !(duration > 0 && Number.isFinite(duration))) {
      throw new Error("Invalid video: " + slug);
    }
    let last = -1;
    for (const [time, name] of chapters) {
      if (!name || !Number.isFinite(time) || time < 0 || time <= last || time >= duration) {
        throw new Error("Invalid chapter in " + slug);
      }
      last = time;
    }
  }
}

export function videoFiles(video) {
  if (video.kind === "sunvox" && !Array.isArray(video.files)) {
    throw new Error("Missing video file list for " + video.slug);
  }
  const files = video.kind === "sunvox" ? ["index.html", ...video.files] : ["movie.mp4"];
  files.push("poster.webp", "thumb.webp");
  if (video.portrait) files.push("backdrop.webp");
  if (files.some((file) => typeof file !== "string" || !/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)+$/.test(file)) ||
      new Set(files).size !== files.length) {
    throw new Error("Invalid or duplicate media filename for " + video.slug);
  }
  return files.sort();
}

// Keep the theater entry independent of the React app and its credits.
// Each verified film.json supplies its own views, controls and thumbnails.
export function theaterFilms(videos) {
  return videos.filter(supportsTheater).map(video => {
    const { slug, title, subtitle, artist, duration, scene } = video;
    if (!/^[\w-]+\.json$/.test(scene) || !videoFiles(video).includes(scene)) {
      throw new Error("Invalid scene manifest for " + slug);
    }
    return { slug, title, subtitle, artist, duration, sceneURL: mediaPath(video) + scene };
  });
}

function videoRequest(videos, dev) {
  return (req, res, next) => {
    const { pathname, search } = new URL(req.url, "http://localhost");
    if (dev && pathname.startsWith("/video-media/")) {
      const video = videos.find((item) => pathname.startsWith(mediaPath(item)));
      // Vite requires an exact public file or the frame gets the music app.
      if (video?.kind === "sunvox" && pathname === mediaPath(video)) {
        req.url = pathname + "index.html" + search;
        return next();
      }
      if (video && videoFiles(video).includes(pathname.slice(mediaPath(video).length))) return next();
      res.writeHead(404);
      return res.end();
    }
    if (pathname !== "/video" && !pathname.startsWith("/video/")) return next();
    // Source modules, styles and the physical HTML entries are served by Vite.
    if (pathname.includes(".")) return next();
    const theater = pathname === vrPath || pathname + "/" === vrPath;
    const item = matchVideo(pathname, videos);
    if (!theater && !item && !["/video", "/video/"].includes(pathname)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("動画が見つかりません。");
    }
    if (!pathname.endsWith("/")) {
      res.writeHead(302, { Location: pathname + "/" + search });
      return res.end();
    }
    req.url = (dev && !theater ? "/video/" : pathname) + "index.html" + search;
    next();
  };
}

export function videoPages(root) {
  let videos;
  return {
    name: "sunvox-video-pages",
    enforce: "post",
    config(_, { mode, command }) {
      const local = mode === "video-preview";
      videos = local ? review : published;
      validateVideos(videos);
      // Only the local server and review build use the preview tree directly.
      // The site build copies individual published assets after Vite cleans dist.
      const publicDir = local || command === "serve" ? resolve(root, "var/video-preview/public") : false;
      return {
        publicDir,
        define: {
          __VIDEOS__: JSON.stringify(videos.map((video) => withVideoCredits(root, video))),
          __HAS_VIDEOS__: videos.length > 0,
          __VR_FILMS__: JSON.stringify(theaterFilms(videos)),
        },
        build: {
          outDir: local ? "var/video-preview/dist" : "dist",
          rollupOptions: { input: {
            music: resolve(root, "index.html"), video: resolve(root, "video/index.html"),
            theater: resolve(root, "video/vr/index.html"),
          } },
        },
      };
    },
    configureServer(server) {
      server.middlewares.use(videoRequest(videos, true));
    },
    configurePreviewServer(server) {
      server.middlewares.use(videoRequest(videos, false));
    },
    // A separate static entry per slug supports Cloudflare deep links without
    // making the music player a fallback for unknown videos.
    generateBundle(_, bundle) {
      const page = bundle["video/index.html"];
      if (!page) throw new Error("Video player entry was not built");
      const shell = page.source;
      page.source = cardPage(shell, videoCard());
      for (const video of videos) {
        this.emitFile({
          type: "asset", fileName: videoPath(video).slice(1) + "index.html",
          source: cardPage(shell, videoCard(video)),
        });
      }
    },
  };
}
