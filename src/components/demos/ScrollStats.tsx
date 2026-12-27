"use client";

import { useEffect, useState } from "react";
import { lap } from "@/lib/rig";
import { useInView } from "@/lib/hooks";

type Mode = "raw" | "clean" | "avg" | "fit";
const MODES: [Mode, string][] = [
  ["raw", "Raw"],
  ["clean", "Drop outliers"],
  ["avg", "Moving average"],
  ["fit", "Linear fit"],
];

const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const quant = (a: number[], p: number) => {
  const s = [...a].sort((x, y) => x - y);
  const i = (s.length - 1) * p;
  const f = Math.floor(i);
  return s[f] + (s[Math.min(f + 1, s.length - 1)] - s[f]) * (i - f);
};
const moments = (a: number[]) => {
  const m = mean(a);
  const n = a.length;
  const c = (k: number) => a.reduce((s, v) => s + (v - m) ** k, 0) / n;
  const sd = Math.sqrt(c(2));
  return { m, sd: Math.sqrt((c(2) * n) / Math.max(1, n - 1)), sk: sd ? c(3) / sd ** 3 : 0, ku: sd ? c(4) / sd ** 4 - 3 : 0 };
};

const W = 520;
const H = 170;

export default function ScrollStats() {
  const [mode, setMode] = useState<Mode>("raw");
  const [, tick] = useState(0);
  const [ref, inView] = useInView<HTMLDivElement>();
  useEffect(() => {
    if (!inView) return;
    const id = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [inView]);

  const all = lap.trace.slice(-600).map((v, i) => [i, v] as [number, number]);
  const enough = all.length >= 8;
  let body: React.ReactNode = null;
  let note = "Your scroll speed since the start line, scaled to km/h. Nothing leaves this page.";
  let stats: [string, string][] = [];

  if (enough) {
    const v = all.map((p) => p[1]);
    const q1 = quant(v, 0.25);
    const q3 = quant(v, 0.75);
    const lo = q1 - 1.5 * (q3 - q1);
    const hi = q3 + 1.5 * (q3 - q1);
    const keep = mode === "raw" ? all : all.filter((p) => p[1] >= lo && p[1] <= hi);
    const drop = all.length - keep.length;
    const x = (i: number) => 34 + (i / (all.length - 1)) * (W - 40);
    const y = (s: number) => H - 22 - (s / 350) * (H - 34);
    const path = (a: [number, number][]) => a.map((p, i) => (i ? "L" : "M") + x(p[0]).toFixed(1) + " " + y(p[1]).toFixed(1)).join("");
    const parts: React.ReactNode[] = [];
    if (mode === "raw") parts.push(<path key="r" d={path(all)} fill="none" stroke="var(--red)" strokeWidth={2.5} strokeLinejoin="round" />);
    else {
      parts.push(
        ...keep.map((p) => <circle key={"k" + p[0]} cx={x(p[0])} cy={y(p[1])} r={2.6} fill="var(--ink)" opacity={mode === "clean" ? 0.9 : 0.35} />),
        ...all.filter((p) => p[1] < lo || p[1] > hi).map((p) => <circle key={"o" + p[0]} cx={x(p[0])} cy={y(p[1])} r={4} fill="none" stroke="var(--red)" strokeWidth={2} />),
      );
      if (mode === "avg") {
        const k = 7;
        parts.push(<path key="a" d={path(keep.map((p, i) => [p[0], mean(keep.slice(Math.max(0, i - k), i + k + 1).map((r) => r[1]))]))} fill="none" stroke="var(--red)" strokeWidth={3} strokeLinejoin="round" />);
      }
    }
    if (mode === "clean") note = drop ? `${drop} of ${all.length} readings sit more than 1.5 interquartile ranges outside the middle half, so they are circled and left out.` : `No outliers in ${all.length} readings. You scroll steadily.`;
    if (mode === "avg") note = "Each point becomes the mean of itself and up to seven neighbours on either side.";
    if (mode === "fit") {
      const mx = mean(keep.map((p) => p[0]));
      const my = mean(keep.map((p) => p[1]));
      const b = keep.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / keep.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
      const a0 = my - b * mx;
      const e = all.length - 1;
      parts.push(<path key="f" d={path([[0, a0], [e, a0 + b * e]])} stroke="var(--red)" strokeWidth={3} fill="none" />);
      note = `Speed = ${a0.toFixed(1)} ${b < 0 ? "−" : "+"} ${Math.abs(b).toFixed(2)} × reading number. You are ${Math.abs(b) < 0.05 ? "holding your pace" : b > 0 ? "getting faster" : "slowing down"}.`;
    }
    body = (
      <>
        {[0, 100, 200, 300].map((g) => (
          <g key={g}>
            <line x1={34} x2={W} y1={y(g)} y2={y(g)} stroke="var(--rule)" />
            <text x={28} y={y(g) + 5} textAnchor="end">
              {g}
            </text>
          </g>
        ))}
        <text x={34} y={H - 3}>
          start line
        </text>
        <text x={W - 2} y={H - 3} textAnchor="end">
          now
        </text>
        {parts}
      </>
    );
    const s = moments(keep.map((p) => p[1]));
    const f = (n: number) => n.toFixed(2).replace("-", "−");
    stats = [
      ["mean, km/h", s.m.toFixed(0)],
      ["standard deviation", s.sd.toFixed(0)],
      ["skewness", f(s.sk)],
      ["excess kurtosis", f(s.ku)],
    ];
  }

  return (
    <div className="stats" ref={ref}>
      <h3>The same kind of analysis, on you</h3>
      <svg className="trace" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Chart of your scroll speed since the start line">
        {enough ? body : <text x={0} y={28} className="big">Scroll a little more and your trace appears here.</text>}
      </svg>
      <div className="row" role="group" aria-label="Analysis">
        {MODES.map(([m, l]) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
            {l}
          </button>
        ))}
      </div>
      {stats.length > 0 && (
        <dl className="nums four">
          {stats.map(([a, b]) => (
            <div key={a}>
              <dt>{a}</dt>
              <dd>{b}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="soft">{note}</p>
    </div>
  );
}
