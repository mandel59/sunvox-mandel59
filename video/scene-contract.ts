/// <reference lib="dom" />
import type { ActionResolver, ControlSpec } from "./control-contract.ts";
// Ryusei Video — player/content interface, v1. No runtime dependency.

type Meta = Readonly<{
  version: 1;
  id: string;
  title: string;
  duration: number; // seconds
  poster: string;
  posterTime?: number; // Optional initial still, independent of playback time
  thumbnail: string;
}>;

type Presentation = Readonly<{
  id: string;
  aspect: readonly [width: number, height: number]; // authored frame or mono preview
  chapters?: readonly (readonly [seconds: number, title: string])[];
  thumbnail?: string;
}>;

export type Mode = "flat" | "stage" | "world";
export type Variant = Presentation & Readonly<{
  mode: Mode;
  entry: string;
  route?: string;
  aliases?: readonly string[];
  // Optional, presentation-local choices. First value is the default.
  choices?: Readonly<Record<string, readonly [string, ...string[]]>>;
}>;

type FeatureFormat = Readonly<{
  rate: number; // samples per second, independent of the audio sample rate
  names: readonly [string, ...string[]];
}>;

export type Film = Meta & (
  | { readonly kind: "video"; readonly src: string; readonly view: Presentation }
  | { readonly kind: "scene";
      readonly controls?: ControlSpec;
      readonly audio: null | Readonly<{
        entry: string;
        sampleRate: number;
        features?: FeatureFormat;
      }>;
      readonly views: readonly [Variant, ...Variant[]] }
);

// One source for the whole scene, independent of the current presentation.
export type AudioBlock = Readonly<{
  start: number;  // first sample frame, inclusive
  frames: number; // valid stereo frames, excluding any trailing padding
  left: Float32Array;
  right: Float32Array;
  features?: Readonly<{ start: number; values: Float32Array }>;
}>;
export interface AudioSource {
  next(): Promise<AudioBlock | null>;
  dispose(): void;
}
export interface AudioModule {
  createAudio(options: { signal: AbortSignal }): Promise<AudioSource>;
}

export type Frame = Readonly<{
  time: number; // media seconds at the output, shared by all views
  epoch: number; // changes on a discontinuity such as a seek or a loop
  features: null | (FeatureFormat & Readonly<{
    available: number; // valid feature frames from the beginning
    values: Float32Array; // interleaved by name, borrowed from the host
  }>);
  choices: Readonly<Record<string, string>>;
}>;

export type Target = Readonly<{
  framebuffer: WebGLFramebuffer | null;
  viewport: readonly [x: number, y: number, width: number, height: number];
}>;
type Vec3 = readonly [number, number, number];
export type Screen = Readonly<{
  center: Vec3;
  right: Vec3;
  up: Vec3;
  forward: Vec3;
  width: number;
  height: number;
  distance: number;
}>;
export type Eye = Readonly<{
  eye: "left" | "right" | "none";
  viewFromWorld: Float32Array;
  clipFromView: Float32Array;
}>;
export type View =
  | { readonly kind: "flat" }
  | { readonly kind: "preview"; readonly yaw: number; readonly pitch: number }
  | (Eye & { readonly kind: "stage"; readonly screen: Screen })
  | (Eye & { readonly kind: "world" });

export interface Renderer {
  prepare(frame: Frame): void;
  draw(view: View, target: Target): void;
  dispose(): void;
}
export interface VisualModule {
  resolveAction?: ActionResolver;
  createRenderer(options: { gl: WebGL2RenderingContext; signal: AbortSignal }): Promise<Renderer>;
}
