"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/hooks";

const QA: [string, number][] = [
  ["What is a good biryani recipe?", 0],
  ["Who leads the driver standings?", 1],
  ["Why does an undercut work?", 3],
];
const STEPS = ["Is it about F1?", "Can the loaded data answer?", "Asked before? Use the cache", "Ask the AI model"];
const ANSWERS = [
  "Stopped at the first check, so no model is called.",
  "Answered from the standings already on the page. Faster, free, and it can’t be made up.",
  "Asked before, so the saved answer comes back. No second model call.",
  "Only now does it call the model, through the server. The answer is saved for next time.",
];

export default function Routing() {
  const reduced = useReducedMotion();
  const [reach, setReach] = useState(-1);
  const [end, setEnd] = useState(-1);
  const [answer, setAnswer] = useState("Pick a question. Ask the same one twice to see the cache work.");
  const asked = useRef(new Set<string>());
  const calls = useRef(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const ask = (q: string, lvl: number) => {
    let stop = lvl;
    if (lvl === 3 && asked.current.has(q)) stop = 2;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setReach(-1);
    setEnd(-1);
    setAnswer("Checking…");
    for (let i = 0; i <= stop; i++)
      timers.current.push(
        window.setTimeout(() => {
          setReach(i);
          if (i !== stop) return;
          if (stop === 3) {
            calls.current++;
            asked.current.add(q);
          }
          setEnd(stop);
          setAnswer(`${ANSWERS[stop]} Model calls so far: ${calls.current}.`);
        }, reduced ? 0 : i * 420),
      );
  };

  return (
    <div className="routing">
      <h3>Ask it something and see how far the question gets</h3>
      <div className="row stack">
        {QA.map(([q, l]) => (
          <button key={q} type="button" onClick={() => ask(q, l)}>
            {q}
          </button>
        ))}
      </div>
      <ol className="route">
        {STEPS.map((s, i) => (
          <li key={s} className={i === end ? "here" : i <= reach ? "pass" : ""}>
            <span>{String(i + 1).padStart(2, "0")}</span>
            {s}
          </li>
        ))}
      </ol>
      <p className="answer" aria-live="polite">
        {answer}
      </p>
      <p className="soft">This demo shows the routing only; it makes no real AI calls.</p>
    </div>
  );
}
