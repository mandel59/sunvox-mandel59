import { playPath } from "./play-routes.js";
import { videoPath } from "../video/routes.js";

const origin = "https://sunvox-projects.ryusei.dev";
const musicSite = "SunVox Projects";
const videoSite = "Ryusei Video";
const artist = "Ryusei Yamaguchi";

export function runningTime(duration) {
  const seconds = Math.round(duration);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function musicCard(project) {
  if (!project || !/^(generated\/)?(music|instruments)\//.test(project.path)) return {
    path: "/play/", title: musicSite, site: musicSite, type: "website",
    description: "Ryusei Yamaguchiの楽曲と音色のライブラリ。ブラウザーで楽曲を再生したり、鍵盤で音色を試したりできます。",
    alt: "SunVox Projectsのロゴと楽曲のジャケット",
  };
  const instrument = project.type === "synth";
  const { title, duration, note } = project;
  const bpm = project.project?.bpm;
  const timing = [duration && runningTime(duration), bpm && bpm + " BPM"].filter(Boolean).join(" · ");
  const detail = note ? "制作ノートを読みながら聴けます。" : "曲を聴きながら譜面や音のつながりを見られます。";
  return {
    path: playPath(project.path), site: musicSite, title,
    type: instrument ? "website" : "music.song",
    duration: instrument ? undefined : duration,
    description: instrument
      ? artist + "のSunVox音色「" + title + "」。ブラウザーの鍵盤で音を試せます。"
      : [artist, note?.title || title, timing].filter(Boolean).join(" · ") + " ｜ " + detail,
    alt: instrument ? title + "の音色カードと鍵盤" : title + "のジャケットとレコード",
  };
}

export function videoCard(video) {
  if (!video) return {
    path: "/video/", site: videoSite, title: videoSite, type: "website",
    description: "Ryusei Yamaguchiのミュージックビデオ。ブラウザーで楽曲を演奏し、音に合わせて映像を描きます。",
    alt: "Ryusei Videoのロゴ",
  };
  const title = [video.title, video.subtitle].filter(Boolean).join(" / ");
  return {
    path: videoPath(video), site: videoSite, title, type: "video.other", duration: video.duration,
    description: [video.description, [video.artist || artist, "MV", runningTime(video.duration)].join(" · ")]
      .filter(Boolean).join(" ｜ "),
    alt: video.imageAlt || title + "のミュージックビデオ",
  };
}

// Use the same clean permalink for every cue, note and credits link.
export function imagePath(card) {
  return "/cards" + card.path.slice(0, -1) + ".jpg";
}

export const width = 1200;
export const height = 630;

export function metadata(card) {
  const { title, site, type, description, alt, duration } = card;
  const url = origin + card.path;
  const image = origin + imagePath(card);
  const tags = {
    description,
    "og:site_name": site,
    "og:locale": "ja_JP",
    "og:type": type,
    "og:url": url,
    "og:title": title,
    "og:description": description,
    "og:image": image,
    "og:image:type": "image/jpeg",
    "og:image:width": String(width),
    "og:image:height": String(height),
    "og:image:alt": alt,
    "twitter:card": "summary_large_image",
    "twitter:title": title,
    "twitter:description": description,
    "twitter:image": image,
    "twitter:image:alt": alt,
  };
  if (duration > 0) tags[type === "music.song" ? "music:duration" : "video:duration"] = String(Math.round(duration));
  return { title: title === site ? site : title + " — " + site, url, tags };
}

export function tagKey(name) {
  return name === "description" || name.startsWith("twitter:") ? "name" : "property";
}

// Static HTML serves crawlers. Keep the same head when the SPA changes tracks.
export function updateCard(card) {
  const { title, url, tags } = metadata(card);
  document.title = title;
  const head = document.head;
  const canonical = head.querySelector('link[rel="canonical"]') || head.appendChild(document.createElement("link"));
  canonical.rel = "canonical";
  canonical.href = url;
  for (const name of ["music:duration", "video:duration"]) {
    if (!tags[name]) head.querySelector(`meta[property="${name}"]`)?.remove();
  }
  for (const [name, content] of Object.entries(tags)) {
    const key = tagKey(name);
    const element = head.querySelector(`meta[${key}="${name}"]`) || head.appendChild(document.createElement("meta"));
    element.setAttribute(key, name);
    element.content = content;
  }
}
