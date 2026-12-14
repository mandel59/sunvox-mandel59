import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Hand,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Square,
} from "lucide-react";
import "./instrument.css";

const SYNTH_KEYBOARD_BASE_START_NOTE = 48;
const SYNTH_KEYBOARD_OCTAVE_STEP = 12;
const SYNTH_KEYBOARD_MIN_START_NOTE = 0;
const SYNTH_KEYBOARD_MAX_START_NOTE = 96;
const SYNTH_KEYBOARD_VELOCITY = 128;
const SYNTH_COLD_TAP_DURATION_MS = 180;
const DEFAULT_SYNTH_VOLUME_CONTROLLER_MAX = 1024;
const SYNTH_USER_CONTROLLER_MAX = 32768;
const METAMODULE_USER_CONTROLLER_BASE_INDEX = 5;
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const BLACK_KEY_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);
const KEYBOARD_NOTE_OFFSETS = new Map([
  ["KeyZ", 0],
  ["KeyS", 1],
  ["KeyX", 2],
  ["KeyD", 3],
  ["KeyC", 4],
  ["KeyV", 5],
  ["KeyG", 6],
  ["KeyB", 7],
  ["KeyH", 8],
  ["KeyN", 9],
  ["KeyJ", 10],
  ["KeyM", 11],
  ["KeyQ", 12],
  ["Digit2", 13],
  ["KeyW", 14],
  ["Digit3", 15],
  ["KeyE", 16],
  ["KeyR", 17],
  ["Digit5", 18],
  ["KeyT", 19],
  ["Digit6", 20],
  ["KeyY", 21],
  ["Digit7", 22],
  ["KeyU", 23],
  ["KeyI", 24],
]);
function noteName(note) {
  return `${NOTE_NAMES[note % 12]}${Math.floor(note / 12)}`;
}

function keyboardNoteLabel(notes) {
  if (!notes.size) {
    return "Ready";
  }
  const names = [...notes].sort((left, right) => left - right).map(noteName);
  if (names.length <= 3) {
    return names.join(" ");
  }
  return `${names.slice(0, 2).join(" ")} +${names.length - 2}`;
}

function keyboardNotes(startNote, span) {
  const notes = [];
  let whiteIndex = -1;
  for (let note = startNote; note <= startNote + span; note += 1) {
    const pitchClass = note % 12;
    const black = BLACK_KEY_PITCH_CLASSES.has(pitchClass);
    if (!black) {
      whiteIndex += 1;
    }
    notes.push({
      note,
      name: noteName(note),
      black,
      whiteIndex,
    });
  }
  return notes;
}

function clampKeyboardStartNote(note) {
  return Math.min(SYNTH_KEYBOARD_MAX_START_NOTE, Math.max(SYNTH_KEYBOARD_MIN_START_NOTE, note));
}

function mappedKeyboardNote(code, startNote) {
  const offset = KEYBOARD_NOTE_OFFSETS.get(code);
  return offset === undefined ? undefined : startNote + offset;
}

function shouldIgnoreKeyboardEvent(event, keyboardRef) {
  if (
    document.querySelector("dialog[open]") || !keyboardRef.current?.getClientRects().length || event.altKey ||
    event.ctrlKey || event.metaKey
  ) {
    return true;
  }
  const target = event.target;
  return Boolean(
    target?.closest?.("input:not([type=range]), textarea, select, [contenteditable='true']"),
  );
}

function pointerSourceId(pointerId) {
  return `pointer:${pointerId}`;
}

function keySourceId(code) {
  return `key:${code}`;
}

function numericControllerValue(value, fallback = 0) {
  return Number.isFinite(value) ? Math.round(value) : fallback;
}

function controllerRange(controller, fallbackMin, fallbackMax) {
  const min = numericControllerValue(controller?.min, fallbackMin);
  const max = numericControllerValue(controller?.max, fallbackMax);
  if (max <= min) {
    return { min: fallbackMin, max: fallbackMax };
  }
  return { min, max };
}

function clampControllerValue(control, value) {
  return Math.max(control.min, Math.min(control.max, numericControllerValue(value, control.value)));
}

function controllerRatio(control, value) {
  if (control.max <= control.min) {
    return 0;
  }
  return (clampControllerValue(control, value) - control.min) / (control.max - control.min);
}

function controllerKeyboardStep(control, multiplier = 1) {
  const coarseStep = Math.max(control.step, Math.round((control.max - control.min) / 128));
  return coarseStep * multiplier;
}

function synthInstrumentControls(project) {
  if (project?.type !== "synth") {
    return [];
  }
  const controls = [];
  const volume = project.synth?.controllers?.find((controller) =>
    controller.index === 0 || controller.path === "volume"
  );
  if (Number.isFinite(volume?.value)) {
    const range = controllerRange(volume, 0, DEFAULT_SYNTH_VOLUME_CONTROLLER_MAX);
    controls.push({
      key: "controller-volume",
      label: volume.label ?? "Volume",
      controllerIndex: 0,
      value: numericControllerValue(volume.value, 256),
      min: range.min,
      max: range.max,
      step: 1,
    });
  }
  for (const controller of project.synth?.userControllers ?? []) {
    const index = Number.isInteger(controller.index) ? controller.index : controls.length;
    controls.push({
      key: `user-controller-${index}`,
      label: controller.label ?? `User ${index + 1}`,
      controllerIndex: METAMODULE_USER_CONTROLLER_BASE_INDEX + index,
      value: numericControllerValue(controller.value),
      min: 0,
      max: SYNTH_USER_CONTROLLER_MAX,
      step: 1,
    });
  }
  return controls;
}

function synthControllerValueMap(controls) {
  return Object.fromEntries(controls.map((control) => [control.key, control.value]));
}

const VELOCITY = { key: "velocity", label: "Velocity", min: 1, max: 128, value: SYNTH_KEYBOARD_VELOCITY, step: 1 };
const shortcuts = [...KEYBOARD_NOTE_OFFSETS.keys()].map((code) => code.replace(/^(Key|Digit)/, ""));

function Fader({ control, value, onChange, hidden }) {
  const drag = useRef(null);
  const [draft, setDraft] = useState(null);
  const { label, min, max } = control;
  const changed = value !== control.value;
  const ratio = controllerRatio(control, value);

  function begin(event) {
    if (event.button !== 0 || drag.current) return;
    const el = event.currentTarget;
    const rail = el.firstElementChild.getBoundingClientRect();
    const distance = event.clientX - rail.left - rail.width * ratio;
    // A finger can land off-centre on the thumb. Preserve that offset when dragging.
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      left: rail.left,
      width: rail.width,
      offset: Math.abs(distance) <= 13 ? distance : 0,
      moved: false,
    };
    el.setPointerCapture(event.pointerId);
    if (event.pointerType === "mouse") move(event, true);
  }
  function move(event, commit = false) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    if (!commit && !d.moved && Math.abs(event.clientX - d.x) < 4) return;
    d.moved = true;
    const fraction = (event.clientX - d.offset - d.left) / d.width;
    onChange(control, min + fraction * (max - min));
  }
  function end(event) {
    if (drag.current?.id !== event.pointerId) return;
    if (event.type === "pointerup") move(event, true);
    drag.current = null;
  }
  function key(event) {
    const step = event.shiftKey ? controllerKeyboardStep(control) : 1;
    const next = {
      ArrowLeft: value - step,
      ArrowDown: value - step,
      ArrowRight: value + step,
      ArrowUp: value + step,
      PageUp: value + controllerKeyboardStep(control, 8),
      PageDown: value - controllerKeyboardStep(control, 8),
      Home: min,
      End: max,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(control, next);
  }
  return (
    <div hidden={hidden} className={"instrument-control" + (changed ? " adjusted" : "")}>
      <span className="instrument-control-label">{label}</span>
      <div
        className="fader"
        role="slider"
        aria-label={label + " controller"}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        tabIndex={0}
        style={{ "--ratio": (ratio * 100) + "%", "--default": (controllerRatio(control, control.value) * 100) + "%" }}
        onPointerDown={begin}
        onPointerMove={(event) => move(event)}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onKeyDown={key}
      >
        <div className="fader-rail">
          <div className="fader-thumb" />
        </div>
      </div>
      <input
        className="instrument-control-value"
        type="number"
        inputMode="numeric"
        aria-label={label + " の値"}
        min={min}
        max={max}
        step={1}
        value={draft ?? value}
        onFocus={(event) => {
          event.target.select();
          setDraft(String(value));
        }}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={(event) => {
          const number = event.currentTarget.valueAsNumber;
          if (Number.isFinite(number)) onChange(control, number);
          setDraft(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            event.currentTarget.value = String(value);
            event.currentTarget.blur();
          }
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      <button
        className="reset-one"
        disabled={!changed}
        aria-label={label + " を初期値に戻す"}
        title={"初期値 " + control.value}
        onClick={() => onChange(control, control.value)}
      >
        <RotateCcw size={15} />
      </button>
    </div>
  );
}
export default function Instrument({ project, visible, player }) {
  const [activeNotes, setActiveNotes] = useState(() => new Set());
  const [keyboardStatus, setKeyboardStatus] = useState("Ready");
  const [keyboardStartNote, setKeyboardStartNote] = useState(SYNTH_KEYBOARD_BASE_START_NOTE);
  const instrumentControls = useMemo(() => [...synthInstrumentControls(project), VELOCITY], [project]);
  const [controllerValues, setControllerValues] = useState(() => synthControllerValueMap(instrumentControls));
  const keyboardRef = useRef(null);
  const controlsRef = useRef(null);
  const [capacity, setCapacity] = useState(instrumentControls.length);
  const [firstControl, setFirstControl] = useState(0);
  const pageCount = Math.ceil(instrumentControls.length / capacity);
  const page = Math.floor(firstControl / capacity);
  const first = page * capacity;
  const activeInputNotesRef = useRef(new Map());
  const noteHoldCountsRef = useRef(new Map());
  const activeNotesRef = useRef(new Set());
  const pendingStartsRef = useRef(new Map());
  const releaseTimersRef = useRef(new Map());
  const [expanded, setExpanded] = useState(false);
  const [octaves, setOctaves] = useState(null);
  const [narrow, setNarrow] = useState(false);
  const [hold, setHold] = useState(false);
  const latched = useRef(new Set());
  const queued = useRef(new Map());
  const frame = useRef(null);
  const span = (octaves ?? (narrow ? 1 : 2)) * SYNTH_KEYBOARD_OCTAVE_STEP;
  const synthKeyboardNotes = useMemo(() => keyboardNotes(keyboardStartNote, span), [keyboardStartNote, span]);
  const synthKeyboardWhiteKeys = span === 12 ? 8 : 15;
  const canShiftDown = keyboardStartNote > SYNTH_KEYBOARD_MIN_START_NOTE;
  const canShiftUp = keyboardStartNote < SYNTH_KEYBOARD_MAX_START_NOTE;
  const modified = instrumentControls.some((c) => controllerValues[c.key] !== c.value);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      if (!width) stopAllInputNotes();
      else setNarrow(width < 560);
    });
    observer.observe(keyboardRef.current);
    // Keep complete rows of faders visible. Paging leaves every drag for the sound.
    const sizing = new ResizeObserver(([entry]) => {
      if (!entry.contentRect.height) return;
      const style = getComputedStyle(entry.target);
      const columns = Number(style.getPropertyValue("--columns"));
      const rowHeight = parseFloat(style.getPropertyValue("--row-height"));
      const count = columns * Math.max(1, Math.floor(entry.contentRect.height / rowHeight));
      setCapacity(count);
    });
    sizing.observe(controlsRef.current);
    function hide() {
      if (document.hidden) stopAllInputNotes();
    }
    function escape(event) {
      if (event.key === "Escape") {
        stopAllInputNotes();
        setExpanded(false);
      }
    }
    window.addEventListener("blur", stopAllInputNotes);
    window.addEventListener("sunvox-stop-input", stopAllInputNotes);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("keydown", escape);
    return () => {
      observer.disconnect();
      sizing.disconnect();
      window.removeEventListener("blur", stopAllInputNotes);
      window.removeEventListener("sunvox-stop-input", stopAllInputNotes);
      window.removeEventListener("keydown", escape);
      document.removeEventListener("visibilitychange", hide);
      cancelAnimationFrame(frame.current);
    };
  }, []);
  useEffect(() => {
    if (!visible) {
      stopAllInputNotes();
      setExpanded(false);
    }
  }, [visible]);
  useEffect(() => {
    let current = true;
    stopAllInputNotes();
    setKeyboardStatus("Ready");
    setKeyboardStartNote(SYNTH_KEYBOARD_BASE_START_NOTE);
    setControllerValues(synthControllerValueMap(instrumentControls));
    if (project.type === "synth") {
      const controllers = instrumentControls.filter((c) => c !== VELOCITY).map((control) => ({
        controllerIndex: control.controllerIndex,
        value: control.value,
      }));
      window.configureSynthControllers?.(project.path, controllers);
      // Direct navigation can dispose the engine before the first worker reply.
      window.preloadSynth?.(project.path).catch(() => false).then((loaded) => {
        if (current && loaded === false) {
          setKeyboardStatus("Unavailable");
        }
      });
    }
    return () => {
      current = false;
      stopAllInputNotes();
    };
  }, [instrumentControls, project.path]);

  useEffect(() => {
    if (project.type !== "synth") {
      return undefined;
    }

    function handleKeyDown(event) {
      const note = mappedKeyboardNote(event.code, keyboardStartNote);
      if (
        note === undefined || note > keyboardStartNote + span || event.repeat ||
        shouldIgnoreKeyboardEvent(event, keyboardRef)
      ) {
        return;
      }
      event.preventDefault();
      startInputNote(keySourceId(event.code), note);
    }

    function handleKeyUp(event) {
      const note = mappedKeyboardNote(event.code, keyboardStartNote);
      if (note === undefined) {
        return;
      }
      const sourceId = keySourceId(event.code);
      if (!activeInputNotesRef.current.has(sourceId) && shouldIgnoreKeyboardEvent(event, keyboardRef)) {
        return;
      }
      event.preventDefault();
      stopInputNote(sourceId);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [keyboardStartNote, project.path, project.type, span, hold, controllerValues.velocity]);

  if (project.type !== "synth") {
    return null;
  }

  function noteAtPoint(clientX, clientY) {
    const keyboard = keyboardRef.current;
    if (!keyboard) {
      return undefined;
    }
    const target = document.elementFromPoint(clientX, clientY);
    const key = target?.closest?.(".piano-key");
    if (!key || !keyboard.contains(key)) {
      return undefined;
    }
    return Number(key.dataset.note);
  }

  function publishActiveNotes() {
    const notes = new Set(activeNotesRef.current);
    setActiveNotes(notes);
    setKeyboardStatus(keyboardNoteLabel(notes));
  }

  function hasHeldNote(note) {
    return latched.current.has(note) || [...activeInputNotesRef.current.values()].some((heldNote) => heldNote === note);
  }

  function removeHeldNote(note) {
    for (const [sourceId, heldNote] of activeInputNotesRef.current) {
      if (heldNote === note) {
        activeInputNotesRef.current.delete(sourceId);
      }
    }
    latched.current.delete(note);
    noteHoldCountsRef.current.delete(note);
    activeNotesRef.current.delete(note);
  }

  async function startInputNote(sourceId, note) {
    if (activeInputNotesRef.current.get(sourceId) === note) {
      return;
    }

    stopInputNote(sourceId, false);
    if (latched.current.delete(note)) {
      activeNotesRef.current.delete(note);
      window.stopSynthNote?.(note);
      publishActiveNotes();
      return;
    }
    activeInputNotesRef.current.set(sourceId, note);

    const holdCount = noteHoldCountsRef.current.get(note) ?? 0;
    noteHoldCountsRef.current.set(note, holdCount + 1);
    if (holdCount > 0) {
      publishActiveNotes();
      return;
    }

    activeNotesRef.current.add(note);
    setActiveNotes(new Set(activeNotesRef.current));
    setKeyboardStatus("Loading");

    const releaseTimer = releaseTimersRef.current.get(note);
    if (releaseTimer !== undefined) {
      window.clearTimeout(releaseTimer);
      releaseTimersRef.current.delete(note);
    }
    const pendingStart = Symbol();
    pendingStartsRef.current.set(note, pendingStart);

    const played = await window.playSynthNote(project.path, note, controllerValues.velocity).catch(() => false);
    if (pendingStartsRef.current.get(note) !== pendingStart) {
      return;
    }
    pendingStartsRef.current.delete(note);

    if (!hasHeldNote(note)) {
      if (played !== false) {
        const timer = window.setTimeout(() => {
          releaseTimersRef.current.delete(note);
          if (!hasHeldNote(note)) window.stopSynthNote?.(note);
        }, SYNTH_COLD_TAP_DURATION_MS);
        releaseTimersRef.current.set(note, timer);
      }
      return;
    }

    if (played === false) {
      removeHeldNote(note);
      setActiveNotes(new Set(activeNotesRef.current));
      setKeyboardStatus("Unavailable");
      return;
    }

    publishActiveNotes();
  }

  function stopInputNote(sourceId, allowHold = true) {
    const note = activeInputNotesRef.current.get(sourceId);
    if (note === undefined) {
      return;
    }
    activeInputNotesRef.current.delete(sourceId);
    const holdCount = (noteHoldCountsRef.current.get(note) ?? 1) - 1;
    if (holdCount > 0) {
      noteHoldCountsRef.current.set(note, holdCount);
      publishActiveNotes();
      return;
    }

    noteHoldCountsRef.current.delete(note);
    if (hold && allowHold) {
      latched.current.add(note);
      publishActiveNotes();
      return;
    }
    activeNotesRef.current.delete(note);
    // Only a normal release should replay a short tap after audio unlocks.
    if (!allowHold) pendingStartsRef.current.delete(note);
    if (!pendingStartsRef.current.has(note)) window.stopSynthNote?.(note);
    publishActiveNotes();
  }

  function resetKeyboard() {
    for (const timer of releaseTimersRef.current.values()) window.clearTimeout(timer);
    releaseTimersRef.current.clear();
    pendingStartsRef.current.clear();
    latched.current.clear();
    setHold(false);
    activeInputNotesRef.current.clear();
    noteHoldCountsRef.current.clear();
    activeNotesRef.current.clear();
    setActiveNotes(new Set());
    setKeyboardStatus("Ready");
  }

  function stopAllInputNotes() {
    const notes = new Set([
      ...activeNotesRef.current,
      ...pendingStartsRef.current.keys(),
      ...releaseTimersRef.current.keys(),
    ]);
    resetKeyboard();
    for (const note of notes) window.stopSynthNote?.(note);
  }

  function shiftKeyboardOctave(direction) {
    stopAllInputNotes();
    setKeyboardStatus("Ready");
    setKeyboardStartNote((note) => clampKeyboardStartNote(note + direction * SYNTH_KEYBOARD_OCTAVE_STEP));
  }

  function toggleHold() {
    if (hold) {
      for (const note of latched.current) {
        activeNotesRef.current.delete(note);
        window.stopSynthNote?.(note);
      }
      latched.current.clear();
      publishActiveNotes();
    }
    setHold(!hold);
  }

  function changeController(control, rawValue) {
    const value = clampControllerValue(control, rawValue);
    if (value === controllerValues[control.key]) return;
    setControllerValues((current) => ({ ...current, [control.key]: value }));
    if (control === VELOCITY) return;
    // Only send the most recent value per fader per frame to the audio worker.
    queued.current.set(control.controllerIndex, value);
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      for (const [index, latest] of queued.current) {
        window.setSynthController(project.path, index, latest).then((ok) => {
          if (!ok) setKeyboardStatus("Unavailable");
        }).catch(() => setKeyboardStatus("Unavailable"));
      }
      queued.current.clear();
    });
  }

  function handlePointerMove(event) {
    const sourceId = pointerSourceId(event.pointerId);
    if (!activeInputNotesRef.current.has(sourceId)) return;
    const note = noteAtPoint(event.clientX, event.clientY);
    if (note !== undefined) startInputNote(sourceId, note);
  }

  const status = keyboardStatus === "Ready"
    ? "演奏待機"
    : keyboardStatus === "Loading"
    ? "準備中…"
    : keyboardStatus === "Unavailable"
    ? "音源を読み込めません"
    : keyboardStatus;
  return (
    <section hidden={!visible} aria-label="楽器" className={"instrument" + (expanded ? " expanded" : "")}>
      <div className="instrument-header">
        <div className="instrument-feedback">
          <div className="instrument-status" data-active={activeNotes.size > 0} title={status}>
            {keyboardStatus === "Unavailable"
              ? <CircleAlert size={20} color="#ffa99f" aria-hidden="true" />
              : <AudioLines size={20} aria-hidden="true" />}
            <output className="visually-hidden">{status}</output>
          </div>
          {player.stableAudio != null && (
            <label className="stable-audio" title="楽器単独で演奏するときの先読みを増やします。曲の再生中は曲の設定を使います。">
              <input
                type="checkbox"
                checked={player.stableAudio}
                onChange={(e) => player.setStableAudio(e.target.checked)}
              />
              安定優先
            </label>
          )}
        </div>
        {expanded && <strong className="patch-title">{project.title}</strong>}
        {pageCount > 1 && (
          <div className="control-pages" role="group" aria-label="音色設定のページ">
            <button
              aria-label="前の設定"
              onClick={() => setFirstControl(((page + pageCount - 1) % pageCount) * capacity)}
            >
              <ChevronLeft size={17} />
            </button>
            <output>{page + 1}/{pageCount}</output>
            <button aria-label="次の設定" onClick={() => setFirstControl(((page + 1) % pageCount) * capacity)}>
              <ChevronRight size={17} />
            </button>
          </div>
        )}
        <button
          type="button"
          className="reset-all"
          disabled={!modified}
          aria-label="すべての設定を初期値に戻す"
          title="すべての設定を初期値に戻す"
          onClick={() => instrumentControls.forEach((c) => changeController(c, c.value))}
        >
          <RotateCcw size={16} />
          <span>初期値</span>
        </button>
        <button
          className="stop-instrument"
          aria-label="楽器の演奏を停止"
          title="楽器の音だけを停止"
          onClick={() => {
            resetKeyboard();
            window.stopInstrumentNotes?.();
          }}
        >
          <Square fill="currentColor" size={15} />
        </button>
        <button
          className="expand-instrument"
          aria-label={expanded ? "拡大を終了" : "楽器を拡大"}
          aria-pressed={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          <span>{expanded ? "戻る" : "拡大"}</span>
        </button>
      </div>
      <div ref={controlsRef} className="instrument-controls" role="group" aria-label="音色と演奏の設定">
        {instrumentControls.map((control, index) => (
          <Fader
            key={control.key}
            hidden={index < first || index >= first + capacity}
            control={control}
            value={controllerValues[control.key] ?? control.value}
            onChange={changeController}
          />
        ))}
      </div>
      <div className="key-strip">
        <div className="octave-controls" role="group" aria-label="オクターブ移動">
          <button
            className="octave-button"
            disabled={!canShiftDown}
            aria-label="Octave down"
            onClick={() => shiftKeyboardOctave(-1)}
          >
            <Minus size={18} />
          </button>
          <output className="octave-range" aria-label="鍵盤の範囲">
            {noteName(keyboardStartNote)}-{noteName(keyboardStartNote + span)}
          </output>
          <button
            className="octave-button"
            disabled={!canShiftUp}
            aria-label="Octave up"
            onClick={() => shiftKeyboardOctave(1)}
          >
            <Plus size={18} />
          </button>
        </div>
        <div className="key-span" role="group" aria-label="表示する音域">
          {[1, 2].map((n) => (
            <button
              key={n}
              aria-label={n + "オクターブ表示"}
              aria-pressed={span === n * 12}
              onClick={() => {
                if (span !== n * 12) {
                  stopAllInputNotes();
                  setOctaves(n);
                }
              }}
            >
              {n}
              <small>oct</small>
            </button>
          ))}
        </div>
        <button
          className="hold"
          aria-pressed={hold}
          title="離した鍵盤の音を保つ。もう一度弾くと解除"
          // A second finger on Hold may never produce a click. Latch before the keys lift.
          onPointerDown={(event) => {
            if (event.button === 0) toggleHold();
          }}
          onClick={(event) => {
            if (event.detail === 0) toggleHold(); // Keyboard and assistive activation.
          }}
        >
          <Hand size={17} />ホールド
        </button>
      </div>
      <div className="virtual-keyboard-frame">
        <div
          className="virtual-keyboard"
          ref={keyboardRef}
          style={{ "--white-key-count": synthKeyboardWhiteKeys }}
          role="group"
          aria-label={project.title + " の鍵盤"}
        >
          {synthKeyboardNotes.map(({ note, name, black, whiteIndex }, offset) => (
            <button
              key={note}
              className={"piano-key " + (black ? "is-black" : "is-white") + (activeNotes.has(note) ? " is-active" : "")}
              style={{ "--white-index": whiteIndex }}
              aria-label={name}
              aria-pressed={activeNotes.has(note)}
              data-note={note}
              onContextMenu={(event) => event.preventDefault()}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                event.preventDefault();
                if (event.currentTarget.ownerDocument.activeElement?.matches(".instrument-control-value")) {
                  document
                    .activeElement.blur();
                }
                if (event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
                startInputNote(pointerSourceId(event.pointerId), note);
              }}
              onPointerMove={handlePointerMove}
              onPointerUp={(event) => {
                if (pendingStartsRef.current.size) void window.resumeInstrumentAudio?.().catch(() => {});
                stopInputNote(pointerSourceId(event.pointerId));
              }}
              onPointerCancel={(event) => stopInputNote(pointerSourceId(event.pointerId), false)}
              onLostPointerCapture={(event) => stopInputNote(pointerSourceId(event.pointerId), false)}
              onKeyDown={(event) => {
                if (["Enter", " "].includes(event.key)) {
                  event.preventDefault();
                  if (!event.repeat) startInputNote("focused", note);
                }
              }}
              onKeyUp={(event) => {
                if (["Enter", " "].includes(event.key)) stopInputNote("focused");
              }}
              onBlur={() => stopInputNote("focused", false)}
            >
              <span className="pitch">{name}</span>
              <kbd>{shortcuts[offset]}</kbd>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
