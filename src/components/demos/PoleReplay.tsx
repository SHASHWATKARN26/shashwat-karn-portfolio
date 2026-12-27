"use client";

import { useMemo, useState } from "react";
import { LAPS, clamp, posAt, speedAt } from "@/lib/laps";
import { fmtLap, useInView, useReducedMotion, useTicker } from "@/lib/hooks";

const S1 = 17.196;
const S2 = S1 + 35.882;
const SECTORS: [string, number, number][] = [
  ["Sector 1", 17.196, 17.171],
  ["Sector 2", 35.882, 35.913],
  ["Sector 3", 30.878, 30.989],
];

const W = 560;
const H = 130;
const X = (t: number) => 34 + (t / 84.1) * (W - 38);
const Y = (v: number) => H - 20 - ((v - 50) / 290) * (H - 28);

export default function PoleReplay() {
  const reduced = useReducedMotion();
  const [ref, inView] = useInView<HTMLDivElement>("100px");
  const [t, setT] = useState(0);
  const [on, setOn] = useState(true);
  const [rate, setRate] = useState(4);
  const playing = on && !reduced;

  useTicker(inView && playing, (dt) =>
    setT((v) => {
      const n = v + dt * rate;
      return n > 84.1 + 3 * rate ? 0 : n;
    }),
  );

  const statics = useMemo(() => {
    let d = "";
    for (let s = 0; s <= 84; s += 0.125) d += (s ? "L" : "M") + posAt(LAPS[0], s).map((v) => v.toFixed(1)).join(" ");
    const line = (i: number) => LAPS[i].v.map((v, k) => (k ? "L" : "M") + X(Math.min(k / 2, LAPS[i].time)).toFixed(1) + " " + Y(v).toFixed(1)).join("");
    return { d, lines: [line(1), line(0)] };
  }, []);

  const clock = Math.min(t, 84.073);

  return (
    <div className="pole" ref={ref}>
      <div className="pole-top">
        <svg className="yas" viewBox="-590 -275 1820 910" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Yas Marina Circuit traced from car positions, with both cars moving round it">
          <path d={statics.d} className="edge" />
          <path d={statics.d} className="road" />
          <path className="sf" d="M209 44V96" />
          {LAPS.map((l, i) => {
            const T = Math.min(t, l.time);
            let pts = "";
            for (let k = 0; k <= 12; k++) pts += posAt(l, Math.max(0, T - 1.8 + k * 0.15)).map((v) => v.toFixed(1)).join(",") + " ";
            return <polyline key={l.name} points={pts} fill="none" stroke={l.color} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" opacity={0.75} />;
          })}
          {[...LAPS].reverse().map((l) => {
            const p = posAt(l, Math.min(t, l.time));
            return <circle key={l.name} cx={p[0]} cy={p[1]} r={l === LAPS[0] ? 17 : 15} fill={l.color} stroke="#05070d" strokeWidth={5} />;
          })}
        </svg>
        <ul className="who">
          {LAPS.map((l) => {
            const T = Math.min(t, l.time);
            const k = clamp(Math.round(T * 2), 0, 168);
            const th = l.th[k];
            const done = t >= l.time;
            const thr = th === "b" ? 100 : Math.min(10, +th + (th === "9" ? 1 : 0)) * 10;
            return (
              <li key={l.name} style={{ ["--c" as string]: l.color }}>
                <b>
                  {l.name}, {l.team}
                </b>
                <strong>{Math.round(speedAt(l, T))}</strong> <small>km/h</small>
                <span>{done ? `Lap 1:${(l.time - 60).toFixed(3)}` : `Gear ${l.ge[k]}, ${th === "b" ? "braking" : th === "9" ? "full throttle" : th === "0" ? "coasting" : "part throttle"}`}</span>
                <i>
                  <u style={{ width: `${thr}%`, background: th === "b" ? "var(--red)" : l.color }} />
                </i>
              </li>
            );
          })}
        </ul>
      </div>
      <svg className="pole-trace" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Speed of both cars through the lap, in kilometres per hour">
        {[100, 200, 300].map((g) => (
          <g key={g}>
            <line x1={34} x2={W} y1={Y(g)} y2={Y(g)} stroke="var(--rule)" />
            <text x={28} y={Y(g) + 4} textAnchor="end">
              {g}
            </text>
          </g>
        ))}
        {[S1, S2].map((s) => (
          <line key={s} x1={X(s)} x2={X(s)} y1={4} y2={H - 20} stroke="var(--rule)" strokeDasharray="3 4" />
        ))}
        {(
          [
            ["Sector 1", S1 / 2],
            ["Sector 2", (S1 + S2) / 2],
            ["Sector 3", (S2 + 84) / 2],
          ] as [string, number][]
        ).map(([n, s]) => (
          <text key={n} x={X(s)} y={H - 4} textAnchor="middle">
            {n}
          </text>
        ))}
        <path d={statics.lines[0]} fill="none" stroke={LAPS[1].color} strokeWidth={2} />
        <path d={statics.lines[1]} fill="none" stroke={LAPS[0].color} strokeWidth={2} />
        <line x1={X(Math.min(t, 84.1))} x2={X(Math.min(t, 84.1))} y1={2} y2={H - 20} stroke="#fff" strokeWidth={2} />
      </svg>
      <div className="ctl">
        <button type="button" className="go" onClick={() => { if (!on && t >= 84) setT(0); setOn(!on); }} aria-pressed={!playing}>
          {playing ? "Pause" : "Play"}
        </button>
        <span className="clock">{fmtLap(clock)}</span>
        <input
          type="range"
          min={0}
          max={84.1}
          step={0.1}
          value={Math.min(t, 84.1)}
          aria-label="Position in the lap"
          onChange={(e) => {
            setOn(false);
            setT(+e.target.value);
          }}
        />
        <button type="button" onClick={() => setRate(rate === 4 ? 1 : 4)}>
          {rate === 4 ? "Real time" : "4× speed"}
        </button>
      </div>
      {reduced && <p className="soft">Motion is reduced on this device, so drag the slider to move both cars.</p>}
      <ul className="sectors">
        {SECTORS.map(([n, a, b]) => {
          const g = Math.abs(a - b);
          const w = a < b ? 0 : 1;
          return (
            <li key={n}>
              <span>{n}</span>
              <i>
                <b style={{ width: `${((g / 0.111) * 100).toFixed(0)}%`, background: LAPS[w].color }} />
              </i>
              <strong>
                {LAPS[w].name} by {g.toFixed(3)} s
              </strong>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
