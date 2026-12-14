import { createElement } from "react";

// Social cards position the wave by the centre of its leftmost stroke.
const heights = [15, 29, 43, 23, 34, 15];

export function BrandWave({ x = 0, y = 0, color = "currentColor" }) {
  return createElement("g", {
    transform: `translate(${x} ${y}) skewX(-10)`,
    stroke: color, strokeWidth: 6, strokeLinecap: "round",
  }, heights.map((h, i) => createElement("path", { key: i, d: `M${i * 10} ${-h / 2}v${h}` })));
}

export function BrandMark({ className }) {
  return createElement("svg", { className, viewBox: "-5 -25 60 50", "aria-hidden": true },
    createElement(BrandWave));
}
