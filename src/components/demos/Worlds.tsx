"use client";

import { useState } from "react";

const NEED = [9, 17, 12, 24, 11, 20, 8, 14, 27, 10, 18, 12, 22, 13, 16, 25, 11, 19, 15, 23];
const USUAL = 12;

/* One-sided 95% Clopper–Pearson lower bound for k successes in n trials. */
const bound = (k: number, n: number) => {
  if (!k) return 0;
  const C = (n: number, r: number) => {
    let c = 1;
    for (let i = 0; i < r; i++) c = (c * (n - i)) / (i + 1);
    return c;
  };
  const tail = (p: number) => {
    let s = 0;
    for (let i = k; i <= n; i++) s += C(n, i) * p ** i * (1 - p) ** (n - i);
    return s;
  };
  let a = 0;
  let b = 1;
  for (let i = 0; i < 50; i++) {
    const m = (a + b) / 2;
    if (tail(m) > 0.05) b = m;
    else a = m;
  }
  return a;
};

export default function Worlds() {
  const [x, setX] = useState(USUAL);
  const ok = NEED.map((n) => x >= n);
  const k = ok.filter(Boolean).length;
  return (
    <div className="worlds-demo">
      <label htmlFor="cut" className="lab">
        Applicant cuts card debt by <output>{x}</output>%
      </label>
      <input id="cut" type="range" min={0} max={30} value={x} onChange={(e) => setX(+e.target.value)} />
      <div className="row">
        <button type="button" aria-pressed={x === 12} onClick={() => setX(12)}>
          Usual advice
        </button>
        <button type="button" aria-pressed={x === 27} onClick={() => setX(27)}>
          Certified plan
        </button>
      </div>
      <div className="worlds" role="img" aria-label={`Twenty plausible worlds; the plan works in ${k}`}>
        {ok.map((v, i) => (
          <i key={i} className={v ? "ok" : ""} style={{ transitionDelay: `${i * 18}ms` }} />
        ))}
      </div>
      <p className="verdict" aria-live="polite">
        {x < USUAL ? "The model still says no. " : "The model says yes. "}
        The plan really works in {k} of 20 worlds.
        {x >= USUAL ? ` Certificate: at least ${Math.floor(bound(k, 20) * 100)}%.` : ""}
      </p>
      <p className="soft">A toy with made-up numbers, to show the idea. The certificate is a real one-sided 95% Clopper–Pearson bound.</p>
    </div>
  );
}
