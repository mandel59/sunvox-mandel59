// Player controls, independent of the renderer, file format and UI.
// Descriptors, commands and snapshots are data. The host provides the port.

type NonEmpty<T> = readonly [T, ...T[]];
type Named = Readonly<{ id: string; label: string }>;

export type Timeline = Readonly<{
  id: string;
  duration: number;
  // Reconstruct the destination, clear state, or keep the previous live state.
  seek: "reconstruct" | "reset" | "preserve";
}>;

export type Choice = Named & Readonly<{
  shortLabel?: string;
  quick?: boolean; // May cycle in place on a remote with little space.
  queryKey?: string; // Optional legacy deep-link alias for this choice.
  group: "appearance" | "audio" | "other";
  values: NonEmpty<Named>;
  default: string;
}>;

export type ChapterVariant = Readonly<{
  track?: string; // Omit for the shared edition or fallback.
  // A chapter can override the variant's paused offset after a wipe or blink.
  items: NonEmpty<Named & { readonly at: number; readonly pausedOffset?: number }>;
  // Playback and timeline marks always use the exact chapter start.
  pausedOffset?: number;
}>;

export type ChapterSet = Named & Readonly<{
  role?: string;
  timeline: string;
  variants: NonEmpty<ChapterVariant>;
}>;

// Presentation hints only. Actions are invoked by ID and never persisted.
export type Action = Named & Readonly<{
  role?: string;
  quick?: boolean; // Eligible for a shortcut, independent of role.
  relatedTo?: string; // A choice on this track.
}>;

export type ActionState = Readonly<{
  track: string;
  choices: Readonly<Record<string, string>>;
  clock?: Readonly<{ position: number; duration: number; playing: boolean }>;
}>;

// Only this track's choices and its own clock can be targeted.
export type Effect =
  | Readonly<{ type: "set"; choice: string; value: string }>
  | Readonly<{ type: "seek"; position: number; play?: boolean }>;
export type ActionResolver = (id: string, state: ActionState) => readonly Effect[];

export type Track = Named & Readonly<{
  actionLabel?: string; // Concise alternative for switching to this track.
  source: string; // Logical source ID, resolved inside the work. Never a URL.
  timeline?: string;
  choices?: readonly Choice[];
  actions?: readonly Action[];
  reviewActions?: readonly Action[]; // Added only in review mode. Shares the action ID namespace.
}>;

export type TrackGroup = Named & Readonly<{
  kind: "video" | "audio";
  role: "main" | "auxiliary";
  selection: "one" | "optional" | "many";
  initial: readonly string[];
  tracks: NonEmpty<Track>;
  quick?: boolean; // Hint, never a reservation of screen space.
}>;

export type ControlSpec = Readonly<{
  version: 1;
  work: string;
  timelines: readonly Timeline[];
  groups: readonly TrackGroup[];
  chapterSets?: readonly ChapterSet[];
}>;

// Track IDs are unique in a work. Only choices persist when a track is inactive.
export type Selection = Readonly<{
  chapterSet?: string; // Preferred index for this work, independent of the track.
  groups: Readonly<Record<string, readonly string[]>>;
  choices: Readonly<Record<string, Readonly<Record<string, string>>>>;
}>;
export type Clocks = Readonly<Record<string, Readonly<{ at: number; playing: boolean }>>>;

export type Command =
  | { type: "select"; group: string; tracks: readonly string[] }
  | { type: "set"; track: string; choice: string; value: string }
  | { type: "selectChapterSet"; set: string }
  | { type: "chapter"; set: string; id: string }
  | { type: "invoke"; track: string; action: string };

export type Snapshot = Readonly<{
  revision: number; // Advances on structural changes, never on clock ticks.
  supported: readonly string[]; // Track IDs available at this output.
  selection: Selection;
  clocks: Clocks;
}>;

export type Result =
  | { status: "applied" | "unchanged"; snapshot: Snapshot }
  | { status: "rejected"; reason: "invalid" | "unavailable" | "stale" | "failed" };

export interface ControlPort {
  readonly spec: ControlSpec;
  read(): Snapshot;
  dispatch(command: Command, revision: number): Promise<Result>;
  // Notify all surfaces of committed changes. Sample continuous time with read().
  subscribe(listener: (snapshot: Snapshot) => void): () => void;
}
