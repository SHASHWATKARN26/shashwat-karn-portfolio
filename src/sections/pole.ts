/* A real pole lap: Hadjar and Antonelli released from one start line, with speed, gear and throttle. */
import { POLE_LAPS } from '../data/lap-data';
import { $, clamp } from '../lib/dom';
import { app, motionOn } from '../app';

const COL = ['#8aaeff', '#5fdcbf'] as const;
const LAP_END = 84.1;
const SECTORS: [string, number, number][] = [['Sector 1', 17.196, 17.171], ['Sector 2', 35.882, 35.913], ['Sector 3', 30.878, 30.989]];

interface Lap { name: string; time: number; p: [number, number][]; v: number[]; th: string; ge: string }

const laps: Lap[] = POLE_LAPS.map(l => {
  const n = l.xy.split(',').map(Number);
  return { name: l.name, time: l.time, th: l.th, ge: l.ge, p: Array.from({ length: n.length / 2 }, (_, i) => [n[i * 2 + 1], n[i * 2]] as [number, number]), v: l.sp.split(',').map(Number) };
});

/* Catmull-Rom between samples, which come every half second. */
const cr = (a: number, b: number, c: number, d: number, u: number) => .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
const posAt = (l: Lap, t: number): [number, number] => {
  const f = clamp(t * 2, 0, l.p.length - 1.001), i = Math.floor(f), u = f - i, g = (k: number) => l.p[clamp(k, 0, l.p.length - 1)];
  return [0, 1].map(c => cr(g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c], u)) as [number, number];
};
const spAt = (l: Lap, t: number) => { const f = clamp(t * 2, 0, l.v.length - 1.001), i = Math.floor(f); return l.v[i] + (l.v[i + 1] - l.v[i]) * (f - i); };
const pedal = (th: string) => th === 'b' ? 'braking' : th === '9' ? 'full throttle' : th === '0' ? 'coasting' : 'part throttle';

const pole = { t: 0, on: !app.calm, rate: 4, ready: false, X: (t: number) => t };

function draw(): void {
  let d = '';
  for (let t = 0; t <= 84; t += .125) d += (t ? 'L' : 'M') + posAt(laps[0], t).map(v => v.toFixed(1)).join(' ');
  $('#yas').innerHTML = `<path d="${d}" class="edge"/><path d="${d}" class="road"/><path class="sf" d="M209 44V96"/>`
    + laps.map((_, i) => `<polyline id="tail${i}" fill="none" stroke="${COL[i]}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>`).join('')
    + laps.map((_, i) => `<circle id="car${i}" r="${i ? 15 : 17}" fill="${COL[i]}" stroke="#0a0d16" stroke-width="5"/>`).reverse().join('');

  const w = 560, h = 130, X = (t: number) => 34 + t / LAP_END * (w - 38), Y = (v: number) => h - 20 - (v - 50) / 290 * (h - 28);
  const line = (l: Lap) => l.v.map((v, i) => (i ? 'L' : 'M') + X(Math.min(i / 2, l.time)).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  const s1 = SECTORS[0][1], s2 = s1 + SECTORS[1][1];
  $('#pole-trace').innerHTML = [100, 200, 300].map(g => `<line x1="34" x2="${w}" y1="${Y(g)}" y2="${Y(g)}" stroke="var(--rule)"/><text x="28" y="${Y(g) + 4}" text-anchor="end">${g}</text>`).join('')
    + [s1, s2].map(s => `<line x1="${X(s)}" x2="${X(s)}" y1="4" y2="${h - 20}" stroke="var(--rule)" stroke-dasharray="3 4"/>`).join('')
    + ([['Sector 1', s1 / 2], ['Sector 2', (s1 + s2) / 2], ['Sector 3', (s2 + 84) / 2]] as const).map(([n, t]) => `<text x="${X(t)}" y="${h - 4}" text-anchor="middle">${n}</text>`).join('')
    + `<path d="${line(laps[1])}" fill="none" stroke="${COL[1]}" stroke-width="2"/><path d="${line(laps[0])}" fill="none" stroke="${COL[0]}" stroke-width="2"/><line id="playhead" y1="2" y2="${h - 20}" stroke="#fff" stroke-width="2"/>`;
  pole.X = X;

  const biggest = Math.max(...SECTORS.map(([, a, b]) => Math.abs(a - b)));
  $('#sectors').innerHTML = SECTORS.map(([n, a, b]) => {
    const gap = Math.abs(a - b), w = a < b ? 0 : 1;
    return `<li><span>${n}</span><i><b style="width:${(gap / biggest * 100).toFixed(0)}%;background:${COL[w]}"></b></i><strong>${laps[w].name} by ${gap.toFixed(3)} s</strong></li>`;
  }).join('');
  pole.ready = true;
  show();
}

function show(): void {
  const t = pole.t;
  laps.forEach((l, i) => {
    const T = Math.min(t, l.time), p = posAt(l, T), car = $<SVGCircleElement>('#car' + i);
    car.setAttribute('cx', String(p[0])); car.setAttribute('cy', String(p[1]));
    let tail = '';
    for (let k = 0; k <= 12; k++) tail += posAt(l, Math.max(0, T - 1.8 + k * .15)).map(v => v.toFixed(1)).join(',') + ' ';
    $('#tail' + i).setAttribute('points', tail);
    const k = clamp(Math.round(T * 2), 0, l.th.length - 1), done = t >= l.time, th = l.th[k];
    $('#v' + i).textContent = String(Math.round(spAt(l, T)));
    $('#g' + i).textContent = done ? `Lap 1:${(l.time - 60).toFixed(3)}` : `Gear ${l.ge[k]}, ${pedal(th)}`;
    const bar = $('#thr' + i);
    bar.style.width = th === 'b' ? '100%' : Math.min(10, +th + (th === '9' ? 1 : 0)) * 10 + '%';
    bar.style.background = th === 'b' ? 'var(--red)' : COL[i];
  });
  const x = String(pole.X(Math.min(t, LAP_END)));
  $('#playhead').setAttribute('x1', x); $('#playhead').setAttribute('x2', x);
  const c = Math.min(t, 84.073);
  $('#pole-clock').textContent = `${Math.floor(c / 60)}:${(c % 60).toFixed(1).padStart(4, '0')}`;
  const seek = $<HTMLInputElement>('#pole-seek');
  if (document.activeElement !== seek) seek.value = String(t);
}

const playLabel = () => { $('#pole-play').textContent = pole.on ? 'Pause' : 'Play'; };

/** Advance the replay; only runs while its corner is on screen. */
export function tickPole(dt: number, here: boolean): void {
  if (!here || !pole.on || !pole.ready) return;
  pole.t += dt * pole.rate;
  if (pole.t > LAP_END + 3 * pole.rate) pole.t = 0;
  show();
}

export function initPole(): void {
  $('#pole-play').onclick = () => { if (!pole.on && pole.t >= 84) pole.t = 0; pole.on = !pole.on; if (app.calm && pole.on) motionOn(); playLabel(); };
  $('#pole-rate').onclick = e => {
    pole.rate = pole.rate === 4 ? 1 : 4;
    (e.currentTarget as HTMLElement).textContent = pole.rate === 4 ? 'Real time' : '4× speed';
  };
  $<HTMLInputElement>('#pole-seek').addEventListener('input', e => { pole.on = false; playLabel(); pole.t = +(e.target as HTMLInputElement).value; show(); });
  draw();
  playLabel();
}
