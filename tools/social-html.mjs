import { metadata, tagKey } from "../src/social-cards.js";

export function escapeText(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function cardPage(shell, card) {
  const { title, url, tags } = metadata(card);
  const elements = [
    `<title>${escapeText(title)}</title>`,
    `<link rel="canonical" href="${escapeText(url)}">`,
    ...Object.entries(tags).map(([name, content]) =>
      `<meta ${tagKey(name)}="${name}" content="${escapeText(content)}">`),
  ];
  if (!shell.includes("<title>")) throw new Error("Missing title in player template");
  return shell.replace(/<title>[^<]*<\/title>/, () => elements.join("\n    "));
}
