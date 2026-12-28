/* The typed surface of the 3D circuit. Everything outside src/world talks to the renderer through this. */

export type Vec3 = [number, number, number];

/** What the page tells the renderer each frame. */
export interface WorldState {
  /** Position along the lap, 0 at the start line and 1 at the finish. */
  t: number;
  /** Where the car is drawn; runs ahead of t when the car laps by itself. */
  car: number;
  /** The stops being travelled between, and how far (0 to 1). */
  a: number;
  b: number;
  q: number;
  /** Screen offset for the camera target, so the scene clears the text panel. */
  shift: [number, number];
  shiftE?: [number, number];
  steer: number;
  speed: number;
  intro: number;
  lights: number;
  yaw: number;
  mouse: [number, number];
  time: number;
  go: number;
}

/** Live values from the demos, which the trackside props react to. */
export interface WorldDemo {
  bars: number[];
  plates: number;
  gates: number[];
  ask: number;
  level: number;
  lapse: number;
}

export interface TrackStop {
  t: number;
  P: Vec3;
  T: Vec3;
  O: Vec3;
  L: Vec3;
}

export interface World {
  Track: { line: number[][]; pow: number[] };
  ST: TrackStop[];
  N: number;
  START: number;
  dirty: boolean;
  state: WorldState;
  demo: WorldDemo;
  lineAt(t: number): Vec3;
  speeds(bins: Uint8Array): void;
  resize(width: number, height: number, dpr: number): void;
  render(dt: number): void;
}
