/* Corner 1 demo: the statistics from F1 Probability, run on the visitor's own scroll speed. */
import { $, $$, clamp, mean } from '../lib/dom';
import { app } from '../app';

type Mode = 'raw' | 'clean' | 'avg' | 'fit';
type Point = [index: number, speed: number];

/** Scroll speed readings in km/h, taken ten times a second while moving. */
export const samples: number[] = [];
let mode: Mode = 'raw';
let stale = true;

export const markStale = (): void => { stale = true; };
export const isStale = (): boolean => stale;

const moments = (a: number[]) => {
  const m = mean(a), n = a.length, c = (k: number) => a.reduce((s, v) => s + (v - m) ** k, 0) / n, sd = Math.sqrt(c(2));
  return { m, sd: Math.sqrt(c(2) * n / Math.max(1, n - 1)), sk: sd ? c(3) / sd ** 3 : 0, ku: sd ? c(4) / sd ** 4 - 3 : 0 };
};
const quantile = (a: number[], p: number) => {
  const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * p, f = Math.floor(i);
  return s[f] + (s[Math.min(f + 1, s.length - 1)] - s[f]) * (i - f);
};

export function redraw(): void {
  stale = false;
  const svg = $<SVGSVGElement>('#trace'), w = svg.clientWidth || 500, h = 170;
  const all: Point[] = samples.slice(-600).map((v, i) => [i, v]);
  if (all.length < 8) {
    svg.innerHTML = `<text x="0" y="28" fill="currentColor" font-size="15">Keep scrolling and your speed trace appears here.</text>`;
    $('#moments').innerHTML = '';
    return;
  }
  const v = all.map(p => p[1]), q1 = quantile(v, .25), q3 = quantile(v, .75), lo = q1 - 1.5 * (q3 - q1), hi = q3 + 1.5 * (q3 - q1);
  const keep = mode === 'raw' ? all : all.filter(p => p[1] >= lo && p[1] <= hi), dropped = all.length - keep.length;
  const X = (i: number) => 34 + i / (all.length - 1) * (w - 40), Y = (s: number) => h - 22 - s / 350 * (h - 34);
  const path = (a: Point[]) => a.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');

  let out = [0, 100, 200, 300].map(g => `<line x1="34" x2="${w}" y1="${Y(g)}" y2="${Y(g)}" stroke="var(--rule)"/><text x="28" y="${Y(g) + 5}" text-anchor="end" font-size="12" fill="var(--soft)">${g}</text>`).join('')
    + `<text x="34" y="${h - 3}" font-size="12" fill="var(--soft)">start line</text><text x="${w - 2}" y="${h - 3}" text-anchor="end" font-size="12" fill="var(--soft)">now</text>`;
  if (mode === 'raw') out += `<path d="${path(all)}" fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round"/>`;
  else {
    out += keep.map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="2.6" fill="var(--ink)" opacity="${mode === 'clean' ? .9 : .35}"/>`).join('')
      + all.filter(p => p[1] < lo || p[1] > hi).map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="4" fill="none" stroke="var(--red)" stroke-width="2"/>`).join('');
    if (mode === 'avg') {
      const k = 7;
      out += `<path d="${path(keep.map((p, i) => [p[0], mean(keep.slice(Math.max(0, i - k), i + k + 1).map(r => r[1]))]))}" fill="none" stroke="var(--red)" stroke-width="3" stroke-linejoin="round"/>`;
    }
  }

  let note = 'Your scroll speed since the start line, scaled to km/h. It never leaves this page.';
  if (mode === 'clean') note = dropped ? `${dropped} of ${all.length} readings sit more than 1.5 interquartile ranges outside the middle half, so they are circled and left out.` : `No outliers in ${all.length} readings. You scroll steadily.`;
  if (mode === 'avg') note = 'Each point becomes the mean of itself and up to seven neighbours on either side.';
  if (mode === 'fit') {
    const mx = mean(keep.map(p => p[0])), my = mean(keep.map(p => p[1]));
    const b = keep.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / keep.reduce((s, p) => s + (p[0] - mx) ** 2, 0), a0 = my - b * mx, e = all.length - 1;
    out += `<path d="${path([[0, a0], [e, a0 + b * e]])}" stroke="var(--red)" stroke-width="3" fill="none"/>`;
    note = `Speed = ${a0.toFixed(1)} ${b < 0 ? '−' : '+'} ${Math.abs(b).toFixed(2)} × reading number. You are ${Math.abs(b) < .05 ? 'holding your pace' : b > 0 ? 'speeding up' : 'slowing down'}.`;
  }
  svg.innerHTML = out;
  $('#trace-note').textContent = note;

  const s = moments(keep.map(p => p[1])), f = (x: number) => x.toFixed(2).replace('-', '−');
  $('#moments').innerHTML = ([['mean, km/h', s.m.toFixed(0)], ['standard deviation', s.sd.toFixed(0)], ['skewness', f(s.sk)], ['excess kurtosis', f(s.ku)]] as const)
    .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');

  /* the trackside bar chart shows the same histogram */
  const H = Array<number>(15).fill(0);
  keep.forEach(p => H[clamp(Math.floor(p[1] / 342 * 15), 0, 14)]++);
  const top = Math.max(...H);
  app.demo.bars = H.map(n => n / top);
  app.needs = Math.max(app.needs, 2);
}

export function initStats(): void {
  $('#modes').addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    mode = b.dataset.m as Mode;
    $$('#modes button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    redraw();
  });
  redraw();
}
