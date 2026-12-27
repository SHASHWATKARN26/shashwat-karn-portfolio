"use client";

import { useEffect, useMemo, useRef } from "react";
import { BOUNDS, CIRCUIT, STOPS } from "@/lib/laps";
import { lap, rig } from "@/lib/rig";
import { fmtLap } from "@/lib/hooks";
import { PERSON } from "@/data/content";

export type Stop = { id: string; turn: string; title: string; label: string };

const ptAt = (t: number) => CIRCUIT[Math.min(CIRCUIT.length - 1, Math.max(0, Math.floor((((t % 1) + 1) % 1) * CIRCUIT.length)))];

export default function Hud({ stops, active, onJump, onBrief, live }: { stops: Stop[]; active: number; onJump: (i: number) => void; onBrief: () => void; live: boolean }) {
  const timer = useRef<HTMLSpanElement>(null);
  const speed = useRef<HTMLSpanElement>(null);
  const car = useRef<SVGCircleElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  const d = useMemo(() => CIRCUIT.map((p, i) => (i ? "L" : "M") + p[0].toFixed(0) + " " + p[1].toFixed(0)).join("") + "Z", []);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const now = lap.finished || performance.now();
      if (timer.current) timer.current.textContent = live && lap.started ? fmtLap((now - lap.started) / 1000) : "0:00.0";
      if (speed.current) speed.current.textContent = String(Math.round(rig.speed));
      const p = ptAt(rig.t);
      car.current?.setAttribute("cx", p[0].toFixed(1));
      car.current?.setAttribute("cy", p[1].toFixed(1));
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, rig.t).toFixed(4)})`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [live]);

  const here = stops[active];

  return (
    <>
      <div className="lapbar" aria-hidden>
        <div ref={bar} />
      </div>
      <header className="top">
        <button type="button" className="chip name" onClick={() => onJump(0)} aria-label={`${PERSON.name}, back to the start`}>
          <span className="mono-mark">SK</span>
          <span className="nm">{PERSON.name}</span>
        </button>
        <nav className="top-r" aria-label="Quick links">
          <button type="button" className="chip" onClick={onBrief}>
            30-second version
          </button>
          <a className="btn chip mail" href={`mailto:${PERSON.email}`}>
            Email me
          </a>
        </nav>
      </header>

      <div className="telemetry" aria-hidden>
        <div className="tl-row">
          <span className="mono dim">Lap</span>
          <span ref={timer} className="tl-time">
            0:00.0
          </span>
        </div>
        <div className="tl-row">
          <span className="mono dim">Speed</span>
          <span>
            <span ref={speed} className="tl-speed">
              0
            </span>
            <small> km/h</small>
          </span>
        </div>
        <div className="tl-now">
          <span className="tl-turn">{here?.turn}</span>
          <span className="tl-title">{here?.title}</span>
        </div>
      </div>

      <nav className="map" aria-label="Circuit map: jump to a turn">
        <svg viewBox={`${BOUNDS.x0 - 80} ${BOUNDS.y0 - 80} ${BOUNDS.w + 160} ${BOUNDS.h + 160}`} className="map-svg">
          <g>
            <path d={d} className="map-road" />
            {stops.map((s, i) => {
              if (i === stops.length - 1) return null;
              const p = ptAt(STOPS[i]);
              return (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  aria-label={`${s.turn}: ${s.title}`}
                  aria-current={i === active ? "location" : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    onJump(i);
                  }}
                >
                  <circle cx={p[0]} cy={p[1]} r={70} className="map-hit" />
                  <circle cx={p[0]} cy={p[1]} r={i === active ? 34 : 24} className="map-pt" />
                </a>
              );
            })}
            <circle ref={car} r={30} className="map-car" />
          </g>
        </svg>
        <ol className="map-list">
          {stops.map((s, i) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={i === active ? "location" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onJump(i);
                }}
              >
                <span>{s.turn}</span> {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
