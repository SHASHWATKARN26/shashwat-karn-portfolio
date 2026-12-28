/* Mouse movement: a soft light follows the cursor, the circuit zooms and drifts a little against it,
   and the panel under the cursor tilts toward it with its edge catching the light.
   Only with a mouse or trackpad, and never with reduced motion. */
import { $, clamp } from './lib/dom';
import { app } from './app';

const TILT = 3.2; // degrees at the panel's edge

export function initMouse(): void {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const root = document.documentElement, glow = $('#glow'), canvas = $<HTMLCanvasElement>('#world');
  let tx = .5, ty = .5, x = .5, y = .5, raf = 0, down = false;
  let panel: HTMLElement | null = null;

  const settle = (p: HTMLElement) => { p.style.setProperty('--rx', '0deg'); p.style.setProperty('--ry', '0deg'); };

  function loop(): void {
    raf = 0;
    x += (tx - x) * .1; y += (ty - y) * .1;
    glow.style.setProperty('--gx', (x * 100).toFixed(2) + '%');
    glow.style.setProperty('--gy', (y * 100).toFixed(2) + '%');
    /* zoom in a touch as the cursor moves away from the centre, and drift against it */
    const dx = x - .5, dy = y - .5, zoom = 1.012 + Math.hypot(dx, dy) * .05;
    canvas.style.transform = `translate3d(${(-dx * 18).toFixed(2)}px,${(-dy * 12).toFixed(2)}px,0) scale(${zoom.toFixed(4)})`;
    if (Math.abs(tx - x) + Math.abs(ty - y) > .0005) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (app.calm) { root.classList.remove('lit'); canvas.style.transform = ''; return; }
    root.classList.add('lit');
    tx = e.clientX / innerWidth; ty = e.clientY / innerHeight;
    kick();

    const p = (e.target as Element | null)?.closest?.<HTMLElement>('.stop:not(.hero) .panel') ?? null;
    if (p !== panel) { if (panel) settle(panel); panel = p; }
    if (!panel) return;
    const r = panel.getBoundingClientRect(), px = clamp((e.clientX - r.left) / r.width, 0, 1), py = clamp((e.clientY - r.top) / r.height, 0, 1);
    panel.style.setProperty('--px', (px * 100).toFixed(1) + '%');
    panel.style.setProperty('--py', (py * 100).toFixed(1) + '%');
    if (down) return; // no tilting while dragging a slider or selecting text
    const k = TILT * Math.min(1, 640 / r.width);
    panel.style.setProperty('--ry', ((px - .5) * 2 * k).toFixed(2) + 'deg');
    panel.style.setProperty('--rx', (-(py - .5) * 2 * k).toFixed(2) + 'deg');
  }, { passive: true });

  addEventListener('pointerdown', () => { down = true; if (panel) settle(panel); }, { passive: true });
  addEventListener('pointerup', () => { down = false; }, { passive: true });
  document.addEventListener('mouseout', e => {
    if (e.relatedTarget) return; // still inside the page
    root.classList.remove('lit');
    if (panel) { settle(panel); panel = null; }
    tx = .5; ty = .5; kick();
  });
}
