"use client";

import { useEffect, useRef, useState } from "react";

/* The opening titles: five pairs of red lights come on one by one, hold, and go out.
   "full" is the first visit, "short" follows a rewind, "cold" is a quick fade for a returning visitor. */
export type IntroMode = "full" | "short" | "cold";

export default function Intro({ mode, onDone }: { mode: IntroMode; onDone: () => void }) {
  const [lit, setLit] = useState(mode === "short" ? 5 : 0);
  const [stage, setStage] = useState<"titles" | "lights" | "out" | "gone">(mode === "full" ? "titles" : mode === "short" ? "lights" : "out");
  const done = useRef(false);
  const finish = useRef(onDone);
  finish.current = onDone;

  const end = () => {
    if (done.current) return;
    done.current = true;
    setStage("out");
    setLit(0);
    window.setTimeout(() => {
      setStage("gone");
      finish.current();
    }, 900);
  };

  useEffect(() => {
    const T: number[] = [];
    const at = (ms: number, f: () => void) => T.push(window.setTimeout(f, ms));
    if (mode === "cold") {
      at(60, end);
    } else if (mode === "short") {
      at(900 + Math.random() * 400, end);
    } else {
      at(1700, () => setStage("lights"));
      for (let i = 1; i <= 5; i++) at(1900 + i * 520, () => setLit(i));
      at(1900 + 5 * 520 + 700 + Math.random() * 600, end);
    }
    const skip = (e: KeyboardEvent) => {
      if (e.key === "Tab") return;
      end();
    };
    addEventListener("keydown", skip);
    return () => {
      T.forEach(clearTimeout);
      removeEventListener("keydown", skip);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  if (stage === "gone") return null;
  return (
    <div className={`intro is-${stage} mode-${mode}`} role="dialog" aria-modal="true" aria-label="Opening titles" onClick={end}>
      <div className="intro-titles" aria-hidden>
        <p className="mono">A lap by</p>
        <p className="intro-name">Shashwat Karn</p>
        <p className="mono dim">Night session · Lap 01 of 01</p>
      </div>
      <div className="gantry" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className={`pod ${i < lit ? "on" : ""}`}>
            <i />
            <i />
          </div>
        ))}
      </div>
      <p className="intro-cap mono" aria-live="polite">
        {stage === "out" ? "Lights out" : lit ? `${lit} of 5` : "Formation lap complete"}
      </p>
      <button type="button" className="intro-skip" onClick={(e) => { e.stopPropagation(); end(); }}>
        Skip intro
      </button>
      <div className="intro-flash" aria-hidden />
    </div>
  );
}
