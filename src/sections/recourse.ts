/* Corner 4 demo: one plan, twenty plausible worlds, and a certificate of how often it holds. */
import { $, $$ } from '../lib/dom';
import { app, redrawScene } from '../app';

/** Debt cut, in percent, that each of twenty plausible worlds needs. Illustrative numbers. */
const NEED = [9, 17, 12, 24, 11, 20, 8, 14, 27, 10, 18, 12, 22, 13, 16, 25, 11, 19, 15, 23];
const USUAL = 12;

/** One-sided 95% Clopper–Pearson lower bound for k successes in n trials. */
export function lowerBound(k: number, n: number): number {
  if (!k) return 0;
  const C = (n: number, r: number) => { let c = 1; for (let i = 0; i < r; i++) c = c * (n - i) / (i + 1); return c; };
  const tail = (p: number) => { let s = 0; for (let i = k; i <= n; i++) s += C(n, i) * p ** i * (1 - p) ** (n - i); return s; };
  let a = 0, b = 1;
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (tail(m) > .05) b = m; else a = m; }
  return a;
}

function plan(x: number): void {
  const cut = $<HTMLInputElement>('#cut');
  cut.value = String(x);
  $('#cut-out').textContent = String(x);
  const ok = NEED.map(n => x >= n), k = ok.filter(Boolean).length;
  $$('#worlds i').forEach((e, i) => e.classList.toggle('ok', ok[i]));
  app.demo.gates = ok.map(Number);
  redrawScene();
  $$<HTMLButtonElement>('[data-cut]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.cut) === x)));
  $('#verdict').textContent = (x < USUAL ? 'The model still says no. ' : 'The model says yes. ')
    + `The plan actually works in ${k} of 20 worlds.`
    + (x >= USUAL ? ` Certificate: at least ${Math.floor(lowerBound(k, 20) * 100)}%.` : '');
}

export function initRecourse(): void {
  $('#worlds').innerHTML = NEED.map(() => '<i></i>').join('');
  $<HTMLInputElement>('#cut').addEventListener('input', e => plan(Number((e.target as HTMLInputElement).value)));
  $$<HTMLButtonElement>('[data-cut]').forEach(b => { b.onclick = () => plan(Number(b.dataset.cut)); });
  plan(USUAL);
}
