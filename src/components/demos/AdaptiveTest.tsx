"use client";

import { useState } from "react";
import { clamp } from "@/lib/laps";

type Q = [number, string, string[]];
const BANK: Q[] = [
  [-2, "Which end of a stack do you remove from?", ["The top", "The bottom", "The middle", "Either end"]],
  [-1.5, "Which structure serves items in the order they arrived?", ["Queue", "Stack", "Heap", "Tree"]],
  [-1, "What does binary search need the data to be?", ["Sorted", "Unique", "Numeric", "Linked"]],
  [-0.5, "What is the average lookup time in a hash table?", ["O(1)", "O(log n)", "O(n)", "O(n log n)"]],
  [0, "Which walk of a binary search tree visits keys in sorted order?", ["In-order", "Pre-order", "Post-order", "Level-order"]],
  [0.5, "What is quicksort’s worst case?", ["O(n²)", "O(n log n)", "O(n)", "O(log n)"]],
  [1, "Shortest paths with negative edges but no negative cycle: which algorithm?", ["Bellman–Ford", "Dijkstra", "Prim", "Kruskal"]],
  [1.5, "How long does it take to build a heap from n unsorted items?", ["O(n)", "O(n log n)", "O(log n)", "O(n²)"]],
  [2, "Amortised cost of find in a disjoint set with path compression and union by rank?", ["O(α(n))", "O(log n)", "O(n)", "O(√n)"]],
  [2.5, "Which finds strongly connected components in a single depth-first pass?", ["Tarjan’s", "Kosaraju’s", "Floyd–Warshall", "Prim’s"]],
];
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const LABEL = (b: number) => (b < -0.75 ? "easy" : b < 0.75 ? "medium" : "hard");
const mastery = (s: number) => sig((s - 0.8) * 1.25);
const shuffle = (q: Q) => q[2].map((t, i) => [t, i] as [string, number]).sort(() => Math.random() - 0.5);
/* the first question is drawn on the server too, so its order must not be random */
const fixed = (q: Q) => q[2].map((t, i) => [t, i] as [string, number]).map((_, i, a) => a[(i + 2) % a.length]);
const pick = (skill: number, used: Q[]) => {
  const left = BANK.filter((q) => !used.includes(q));
  if (used.length >= 5 || !left.length) return null;
  return left.reduce((a, b) => (Math.abs(b[0] - skill) < Math.abs(a[0] - skill) ? b : a));
};

export default function AdaptiveTest() {
  const [state, setState] = useState(() => {
    const now = pick(0, [])!;
    return { skill: 0, used: [now] as Q[], now: now as Q | null, order: fixed(now), why: "Question 1 of 5. It starts in the middle, then follows you." };
  });
  const m = mastery(state.skill);

  const answer = (i: number) => {
    const { now, skill, used } = state;
    if (!now) return;
    const ok = i === 0;
    const p = 0.25 + 0.75 * sig((skill - now[0]) * 1.25);
    const ns = clamp(skill + 1.9 * ((ok ? 1 : 0) - p), -2.6, 3);
    const next = pick(ns, used);
    const said = ok ? "Right" : `Not quite, it was ${now[2][0]}`;
    if (next)
      setState({ skill: ns, used: [...used, next], now: next, order: shuffle(next), why: `${said}. Question ${used.length + 1} of 5 is ${LABEL(next[0])}, the closest match to your level now.` });
    else setState({ skill: ns, used, now: null, order: [], why: `${said}. The real app has 138 questions on 23 topics and fits the plan to your weekly hours.` });
  };

  const restart = () => {
    const now = pick(0, [])!;
    setState({ skill: 0, used: [now], now, order: shuffle(now), why: "Question 1 of 5. It starts in the middle, then follows you." });
  };

  const verdict = m > 0.7 ? "That is above the 70% target. Next on your roadmap: graphs, then review in a week." : m > 0.4 ? "Nearly there. Your roadmap would start with heaps and graphs this week." : "Good to know early. Your roadmap would start with stacks, queues and searching.";

  return (
    <div className="adaptive">
      <h3>Take five questions and watch it find your level</h3>
      <div className="level">
        <div className="bubbles" role="img" aria-label={`Estimated mastery ${Math.round(m * 100)}%`}>
          {[...Array(10)].map((_, i) => (
            <i key={i} style={{ ["--f" as string]: clamp(m * 10 - i, 0, 1).toFixed(2) }} />
          ))}
        </div>
        <span className="mastery">{Math.round(m * 100)}%</span>
      </div>
      <p className="q" aria-live="polite">
        {state.now ? state.now[1] : verdict}
      </p>
      <div className="opts">
        {state.now ? (
          state.order.map(([t, i]) => (
            <button key={t} type="button" onClick={() => answer(i)}>
              {t}
            </button>
          ))
        ) : (
          <button type="button" onClick={restart}>
            Take it again
          </button>
        )}
      </div>
      <p className="soft">{state.why}</p>
    </div>
  );
}
