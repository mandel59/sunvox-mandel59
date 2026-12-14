import React, { useEffect, useMemo, useRef, useState } from "react";
import { BookOpenText, ChevronDown, CornerDownLeft } from "../src/icons.js";
import VideoCredits, { CreditLinks } from "./VideoCredits.jsx";

export default function VideoNotes({ note, player }) {
  // Keep the links (and keyboard focus) in place when the playback clock ticks.
  const body = useMemo(() => ({ __html: note.html }), [note.html]);
  const hasCredits = Object.keys(note.credits).length > 0;
  const panel = useRef(null);
  const [lastCue, setLastCue] = useState(null);
  const resume = useRef(null);
  useEffect(() => {
    function reveal() {
      const target = document.getElementById(location.hash.slice(1));
      if (!target || !panel.current.contains(target)) return;
      panel.current.open = true;
      target.scrollIntoView({ block: "start" });
    }
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);

  function jump(event) {
    const cue = event.target.closest("a[data-seconds]");
    if (!cue || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // The same timestamp can occur in the article and in several credits.
    setLastCue(cue);
    player.seek(Number(cue.dataset.seconds));
    player.element.current?.closest(".surface")?.scrollIntoView({ block: "nearest" });
    if (!event.detail) requestAnimationFrame(() => resume.current?.focus({ preventScroll: true }));
  }

  function returnToText() {
    lastCue.focus({ preventScroll: true });
    lastCue.scrollIntoView({ block: "center" });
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
    <div onClick={jump}>
      {hasCredits && <CreditLinks credits={note.credits}/>}
      {note.html && <div className="note-body" dangerouslySetInnerHTML={body}/>}
      {hasCredits && <VideoCredits credits={note.credits}/>}
    </div>
  </details>;
}
