/* The lap itself: maps scrolling to a position on the circuit, drives the camera and the car,
   keeps the HUD up to date, runs the autopilot, and hands time to the demos on screen. */
import { $, $$, clamp } from './lib/dom';
import { app, motionOn } from './app';
import type { World } from './world/types';
import { tickPole } from './sections/pole';
import { tickReel } from './sections/reel';
import { samples, redraw, isStale, markStale } from './sections/stats';
import { showLapSummary } from './sections/contact';

interface Place { i: number; a: number; b: number; q: number; t: number }

const NAMES = ['Start line', 'A real pole lap', 'F1 Probability', 'F1 Analyzer', 'Mutation Optimizer', 'Recourse research', 'Legal Assistant', 'Placement Tracker', 'Experience and skills', 'Highlight reel', 'Finish'];
const TOP_SPEED = 342;

export function startEngine(world: World | null): void {
  const root = document.documentElement;
  const stops = $$('.stop'), END = stops.length - 1;
  const STAT = stops.findIndex(s => s.id === 'lap-statistics'), REEL = stops.findIndex(s => s.id === 'highlights'), POLE = stops.findIndex(s => s.id === 'real-lap');
  const stopT = world ? world.ST.map(s => s.t) : [];
  const canvas = $<HTMLCanvasElement>('#world');
  const hero = $('.hero'), shade = $('.shade'), me = $('#me'), name = $('#name'), copy = $('.hero .copy');
  const hud = $('#hud'), where = $('#where'), speedEl = $('#speed'), progress = $('#progress'), stopNo = $('#stop-no');

  let marks: [number, number][] = [], vh = 1, vw = 1, eased = scrollY, lastT = 0, speed = 0, began = 0, lapDone = 0, quality = 1;
  const bins = new Uint8Array(256).fill(70);
  let lastSample = 0, dirtyBins = false;

  /* ---------- layout ---------- */
  function fitName(): void {
    name.style.fontSize = '100px';
    const w = Math.max(...[...name.children].map(c => c.getBoundingClientRect().width));
    const room = vw <= 640 ? vw - 32 : Math.min(vw * .575, vh * 1.02);
    name.style.fontSize = Math.min(100 * room / w, vh * (vw <= 640 ? .16 : .27)).toFixed(1) + 'px';
  }
  const maxScroll = () => root.scrollHeight - vh;
  function measure(): void {
    vh = innerHeight; vw = innerWidth; fitName();
    const max = maxScroll();
    marks = stops.map((el, i) => {
      const r = el.getBoundingClientRect(), top = r.top + scrollY, bot = r.bottom + scrollY;
      return i === 0 ? [0, vh * .12] : i === END ? [Math.min(top - vh * .25, max - 2), max] : [top - vh * (vw < 1000 ? .2 : .55), bot - vh * .45];
    });
    world?.resize(vw, vh, Math.min(devicePixelRatio || 1, 1.75) * quality);
  }
  /** Where on the lap a scroll position falls: holding at a stop, or travelling between two. */
  function locate(y: number): Place {
    const d = .007;
    for (let i = 0; i < marks.length; i++) {
      const [a, b] = marks[i], lo = i ? stopT[i] - (i === END ? .012 : d) : 0, hi = i === END ? 1 : stopT[i] + d;
      if (y <= b || i === END) {
        if (y >= a) return { i, a: i, b: i, q: 0, t: lo + (hi - lo) * clamp((y - a) / Math.max(1, b - a), 0, 1) };
        const pb = marks[i - 1][1], q = clamp((y - pb) / (a - pb), 0, 1), from = i - 1 ? stopT[i - 1] + d : d, e = q * q * (3 - 2 * q) * .55 + q * .45;
        return { i: q < .5 ? i - 1 : i, a: i - 1, b: i, q, t: from + (lo - from) * e };
      }
    }
    return { i: END, a: END, b: END, q: 0, t: 1 };
  }
  const topOf = (i: number) => {
    const el = stops[i];
    return i === 0 ? 0 : i === END ? maxScroll() : el.getBoundingClientRect().top + scrollY - (vw < 1000 ? 0 : Math.max(76, (vh - el.offsetHeight) / 2));
  };

  /* ---------- circuit map in the HUD ---------- */
  let dot: SVGCircleElement | null = null, shown = -1;
  if (world) {
    const P = world.Track.line, map = $('#map');
    let d = '';
    for (let i = 0; i < P.length; i += 7) d += (i ? 'L' : 'M') + P[i].map(v => v.toFixed(1)).join(' ');
    map.innerHTML = `<path d="${d}Z" fill="none" stroke="rgb(255 255 255/.9)" stroke-width="6" stroke-linejoin="round"/>`
      + stops.slice(0, END).map((s, i) => { const p = world.lineAt(stopT[i]); return `<a href="#${s.id}" aria-label="${NAMES[i]}" data-i="${i}"><circle class="hit" cx="${p[0]}" cy="${p[2]}" r="24"/><circle class="pt" cx="${p[0]}" cy="${p[2]}" r="8"/></a>`; }).join('')
      + '<circle id="dot" r="9" fill="var(--red)" stroke="#fff" stroke-width="3" pointer-events="none"/>';
    dot = $<SVGCircleElement>('#dot');
    map.addEventListener('pointerover', e => { const a = (e.target as Element).closest<SVGAElement>('a'); if (a) where.textContent = NAMES[Number(a.dataset.i)]; });
    map.addEventListener('pointerleave', () => { shown = -1; });
  }

  /* ---------- jumping between stops ---------- */
  function go(i: number): void {
    if (!stops[i]) return;
    pilot(false);
    scrollTo({ top: topOf(i), behavior: app.calm ? 'auto' : 'smooth' });
  }
  document.addEventListener('click', e => {
    const a = (e.target as Element).closest<HTMLAnchorElement | SVGAElement>('a[href^="#"]');
    if (!a) return;
    const i = stops.findIndex(s => '#' + s.id === a.getAttribute('href'));
    if (i < 0) return;
    e.preventDefault();
    go(i);
  });
  addEventListener('keydown', e => {
    const t = e.target as HTMLElement;
    if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(t.tagName) || $<HTMLDialogElement>('#brief').open) return;
    if (/^[0-9]$/.test(e.key)) go(Number(e.key));
  });

  /* ---------- autopilot: drives the page, pausing at each corner ---------- */
  let auto = false, autoWait = 0, autoY = 0;
  function pilot(on: boolean): void {
    if (auto === on) return;
    auto = on; autoY = scrollY; autoWait = 0;
    if (on && locate(scrollY).i === END) { scrollTo(0, 0); autoY = 0; eased = 0; }
    $$('[data-pilot]').forEach(b => { b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Stop autopilot' : 'Autopilot'; });
  }
  $$('[data-pilot]').forEach(b => { b.onclick = () => { if (app.calm) motionOn(); pilot(!auto); }; });
  for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, e => {
    const t = e.target as Element | null;
    if (auto && !t?.closest?.('[data-pilot]')) pilot(false);
  }, { passive: true });
  canvas.addEventListener('pointerdown', () => pilot(false));
  function drive(dt: number): void {
    if (!auto) return;
    if (autoWait > 0) { autoWait -= dt; return; }
    const y0 = autoY, held = locate(autoY).q === 0;
    autoY += (held ? vh * .42 : vh * .62) * dt;
    const max = maxScroll();
    if (autoY >= max) { autoY = max; scrollTo(0, max); pilot(false); return; }
    for (let i = 1; i < END; i++) { const y = topOf(i); if (y0 < y && autoY >= y) { autoY = y; autoWait = 4.5; } }
    scrollTo(0, autoY);
  }
  root.classList.toggle('calm', app.calm);
  $('#motion').onclick = motionOn;

  /* ---------- looking around: drag to turn the camera, the mouse leans it ---------- */
  let lastReal = performance.now(), drag: number | null = null, yawTo = 0, mx = 0, my = 0;
  if (world) {
    addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') { mx = e.clientX / vw * 2 - 1; my = e.clientY / vh * 2 - 1; }
      if (drag !== null) yawTo = clamp((e.clientX - drag) / vw * 2.6, -1.1, 1.1);
    });
    canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { drag = e.clientX; canvas.style.cursor = 'grabbing'; } });
    addEventListener('pointerup', () => { drag = null; yawTo = 0; canvas.style.cursor = 'grab'; });
    canvas.style.cursor = 'grab';
  }

  /* ---------- panels arrive as their corner comes round ---------- */
  const seen = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); }
  }, { rootMargin: '0px 0px -12% 0px', threshold: .08 });
  $$('.stop:not(.hero) .panel').forEach(p => seen.observe(p));

  /* ---------- frame loop ---------- */
  let slow = 0, prev = 0, clock = 0, heroKey = -1, still = 0, extra = 0, extraV = 0, hudStop = -1;
  if (app.introAt === null && app.calm) app.introAt = -9;

  function frame(now: number): void {
    requestAnimationFrame(frame);
    const raw = now - prev; prev = now;
    const dt = Math.min(.05, raw / 1000 || .016);
    drive(dt); step(dt);
    /* drop the resolution on slow machines */
    if (raw > 5 && raw < 250) { slow = slow * .94 + raw * .06; if (slow > 23 && quality > .45 && clock > 3) { quality *= .8; slow = 16; measure(); } }
  }

  function step(dt: number): void {
    if (!world) return;
    const w = world, s = w.state;
    const bend = (t: number) => w.Track.pow[Math.floor((((t + w.START) % 1) + 1) % 1 * w.N) % w.N];
    const y = scrollY, before = eased;
    eased = app.calm ? y : eased + (y - eased) * (1 - Math.exp(-dt * 6));
    if (Math.abs(y - eased) < .3) eased = y;
    const L = locate(eased), wide = vw >= 1000;
    const v = Math.abs(L.t - lastT) / dt, kmh = TOP_SPEED * (1 - Math.exp(-v * 11));
    speed += (kmh - speed) * Math.min(1, dt * 9);
    if (speed < .5) speed = 0;
    if (!began && L.t > .004) began = performance.now();
    if (began && !lapDone && L.i === END) { lapDone = performance.now(); showLapSummary((lapDone - began) / 1000); }

    /* paint the racing line by speed, and sample speed for the statistics corner */
    if (L.t !== lastT) {
      const k0 = clamp(Math.floor(Math.min(lastT, L.t) * 256), 0, 255), k1 = clamp(Math.floor(Math.max(lastT, L.t) * 256), 0, 255);
      if (k1 - k0 < 60) for (let k = k0; k <= k1; k++) bins[k] = speed / TOP_SPEED * 255;
      dirtyBins = true;
    }
    clock += dt;
    if (clock - lastSample > .1 && speed > 3 && samples.length < 4000 && !lapDone) {
      lastSample = clock; samples.push(speed);
      if (L.i <= STAT && L.q === 0) redraw(); else markStale();
    }
    if (isStale() && L.i === STAT) redraw();

    const real = performance.now(), gone = Math.min(.5, (real - lastReal) / 1000); lastReal = real;
    tickPole(gone, L.i === POLE && L.q < .6);
    tickReel(gone, L.i === REEL && L.q < .5);
    if (dirtyBins) { w.speeds(bins); dirtyBins = false; }

    /* nobody scrolling: the car carries on lapping by itself, and rejoins the visitor when they move */
    still = eased === before && !auto ? still + dt : 0;
    if (!app.calm && still > 1.4) { extraV = Math.min(1 / 27, extraV + dt / 27 * .55); extra += extraV * dt * (1.18 - .5 * bend(L.t + extra)); }
    else { const goal = Math.ceil(extra - .0015); extraV = 0; extra += (goal - extra) * (1 - Math.exp(-dt * 4)); if (goal - extra < .0004) extra = 0; }
    const own = extraV > 0 ? extraV * 27 * (318 - 170 * bend(L.t + extra)) : speed;

    /* start lights on arrival, and again now and then while parked on the grid */
    if (app.introAt === null) app.introAt = clock;
    const it = clock - app.introAt;
    s.lights = app.calm ? 0 : it < 3 ? clamp((it - .3) / .42, 0, 5.4) : L.a === 0 && still > 0 && clock % 14 > 11 ? (clock % 14 - 11) * 2 : 0;
    s.intro = app.calm || eased > 40 ? 1 : clamp((it - .2) / 3, 0, 1);
    if (eased > 40 && it < 3.4) app.introAt = -9;

    lastT = L.t;
    Object.assign(s, { t: L.t, car: L.t + extra, a: L.a, b: L.b, q: L.q, speed, time: app.calm ? 3 : s.time + dt });
    const heroHold = L.a === 0 && L.q < .5;
    const target: [number, number] = heroHold ? (vw > 640 ? [-.08, .02] : [0, .1]) : wide ? [Math.min(.48, 300 / vw + .22), 0] : [0, .42];
    s.shiftE = s.shiftE ? s.shiftE.map((o, i) => o + (target[i] - o) * (app.calm ? 1 : Math.min(1, dt * 4))) as [number, number] : target;
    s.shift = s.shiftE;

    const ct = L.t + extra, a = w.lineAt(ct), b = w.lineAt(ct + .006), c = w.lineAt(ct + .012);
    const steer = Math.atan2((b[0] - a[0]) * (c[2] - b[2]) - (b[2] - a[2]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[2] - a[2]) * (c[2] - b[2]));
    s.steer += (steer * 1.6 - s.steer) * Math.min(1, dt * 8);
    s.yaw += (yawTo - s.yaw) * Math.min(1, dt * (drag === null ? 3 : 10));
    s.mouse[0] += (mx - s.mouse[0]) * Math.min(1, dt * 3);
    s.mouse[1] += (my - s.mouse[1]) * Math.min(1, dt * 3);
    if (!app.calm || before !== eased || app.needs-- > 0 || w.dirty) { w.dirty = false; w.render(app.calm ? 1 : dt); }

    /* hero layers slide apart as you leave */
    const h = clamp(eased / (vh * .62), 0, 1), key = h + s.mouse[0] * .001 + s.mouse[1] * .0001;
    if (key !== heroKey) {
      heroKey = key;
      const o = clamp(1.1 - h * 1.25, 0, 1);
      hero.style.visibility = o ? '' : 'hidden';
      shade.style.opacity = String(o);
      me.style.transform = `translate3d(${(-s.mouse[0] * 10).toFixed(1)}px,${(h * vh * .34 - s.mouse[1] * 5).toFixed(1)}px,0) scale(${(1 + h * .1).toFixed(3)})`;
      me.style.opacity = String(o);
      name.style.transform = `translate3d(${(s.mouse[0] * 8 - h * vw * .12).toFixed(1)}px,0,0)`;
      name.style.opacity = copy.style.opacity = String(o);
    }

    /* HUD */
    hud.classList.toggle('off', L.i === END || L.i === REEL || (L.a === 0 && L.q < .3) || (!wide && (L.q < .12 || L.q > .88)));
    progress.style.transform = `scaleX(${clamp(L.t, 0, 1).toFixed(4)})`;
    const p = w.lineAt(ct);
    dot?.setAttribute('cx', String(p[0])); dot?.setAttribute('cy', String(p[2]));
    speedEl.firstElementChild!.textContent = String(Math.round(own));
    speedEl.style.fontStretch = (60 + own / TOP_SPEED * 70).toFixed(0) + '%';
    if (L.i !== hudStop) { hudStop = L.i; stopNo.textContent = `${String(L.i).padStart(2, '0')} / ${String(END).padStart(2, '0')}`; }
    if (L.i !== shown && !document.querySelector('#map a:hover')) {
      shown = L.i;
      where.textContent = NAMES[L.i];
      $$('#map a').forEach((m, i) => { if (i === L.i % END) m.setAttribute('aria-current', 'true'); else m.removeAttribute('aria-current'); });
    }
  }

  redraw();
  if (!world) { vh = innerHeight; vw = innerWidth; fitName(); addEventListener('resize', () => { vh = innerHeight; vw = innerWidth; fitName(); }); return; }
  measure();
  new ResizeObserver(() => measure()).observe(document.body);
  addEventListener('resize', () => { measure(); app.needs = 2; });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); root.classList.add('nogl'); });
  document.fonts?.ready.then(measure);
  if (location.hash) { const i = stops.findIndex(s => '#' + s.id === location.hash); if (i > 0) window.setTimeout(() => go(i), 60); }
  requestAnimationFrame(frame);
}
