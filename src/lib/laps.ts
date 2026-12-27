import { POLE_LAPS } from "@/data/poleLaps";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const cr = (a: number, b: number, c: number, d: number, u: number) =>
  0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);

export type Lap = {
  name: string;
  team: string;
  color: string;
  time: number;
  p: [number, number][];
  v: number[];
  th: string;
  ge: string;
};

const TEAMS: Record<string, [string, string]> = {
  Hadjar: ["Red Bull", "#7ea4ff"],
  Antonelli: ["Mercedes", "#58d6b8"],
};

/* Positions are stored as metres every half second from the start line. */
export const LAPS: Lap[] = POLE_LAPS.map((l) => {
  const n = l.xy.split(",").map(Number);
  return {
    name: l.name,
    team: TEAMS[l.name]?.[0] ?? "",
    color: TEAMS[l.name]?.[1] ?? "#fff",
    time: l.time,
    p: Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2 + 1], n[i * 2]] as [number, number]),
    v: l.sp.split(",").map(Number),
    th: l.th,
    ge: l.ge,
  };
});

export const posAt = (l: Lap, t: number): [number, number] => {
  const f = clamp(t * 2, 0, l.p.length - 1.001);
  const i = Math.floor(f);
  const u = f - i;
  const g = (k: number) => l.p[clamp(k, 0, l.p.length - 1)];
  return [0, 1].map((c) => cr(g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c], u)) as [number, number];
};

export const speedAt = (l: Lap, t: number) => {
  const f = clamp(t * 2, 0, l.v.length - 1.001);
  const i = Math.floor(f);
  return l.v[i] + (l.v[i + 1] - l.v[i]) * (f - i);
};

/* The circuit outline, traced from the pole lap, as one closed loop of points. */
export const CIRCUIT: [number, number][] = (() => {
  const out: [number, number][] = [];
  const lap = LAPS[0];
  for (let t = 0; t < lap.time; t += 0.25) out.push(posAt(lap, t));
  return out;
})();

export const BOUNDS = (() => {
  const xs = CIRCUIT.map((p) => p[0]);
  const ys = CIRCUIT.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
})();

/* Where each part of the site sits on the lap, as a fraction of the lap.
   The seven turns are the seven slowest corners of the real pole lap. */
const CORNERS = [12, 43, 79, 111, 133, 143, 161].map((i) => i / 168);
export const STOPS = [0, ...CORNERS, 0.972, 0.988, 1];
