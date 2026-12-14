import React, { useEffect, useMemo, useRef, useState } from "react";
import { BookOpenText, ChevronDown, CornerDownLeft } from "lucide-react";

export default function VideoNotes({ note, player }) {
  // Keep the links (and keyboard focus) in place when the playback clock ticks.
  const body = useMemo(() => ({ __html: note.html }), [note.html]);
  const panel = useRef(null);
  const [lastCue, setLastCue] = useState(null);
  const resume = useRef(null);
  useEffect(() => {
    function reveal() {
      if (location.hash !== "#notes") return;
      panel.current.open = true;
      panel.current.scrollIntoView({ block: "start" });
    }
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);

  function jump(event) {
    const cue = event.target.closest("a[data-seconds]");
    if (!cue || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setLastCue(cue.dataset.seconds);
    player.seek(Number(cue.dataset.seconds));
    player.element.current?.closest(".surface")?.scrollIntoView({ block: "nearest" });
    if (!event.detail) requestAnimationFrame(() => resume.current?.focus({ preventScroll: true }));
  }

  function returnToText() {
    const cue = panel.current.querySelector(`a[data-seconds="${lastCue}"]`);
    cue?.focus({ preventScroll: true });
    cue?.scrollIntoView({ block: "center" });
  }

  return <details id="notes" className="video-notes" ref={panel}>
    <summary>
      <BookOpenText aria-hidden="true"/>
      <span><small>映像制作ノート</small><strong>{note.title}</strong></span>
      <ChevronDown aria-hidden="true"/>
    </summary>
    {lastCue && <button type="button" className="note-back" ref={resume} onClick={returnToText}>
      <CornerDownLeft aria-hidden="true"/>読んでいた箇所に戻る
    </button>}
    <div className="note-body" onClick={jump} dangerouslySetInnerHTML={body}/>
  </details>;
}
