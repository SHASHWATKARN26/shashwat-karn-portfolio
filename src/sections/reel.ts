/* The highlight reel: a snap-scrolling slideshow that advances itself while its corner is on screen. */
import { $, $$ } from '../lib/dom';
import { app } from '../app';

const HOLD = 6.5;
const deck = { i: 0, on: !app.calm, t: 0, hold: false };
let track: HTMLElement, slides: HTMLElement[];

function slideTo(i: number, user = false): void {
  i = (i + slides.length) % slides.length;
  deck.t = 0;
  if (user) { deck.on = false; playLabel(); }
  track.scrollTo({ left: slides[i].offsetLeft - track.offsetLeft, behavior: app.calm ? 'auto' : 'smooth' });
}
function ticks(): void {
  $$<HTMLButtonElement>('#ticks button').forEach((b, i) => {
    b.setAttribute('aria-current', String(i === deck.i));
    (b.firstChild as HTMLElement).style.transform = `scaleX(${i < deck.i ? 1 : i > deck.i ? 0 : deck.on ? Math.min(1, deck.t / HOLD) : 1})`;
  });
  $('#count').textContent = `${String(deck.i + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
}
function playLabel(): void { $('#slide-play').textContent = deck.on ? 'Pause' : 'Play'; ticks(); }

/** Advance the slideshow; only runs while its corner is on screen. */
export function tickReel(dt: number, here: boolean): void {
  if (!here || !deck.on || deck.hold) return;
  deck.t += dt;
  if (deck.t > HOLD) slideTo(deck.i + 1);
  ticks();
}

export function initReel(): void {
  track = $('#slides');
  slides = $$('.slide');
  $('#ticks').innerHTML = slides.map((s, i) => `<button type="button" aria-label="Slide ${i + 1}: ${s.querySelector('h3')?.textContent ?? ''}" data-s="${i}"><i></i></button>`).join('');
  track.addEventListener('scroll', () => {
    const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    if (i !== deck.i) { deck.i = i; deck.t = 0; ticks(); }
  }, { passive: true });
  track.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    slideTo(deck.i + (e.key === 'ArrowRight' ? 1 : -1), true);
  });
  $('#prev').onclick = () => slideTo(deck.i - 1, true);
  $('#next').onclick = () => slideTo(deck.i + 1, true);
  $('#ticks').onclick = e => { const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (b) slideTo(Number(b.dataset.s), true); };
  $('#slide-play').onclick = () => { deck.on = !deck.on; deck.t = 0; playLabel(); };
  const panel = $('#highlights .panel');
  panel.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') deck.hold = true; });
  panel.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') deck.hold = false; });
  for (const ev of ['touchstart', 'pointerdown']) track.addEventListener(ev, () => { deck.on = false; playLabel(); }, { passive: true });
  playLabel();

  /* the twenty-worlds tile art on the last slide */
  $('#w20').innerHTML = [1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1]
    .map((v, i) => `<rect x="${24 + (i % 5) * 72}" y="${30 + Math.floor(i / 5) * 60}" width="56" height="44" rx="6" fill="${v ? '#6d93f0' : 'rgb(255 255 255/.1)'}"/>`).join('');
}
