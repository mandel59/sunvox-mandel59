import React from "react";
import doubleTake from "./double-take.jpg";

const sleeves = [
  ["#FF8052", "#4b1939", "#FFDA8B"],
  ["#ffd34e", "#087a63", "#fff5d0"],
  ["#111459", "#35d9df", "#fa6286"],
  ["#551165", "#ff525d", "#ffb577"],
  ["#ff99c9", "#7a2787", "#ffe793"],
  ["#085261", "#6becc9", "#ffe68f"],
  ["#2344db", "#a8b5ff", "#f5ff9b"],
  ["#171727", "#a18bfb", "#ff8945"],
];

const designs = [
  "Brass Ferry",
  "Lemon Tram",
  "Pixel Sprint",
  "Turbo Prism",
  "Candy Comet",
  "Glass Tide",
  "Voltage Garden",
  "Midnight Loop Line",
];

export function Cover({ project }) {
  if (/^generated\/music\/double-take(-15s)?\.sunvox$/.test(project.path)) {
    return <img className="cover" src={doubleTake} alt="" draggable="false" />;
  }
  const hash = [...project.path].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 0);
  const index = designs.indexOf(project.title);
  const variant = index < 0 ? hash : index;
  const [bg, ink, accent] = sleeves[variant % sleeves.length];
  const motif = index < 0 ? (hash >>> 4) % 6 : index % 6;
  return (
    <svg viewBox="0 0 100 100" className="cover" aria-hidden="true">
      <rect width="100" height="100" fill={bg} />
      {motif === 0 && (
        <>
          <circle cx="58" cy="39" r="29" fill={accent} />
          {Array.from(
            { length: 9 },
            (_, i) => (
              <path
                key={i}
                transform={"translate(0 " + i * 4 + ")"}
                stroke={ink}
                strokeWidth={2.8}
                fill="none"
                d="M-4 53 Q16 43 40 60 T104 42"
              />
            ),
          )}
        </>
      )}
      {motif === 1 && (
        <g transform="rotate(-30 50 50)">
          <rect x="8" y="31" width="84" height="41" rx="21" fill={ink} />
          <circle cx="31" cy="51" r="20" fill={accent} />
          <path d="M50 20Q75 23 79 12Q52 2 50 20M48 84Q21 71 16 84Q38 96 48 84" fill={ink} />
        </g>
      )}
      {motif === 2 &&
        [0, 1, 2, 3].map((i) => (
          <path
            key={i}
            fill={i % 2 ? accent : ink}
            transform={"translate(" + (i * 29 - 35) + " " + i * 6 + ")"}
            d="M0 50h12V38h12V26h12V14h16v16H40v12H28v12H16v12H0z"
          />
        ))}
      {motif === 3 &&
        Array.from(
          { length: 14 },
          (_, i) => (
            <path
              key={i}
              d="M50 50 L27 -22L53 -13Z"
              fill={i % 2 ? accent : ink}
              transform={"rotate(" + i * 360 / 14 + " 50 50)"}
            />
          ),
        )}
      {motif === 4 && (
        <>
          <path fill={ink} d="M0 94L76 14L84 29L25 100H0Z" />
          <circle cx="66" cy="33" r="24" fill={accent} />
          <path fill={bg} d="M64 15Q64 32 47 32Q64 32 64 49Q64 32 81 32Q64 32 64 15" />
        </>
      )}
      {motif === 5 &&
        Array.from(
          { length: 11 },
          (_, i) => (
            <ellipse
              key={i}
              cx={i * 8 + 9}
              cy={Math.sin(i / 1.5) * 17 + 50}
              rx="7"
              ry="28"
              transform="rotate(18 50 50)"
              fill="none"
              stroke={i % 3 ? ink : accent}
              strokeWidth={2.8}
            />
          ),
        )}
    </svg>
  );
}

export function Sleeve({ project, active }) {
  return (
    <div className={"sleeve" + (active ? " spinning" : "")} aria-hidden="true">
      {project.type === "project" && (
        <div className="disc">
          <div />
        </div>
      )}
      <Cover project={project} />
    </div>
  );
}

export function Lines() {
  return (
    <svg className="lines" aria-hidden="true" viewBox="0 0 900 310" preserveAspectRatio="none">
      {Array.from(
        { length: 22 },
        (_, i) => (
          <path
            key={i}
            fill="none"
            stroke="currentColor"
            strokeWidth=".85"
            d={`M-20 ${100 + i * 7} C 280 ${425 - i * 13},485 ${70 + i * 17},690 ${236 + i * 4} S 850 ${
              96 + i * 5
            },930 ${86 + i * 9}`}
          />
        ),
      )}
    </svg>
  );
}
