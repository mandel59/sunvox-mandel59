import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { Scale } from "./icons.js";
import { Cover } from "./Art.jsx";
import acheney from "../sunvox/docs/license/ACheney modules.txt?raw";
import sunvox from "../sunvox_lib/sunvox_lib/docs/license/LICENSE.txt?raw";
import sundog from "../sunvox_lib/sunvox_lib/docs/license/sundog.txt?raw";
import flac from "../sunvox_lib/sunvox_lib/docs/license/libflac.txt?raw";
import tremor from "../sunvox_lib/sunvox_lib/docs/license/tremor.txt?raw";
import jakarta from "@fontsource/plus-jakarta-sans/LICENSE?raw";
import "./licenses.css";

function projectLicense(project) {
  if (project.path.startsWith("music/")) return "CC BY 4.0";
  if (/^(generated\/)?(music|instruments)\//.test(project.path)) return "CC0";
  return "Preview";
}

// Keep notices and download paths in index.html for the distribution checks.
// Render the same files in place, preserving paragraphs without hard-wrapping lines.
const notices = Object.entries({ acheney, sunvox, sundog, flac, tremor, jakarta }).map(([id, text]) =>
  createPortal(
    text.trim().split(/\r?\n\s*\r?\n/).map((paragraph, i) => <p key={i}>{paragraph}</p>),
    document.getElementById("notice-" + id),
    id,
  )
);

export default function Licenses({ project }) {
  const dialog = document.getElementById("credits");
  const license = project && projectLicense(project);
  const selected = { "CC0": "license-zero", "CC BY 4.0": "license-by" }[license];
  useEffect(() => {
    function reveal({ target }) {
      if (target.matches("details[open]")) target.scrollIntoView({ block: "nearest" });
    }
    dialog.addEventListener("toggle", reveal, true);
    return () => dialog.removeEventListener("toggle", reveal, true);
  }, [dialog]);

  function show() {
    dialog.querySelectorAll("details[open]").forEach((el) => el.open = false);
    dialog.showModal();
    dialog.querySelector(".licenses").scrollTop = 0;
  }

  function showSelected() {
    const section = document.getElementById(selected);
    section.open = true;
    section.querySelector("summary").focus({ preventScroll: true });
    section.scrollIntoView({ block: "nearest" });
  }

  return (
    <>
      <button onClick={show} aria-label="ライセンス" aria-haspopup="dialog" aria-controls="credits">
        <Scale size={18} />
        <span>ライセンス</span>
      </button>
      {project && createPortal(
        <div className="license-selection">
          <Cover project={project} />
          <div>
            <small>{project.type === "synth" ? "選択中の音色" : "選択中の楽曲"}</small>
            <strong>{project.title}</strong>
          </div>
          {selected
            ? (
              <button className="license-badge" onClick={showSelected} aria-controls={selected} aria-describedby={license === "CC0" ? "selected-license-scope" : undefined} title="利用条件を表示">
                {license === "CC0" ? "CC0 1.0" : license}
              </button>
            )
            : <span className="license-badge">プレビュー</span>}
          {license === "CC0" && (
            <p className="license-scope" id="selected-license-scope">
              CC0 の対象は、Ryusei Yamaguchi が保有する著作権・著作隣接権に限られます。第三者の権利は含みません。
            </p>
          )}
        </div>,
        document.getElementById("license-selection"),
      )}
      {notices}
    </>
  );
}
