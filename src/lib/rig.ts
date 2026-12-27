/* One small mutable object shared by the page and the WebGL scene, so scrolling never re-renders React. */
export const rig = {
  t: 0, // where the camera is on the lap, 0 to 1
  dwell: 0, // 1 when a chapter sits in the middle of the screen
  crane: 0, // 1 for the final overhead shot
  speed: 0, // the visitor's scroll speed, as km/h
  active: 0, // index of the chapter on screen
  rewind: 0, // 1 while the lap rewinds
  boost: 0, // a short kick of motion when a cut happens
  reduced: false,
  ready: false,
};

type Fn = () => void;
const subs = new Set<Fn>();
export const onRig = (f: Fn) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const emitRig = () => subs.forEach((f) => f());

/* The visitor's own lap: scroll speed readings, about eight a second while moving. */
export const lap = { trace: [] as number[], started: 0, finished: 0, top: 0 };
export const resetLap = () => {
  lap.trace.length = 0;
  lap.started = performance.now();
  lap.finished = 0;
  lap.top = 0;
};
