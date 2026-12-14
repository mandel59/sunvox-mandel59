#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

function optionValue(args, name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
}

const pagePath = optionValue(process.argv, "--page", "index.html");
const licenseDirectory = optionValue(
  process.argv,
  "--license-directory",
  "sunvox_lib/sunvox_lib/docs/license",
);
const linkPrefix = optionValue(process.argv, "--link-prefix", licenseDirectory);
const dataLicensePath = optionValue(process.argv, "--data-license-path", "sunvox/docs/license/ACheney modules.txt");
const dataLicenseLink = optionValue(
  process.argv,
  "--data-license-link",
  "sunvox/docs/license/ACheney%20modules.txt",
);
const sunvoxLicensePath = join(licenseDirectory, "LICENSE.txt");

function normalizeText(text) {
  return text.replace(/\s+/gu, " ").replace(/\s+([.,:;])/gu, "$1").trim();
}

function decodeBasicHtmlEntities(text) {
  return text
    .replace(/&amp;/gu, "&")
    .replace(/&lt;/gu, "<")
    .replace(/&gt;/gu, ">")
    .replace(/&quot;/gu, "\"")
    .replace(/&#39;/gu, "'");
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

for (const requiredPath of [pagePath, sunvoxLicensePath, dataLicensePath]) {
  if (!existsSync(requiredPath)) {
    fail(`Missing required license check input: ${requiredPath}`);
  }
}

if (process.exitCode) {
  process.exit();
}

const page = readFileSync(pagePath, "utf8");
const normalizedPage = normalizeText(decodeBasicHtmlEntities(page.replace(/<[^>]*>/gu, " ")));
const sunvoxLicense = readFileSync(sunvoxLicensePath, "utf8");
const noticeMatch = /REQUIREMENT 1:\s*([\s\S]*?)\s*REQUIREMENT 2:/u.exec(sunvoxLicense);
const requiredPageTexts = [
  "Application and runtime notices",
  "Distributed project data",
  "「CC BY 4.0」と表示された楽曲は、商用目的でも共有・リミックスできます。",
  "「CC0 1.0」と表示された楽曲と音色が対象です。",
  "Ryusei Yamaguchi (@mandel59) composed the original tracks and designed the handcrafted instruments.",
  "For generated SunSynth instruments, the build tools create the downloadable .sunsynth files from recipes produced by Codex, Claude Code, or both.",
  "The original tracks are available under CC BY 4.0.",
  "Some of these tracks use modules by Aden Cheney (ACheney). Those modules are distributed under the ACheney modules MIT License.",
  "Ryusei Yamaguchi が保有する権利のみ",
  "第三者の権利はこの宣言の対象外です。",
  "楽曲の「基本情報」に記載した生成・制作ツールとその利用規約をご確認のうえ、ご自身の判断でご利用ください。",
  "Please review the tools listed under “基本情報” (Track Info) and their terms of use, then decide for yourself whether to use the track.",
  "For instruments and generated tracks marked “CC0 1.0”, the dedication applies only to copyright and related rights held by Ryusei Yamaguchi, if any. Third-party rights are unaffected.",
];

if (!noticeMatch) {
  fail(`Could not find SunVox required notice in ${sunvoxLicensePath}`);
} else {
  const noticeLines = noticeMatch[1]
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);
  const firstNoticeLine = noticeLines.findIndex((line) => line.startsWith("Powered by SunVox"));
  const requiredNotice = firstNoticeLine >= 0 ? noticeLines.slice(firstNoticeLine).join(" ") : "";

  if (!requiredNotice || !normalizedPage.includes(normalizeText(requiredNotice))) {
    fail(`${pagePath} does not include the SunVox required notice from ${sunvoxLicensePath}`);
  }
}

const licenseFiles = readdirSync(licenseDirectory)
  .filter((entry) => entry.toLowerCase().endsWith(".txt"))
  .sort((a, b) => a.localeCompare(b, "en"));

for (const licenseFile of licenseFiles) {
  const linkPath = `${linkPrefix}/${licenseFile}`;
  if (!page.includes(`href="/${linkPath.replace(/^\//, "")}"`)) {
    fail(`${pagePath} does not link to ${linkPath}`);
  }
}

if (!page.includes(`href="/${dataLicenseLink.replace(/^\//, "")}"`)) {
  fail(`${pagePath} does not link to ${dataLicenseLink}`);
}

for (const requiredText of requiredPageTexts) {
  if (!normalizedPage.includes(normalizeText(requiredText))) {
    fail(`${pagePath} does not include required data license text: ${requiredText}`);
  }
}

if (!process.exitCode) {
  console.log(`License notice check passed for ${pagePath} and ${licenseFiles.length} license files.`);
}
