/* Ties scrolling, the 3D circuit and the working demos together. */
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
let calm = matchMedia('(prefers-reduced-motion:reduce)').matches && store.get('motion') !== 'on';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const canvas = $('#world');
let world = null; try { world = window.World(canvas); } catch (e) { console.error(e); }
if (!world) document.documentElement.classList.add('nogl');
const D = world ? world.demo : { bars: [], gates: [], plates: 0 };

/* ---------- lap state ---------- */
const stops = $$('.stop'), names = ['Start line','A real pole lap','F1 Probability','F1 Analyzer','Mutation Optimizer','Recourse research','Legal Assistant','Placement Tracker','Experience and skills','Highlight reel','Finish and contact'], END = stops.length - 1;
const STAT = stops.findIndex(s => s.id === 'lap-statistics'), REEL = stops.findIndex(s => s.id === 'highlights'), POLE = stops.findIndex(s => s.id === 'real-lap');
const stopT = world ? world.ST.map(s => s.t) : [];
let marks = [], vh = 1, vw = 1, eased = scrollY, lastT = 0, speed = 0, began = 0, lapDone = 0;
const samples = [], bins = new Uint8Array(256).fill(70); let lastSample = 0, dirtyBins = false;

function fitName() { const h = $('#name'), hero = $('.hero'); if (!h) return; h.style.fontSize = '100px'; const w = Math.max(...[...h.children].map(c => c.getBoundingClientRect().width)); const room = vw <= 640 ? vw - 32 : Math.min(vw*.575, vh*1.02); h.style.fontSize = Math.min(100*room/w, vh*(vw <= 640 ? .16 : .27)).toFixed(1) + 'px'; }
function measure() {
  vh = innerHeight; vw = innerWidth; fitName(); const max = document.documentElement.scrollHeight - vh;
  marks = stops.map((el, i) => { const r = el.getBoundingClientRect(), top = r.top + scrollY, bot = r.bottom + scrollY;
    return i === 0 ? [0, vh*.12] : i === END ? [Math.min(top - vh*.25, max - 2), max] : [top - vh*(vw < 1000 ? .2 : .55), bot - vh*.45]; });
  if (world) world.resize(vw, vh, Math.min(devicePixelRatio || 1, 1.75) * quality);
}
function locate(y) {
  const n = marks.length, d = .007;
  for (let i = 0; i < n; i++) { const [a, b] = marks[i]; const lo = i ? stopT[i] - (i === END ? .012 : d) : 0, hi = i === END ? 1 : stopT[i] + d;
    if (y <= b || i === END) { if (y >= a) return { i, a:i, b:i, q:0, t: lo + (hi-lo)*clamp((y-a)/Math.max(1,b-a),0,1) };
      const pb = marks[i-1][1], q = clamp((y-pb)/(a-pb),0,1), from = i-1 ? stopT[i-1] + d : d; const e = q*q*(3-2*q)*.55 + q*.45; return { i: q < .5 ? i-1 : i, a:i-1, b:i, q, t: from + (lo-from)*e }; } }
}

/* ---------- map ---------- */
let dot, shown = -1;
if (world) {
  const P = world.Track.line, map = $('#map'); let d = ''; for (let i = 0; i < P.length; i += 7) d += (i ? 'L' : 'M') + P[i].map(v => v.toFixed(1)).join(' ');
  map.innerHTML = `<path d="${d}Z" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>` + stops.slice(0,END).map((s, i) => { const p = world.lineAt(stopT[i]); return `<a href="#${s.id}" aria-label="${names[i]}" data-i="${i}"><circle class="hit" cx="${p[0]}" cy="${p[2]}" r="24"/><circle class="pt" cx="${p[0]}" cy="${p[2]}" r="8"/></a>`; }).join('') + '<circle id="dot" r="9" fill="#ff4436" stroke="#fff" stroke-width="3" pointer-events="none"/>';
  dot = $('#dot');
  map.addEventListener('pointerover', e => { const a = e.target.closest('a'); if (a) $('#where').textContent = names[a.dataset.i]; });
  map.addEventListener('pointerleave', () => { shown = -1; });
}
const topOf = i => { const el = stops[i]; return i === 0 ? 0 : i === END ? document.documentElement.scrollHeight - vh : el.getBoundingClientRect().top + scrollY - (vw < 1000 ? 0 : Math.max(76, (vh - el.offsetHeight)/2)); };
function go(i) { if (!stops[i]) return; pilot(false); scrollTo({ top: topOf(i), behavior: calm ? 'auto' : 'smooth' }); }
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const i = stops.findIndex(s => '#' + s.id === a.getAttribute('href')); if (i < 0) return; e.preventDefault(); go(i); });
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName) || $('#brief').open) return; if (/^[0-9]$/.test(e.key)) go(+e.key); });

/* ---------- autopilot: drives the page, pausing at each corner ---------- */
let auto = false, autoWait = 0, autoY = 0;
function pilot(on) { if (auto === on) return; auto = on; autoY = scrollY; autoWait = 0; if (on && locate(scrollY).i === END) { scrollTo(0, 0); autoY = 0; eased = 0; } $$('[data-pilot]').forEach(b => { b.setAttribute('aria-pressed', on); b.textContent = on ? 'Stop autopilot' : 'Autopilot'; }); }
$$('[data-pilot]').forEach(b => b.onclick = () => { if (calm) motionOn(); pilot(!auto); });
for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, e => { if (auto && !(e.target.closest && e.target.closest('[data-pilot]'))) pilot(false); }, { passive: true });
canvas.addEventListener('pointerdown', () => pilot(false));
function drive(dt) {
  if (!auto) return; if (autoWait > 0) { autoWait -= dt; return; }
  const y0 = autoY, L = locate(autoY), held = L.q === 0; const rate = held ? vh*.42 : vh*.62; autoY += rate*dt; const max = document.documentElement.scrollHeight - vh; if (autoY >= max) { autoY = max; scrollTo(0, max); pilot(false); return; }
  for (let i = 1; i < END; i++) { const y = topOf(i); if (y0 < y && autoY >= y) { autoY = y; autoWait = 4.5; } } scrollTo(0, autoY);
}
function motionOn() { calm = false; store.set('motion', 'on'); document.documentElement.classList.remove('calm'); introAt = -9; }
document.documentElement.classList.toggle('calm', calm); $('#motion').onclick = motionOn;

/* ---------- looking around ---------- */
let lastReal = performance.now(), drag = null, yawTo = 0, mx = 0, my = 0;
if (world) {
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX/vw*2-1; my = e.clientY/vh*2-1; } if (drag !== null) yawTo = clamp((e.clientX-drag)/vw*2.6, -1.1, 1.1); });
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { drag = e.clientX; canvas.style.cursor = 'grabbing'; } });
  addEventListener('pointerup', () => { drag = null; yawTo = 0; canvas.style.cursor = 'grab'; }); canvas.style.cursor = 'grab';
}

/* ---------- frame loop ---------- */
let quality = 1, slow = 0, prev = 0, clock = 0, introAt = calm ? -9 : null, needs = 2, stale = true, heroOn = -1, still = 0, extra = 0, extraV = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = now - prev; prev = now; const dt = Math.min(.05, raw/1000 || .016); drive(dt); step(dt);
  if (raw > 5 && raw < 250) { slow = slow*.94 + raw*.06; if (slow > 23 && quality > .45 && clock > 3) { quality *= .8; slow = 16; measure(); } }
}
const bend = t => world.Track.pow[Math.floor((((t + world.START) % 1) + 1) % 1*world.N) % world.N];
function step(dt) {
  const y = scrollY, before = eased; eased = calm ? y : eased + (y - eased)*(1 - Math.exp(-dt*6)); if (Math.abs(y - eased) < .3) eased = y;
  const L = locate(eased), s = world.state, wide = vw >= 1000;
  const v = Math.abs(L.t - lastT)/dt, kmh = 342*(1 - Math.exp(-v*11)); speed += (kmh - speed)*Math.min(1, dt*9); if (speed < .5) speed = 0;
  if (!began && L.t > .004) began = performance.now();
  if (began && !lapDone && L.i === END) { lapDone = performance.now(); finish(); }
  if (L.t !== lastT) { const k0 = clamp(Math.floor(Math.min(lastT, L.t)*256),0,255), k1 = clamp(Math.floor(Math.max(lastT, L.t)*256),0,255); if (k1-k0 < 60) for (let k = k0; k <= k1; k++) bins[k] = speed/342*255; dirtyBins = true; }
  clock += dt; if (clock - lastSample > .1 && speed > 3 && samples.length < 4000 && !lapDone) { lastSample = clock; samples.push(speed); if (L.i <= STAT && L.q === 0) redraw(); else stale = true; }
  if (stale && L.i === STAT) redraw();
  const real = performance.now(), gone = Math.min(.5, (real - lastReal)/1000); lastReal = real; replay(gone, L.i === POLE && L.q < .6); reel(gone, L.i === REEL && L.q < .5);
  if (dirtyBins) { world.speeds(bins); dirtyBins = false; }
  /* nobody scrolling: the car carries on lapping by itself, and rejoins the visitor when they move */
  still = eased === before && !auto ? still + dt : 0;
  if (!calm && still > 1.4) { extraV = Math.min(1/27, extraV + dt/27*.55); extra += extraV*dt*(1.18 - .5*bend(L.t + extra)); } else { const goal = Math.ceil(extra - .0015); extraV = 0; extra += (goal - extra)*(1 - Math.exp(-dt*4)); if (goal - extra < .0004) extra = 0; }
  const own = extraV > 0 ? extraV*27*(318 - 170*bend(L.t + extra)) : speed;
  if (introAt === null) introAt = clock; const it = clock - introAt;
  s.lights = calm ? 0 : it < 3 ? clamp((it - .3)/.42, 0, 5.4) : L.a === 0 && still > 0 && clock % 14 > 11 ? (clock % 14 - 11)*2 : 0; s.intro = calm || eased > 40 ? 1 : clamp((it - .2)/3, 0, 1); if (eased > 40 && it < 3.4) introAt = -9;
  lastT = L.t; Object.assign(s, { t:L.t, car:L.t + extra, a:L.a, b:L.b, q:L.q, speed: Math.max(speed, extraV > 0 ? 0 : 0), time: calm ? 3 : s.time + dt });
  const heroHold = L.a === 0 && (L.q === 0 || L.q < .5); s.shift = heroHold ? vw > 640 ? [-.08, .02] : [0, .1] : wide ? [Math.min(.48, 300/vw + .22), 0] : [0, .42];
  s.shiftE = s.shiftE ? s.shiftE.map((o, i) => o + (s.shift[i]-o)*(calm ? 1 : Math.min(1, dt*4))) : s.shift; s.shift = s.shiftE;
  const ct = L.t + extra, a = world.lineAt(ct), b = world.lineAt(ct + .006), c = world.lineAt(ct + .012), st = Math.atan2((b[0]-a[0])*(c[2]-b[2])-(b[2]-a[2])*(c[0]-b[0]), (b[0]-a[0])*(c[0]-b[0])+(b[2]-a[2])*(c[2]-b[2])); s.steer += (st*1.6 - s.steer)*Math.min(1, dt*8);
  s.yaw += (yawTo - s.yaw)*Math.min(1, dt*(drag === null ? 3 : 10)); s.mouse[0] += (mx - s.mouse[0])*Math.min(1, dt*3); s.mouse[1] += (my - s.mouse[1])*Math.min(1, dt*3);
  if (!calm || before !== eased || needs-- > 0 || world.dirty) { world.dirty = false; world.render(calm ? 1 : dt); }
  /* hero layers slide apart as you leave */
  const h = clamp(eased/(vh*.62), 0, 1); const key = h + s.mouse[0]*.001 + s.mouse[1]*.0001; if (key !== heroOn) { heroOn = key; const o = clamp(1.1 - h*1.25, 0, 1); $('.hero').style.visibility = o ? '' : 'hidden'; $('.shade').style.opacity = o; $('#me').style.transform = `translate3d(${(-s.mouse[0]*10).toFixed(1)}px,${(h*vh*.34 - s.mouse[1]*5).toFixed(1)}px,0) scale(${(1 + h*.1).toFixed(3)})`; $('#me').style.opacity = o; $('#name').style.transform = `translate3d(${(s.mouse[0]*8 - h*vw*.12).toFixed(1)}px,0,0)`; $('#name').style.opacity = $('.copy').style.opacity = o; }
  $('#hud').classList.toggle('off', L.i === END || L.i === REEL || L.a === 0 && L.q < .3 || !wide && (L.q < .12 || L.q > .88));
  const p = world.lineAt(ct); dot.setAttribute('cx', p[0]); dot.setAttribute('cy', p[2]);
  const sp = $('#speed'); sp.firstChild.textContent = Math.round(own); sp.style.fontStretch = (60 + own/342*70).toFixed(0) + '%';
  if (L.i !== shown && !$('#map a:hover')) { shown = L.i; $('#where').textContent = names[L.i]; $$('#map a').forEach((m, i) => i === L.i % END ? m.setAttribute('aria-current', 'true') : m.removeAttribute('aria-current')); }
}

/* ---------- a real pole lap, two cars from one start line ---------- */
const pole = { t: 0, on: !calm, rate: 4, ready: false }, SN = 'http://www.w3.org/2000/svg', COL = ['#7ea4ff', '#58d6b8'];
const laps = POLE_LAPS.map(l => { const n = l.xy.split(',').map(Number); return { ...l, p: Array.from({ length: n.length/2 }, (_, i) => [n[i*2+1], n[i*2]]), v: l.sp.split(',').map(Number) }; });
const cr = (a, b, c, d, u) => .5*(2*b + (c-a)*u + (2*a-5*b+4*c-d)*u*u + (3*b-a-3*c+d)*u*u*u);
const posAt = (l, t) => { const f = clamp(t*2, 0, l.p.length-1.001), i = Math.floor(f), u = f-i, g = k => l.p[clamp(k, 0, l.p.length-1)]; return [0, 1].map(c => cr(g(i-1)[c], g(i)[c], g(i+1)[c], g(i+2)[c], u)); };
const spAt = (l, t) => { const f = clamp(t*2, 0, l.v.length-1.001), i = Math.floor(f); return l.v[i] + (l.v[i+1]-l.v[i])*(f-i); };
function drawPole() {
  let d = ''; for (let t = 0; t <= 84; t += .125) d += (t ? 'L' : 'M') + posAt(laps[0], t).map(v => v.toFixed(1)).join(' ');
  $('#yas').innerHTML = `<path d="${d}" class="edge"/><path d="${d}" class="road"/><path class="sf" d="M209 44V96"/>` + laps.map((_, i) => `<polyline id="tail${i}" fill="none" stroke="${COL[i]}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>`).join('') + laps.map((_, i) => `<circle id="car${i}" r="${i ? 15 : 17}" fill="${COL[i]}" stroke="#0c101b" stroke-width="5"/>`).reverse().join('');
  const w = 560, h = 130, X = t => 34 + t/84.1*(w-38), Y = v => h-20 - (v-50)/290*(h-28), line = l => l.v.map((v, i) => (i ? 'L' : 'M') + X(Math.min(i/2, l.time)).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  const s1 = 17.196, s2 = s1 + 35.882;
  $('#pole-trace').innerHTML = [100, 200, 300].map(g => `<line x1="34" x2="${w}" y1="${Y(g)}" y2="${Y(g)}" stroke="var(--rule)"/><text x="28" y="${Y(g)+4}" text-anchor="end">${g}</text>`).join('') + [s1, s2].map(s => `<line x1="${X(s)}" x2="${X(s)}" y1="4" y2="${h-20}" stroke="var(--rule)" stroke-dasharray="3 4"/>`).join('') + [['Sector 1', s1/2], ['Sector 2', (s1+s2)/2], ['Sector 3', (s2+84)/2]].map(([n, t]) => `<text x="${X(t)}" y="${h-4}" text-anchor="middle">${n}</text>`).join('') + `<path d="${line(laps[1])}" fill="none" stroke="${COL[1]}" stroke-width="2"/><path d="${line(laps[0])}" fill="none" stroke="${COL[0]}" stroke-width="2"/><line id="playhead" y1="2" y2="${h-20}" stroke="#fff" stroke-width="2"/>`;
  pole.X = X; $('#sectors').innerHTML = [['Sector 1', 17.196, 17.171], ['Sector 2', 35.882, 35.913], ['Sector 3', 30.878, 30.989]].map(([n, a, b]) => { const g = Math.abs(a-b), w = a < b ? 0 : 1; return `<li><span>${n}</span><i><b style="width:${(g/.111*100).toFixed(0)}%;background:${COL[w]}"></b></i><strong>${laps[w].name} by ${g.toFixed(3)} s</strong></li>`; }).join('');
  pole.ready = true; showPole();
}
function showPole() {
  const t = pole.t; laps.forEach((l, i) => { const T = Math.min(t, l.time), p = posAt(l, T), c = $('#car' + i); c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); let s = ''; for (let k = 0; k <= 12; k++) s += posAt(l, Math.max(0, T - 1.8 + k*.15)).map(v => v.toFixed(1)).join(',') + ' '; $('#tail' + i).setAttribute('points', s);
    const k = clamp(Math.round(T*2), 0, 168), done = t >= l.time, th = l.th[k]; $('#v' + i).textContent = Math.round(spAt(l, T)); $('#g' + i).textContent = done ? `Lap ${(1 + '').padStart(1)}:${(l.time - 60).toFixed(3)}` : `Gear ${l.ge[k]}, ${th === 'b' ? 'braking' : th === '9' ? 'full throttle' : th === '0' ? 'coasting' : 'part throttle'}`; $('#thr' + i).style.width = th === 'b' ? '100%' : Math.min(10, +th + (th === '9' ? 1 : 0))*10 + '%'; $('#thr' + i).style.background = th === 'b' ? 'var(--red)' : COL[i]; });
  const x = pole.X(Math.min(t, 84.1)); $('#playhead').setAttribute('x1', x); $('#playhead').setAttribute('x2', x); const c = Math.min(t, 84.073); $('#pole-clock').textContent = `${Math.floor(c/60)}:${(c%60).toFixed(1).padStart(4, '0')}`; if (document.activeElement !== $('#pole-seek')) $('#pole-seek').value = t;
}
function replay(dt, here) { if (!here || !pole.on || !pole.ready) return; pole.t += dt*pole.rate; if (pole.t > 84.1 + 3*pole.rate) pole.t = 0; showPole(); }
const poleBtn = () => { $('#pole-play').textContent = pole.on ? 'Pause' : 'Play'; };
$('#pole-play').onclick = () => { if (!pole.on && pole.t >= 84) pole.t = 0; pole.on = !pole.on; if (calm && pole.on) motionOn(); poleBtn(); };
$('#pole-rate').onclick = e => { pole.rate = pole.rate === 4 ? 1 : 4; e.currentTarget.textContent = pole.rate === 4 ? 'Switch to real time' : 'Switch to 4× speed'; };
$('#pole-seek').addEventListener('input', e => { pole.on = false; poleBtn(); pole.t = +e.target.value; showPole(); });
drawPole(); poleBtn();

/* ---------- slideshow ---------- */
const track = $('#slides'), slides = $$('.slide'), deck = { i: 0, on: !calm, t: 0, hold: false }; const HOLD = 6.5;
$('#ticks').innerHTML = slides.map((s, i) => `<button type="button" aria-label="Slide ${i+1}: ${s.querySelector('h3').textContent}" data-s="${i}"><i></i></button>`).join('');
function slideTo(i, user) { i = (i + slides.length) % slides.length; deck.t = 0; if (user) { deck.on = false; slideBtn(); } track.scrollTo({ left: slides[i].offsetLeft - track.offsetLeft, behavior: calm ? 'auto' : 'smooth' }); }
function slideBtn() { $('#slide-play').textContent = deck.on ? 'Pause slideshow' : 'Play slideshow'; ticks(); }
function ticks() { $$('#ticks button').forEach((b, i) => { b.setAttribute('aria-current', i === deck.i); b.firstChild.style.transform = `scaleX(${i < deck.i ? 1 : i > deck.i ? 0 : deck.on ? Math.min(1, deck.t/HOLD) : 1})`; }); $('#count').textContent = `${deck.i+1} of ${slides.length}`; }
track.addEventListener('scroll', () => { const i = Math.round(track.scrollLeft/Math.max(1, track.clientWidth)); if (i !== deck.i) { deck.i = i; deck.t = 0; ticks(); } }, { passive: true });
track.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); slideTo(deck.i + (e.key === 'ArrowRight' ? 1 : -1), true); } });
$('#prev').onclick = () => slideTo(deck.i-1, true); $('#next').onclick = () => slideTo(deck.i+1, true); $('#ticks').onclick = e => { const b = e.target.closest('button'); if (b) slideTo(+b.dataset.s, true); };
$('#slide-play').onclick = () => { deck.on = !deck.on; deck.t = 0; slideBtn(); }; for (const [ev, v] of [['pointerenter', true], ['pointerleave', false]]) $('#highlights .panel').addEventListener(ev, e => { if (e.pointerType === 'mouse') deck.hold = v; });
for (const ev of ['touchstart', 'pointerdown']) track.addEventListener(ev, () => { deck.on = false; slideBtn(); }, { passive: true });
function reel(dt, here) { if (!here || !deck.on || deck.hold) return; deck.t += dt; if (deck.t > HOLD) slideTo(deck.i+1); ticks(); }
slideBtn();
$('#w20').innerHTML = [1,0,1,0,1,0,1,1,0,0,1,1,0,1,1,1,1,0,1,1].map((v, i) => `<rect x="${24+(i%5)*72}" y="${30+Math.floor(i/5)*60}" width="56" height="44" rx="4" fill="${v ? '#5d86ea' : 'rgb(255 255 255/.1)'}"/>`).join('');

/* ---------- 1: statistics on the visitor's own lap ---------- */
let mode = 'raw';
const mean = a => a.reduce((s, v) => s + v, 0)/a.length;
const mom = a => { const m = mean(a), n = a.length, c = k => a.reduce((s, v) => s + (v-m)**k, 0)/n, sd = Math.sqrt(c(2)); return { m, sd: Math.sqrt(c(2)*n/Math.max(1, n-1)), sk: sd ? c(3)/sd**3 : 0, ku: sd ? c(4)/sd**4 - 3 : 0 }; };
const quant = (a, p) => { const s = [...a].sort((x, y) => x-y), i = (s.length-1)*p, f = Math.floor(i); return s[f] + (s[Math.min(f+1, s.length-1)] - s[f])*(i-f); };
function redraw() {
  stale = false; const svg = $('#trace'), w = svg.clientWidth || 500, h = 170, all = samples.slice(-600).map((v, i) => [i, v]);
  if (all.length < 8) { svg.innerHTML = `<text x="0" y="28" fill="currentColor" font-size="16">Scroll a little more and your trace appears here.</text>`; $('#moments').innerHTML = ''; return; }
  const v = all.map(p => p[1]), q1 = quant(v, .25), q3 = quant(v, .75), lo = q1 - 1.5*(q3-q1), hi = q3 + 1.5*(q3-q1);
  const keep = mode === 'raw' ? all : all.filter(p => p[1] >= lo && p[1] <= hi), drop = all.length - keep.length;
  const X = i => 34 + i/(all.length-1)*(w-40), Y = s => h - 22 - s/350*(h-34);
  const path = a => a.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
  let out = [0,100,200,300].map(g => `<line x1="34" x2="${w}" y1="${Y(g)}" y2="${Y(g)}" stroke="var(--rule)"/><text x="28" y="${Y(g)+5}" text-anchor="end" font-size="13" fill="var(--soft)">${g}</text>`).join('') + `<text x="34" y="${h-3}" font-size="13" fill="var(--soft)">start line</text><text x="${w-2}" y="${h-3}" text-anchor="end" font-size="13" fill="var(--soft)">now</text>`;
  if (mode === 'raw') out += `<path d="${path(all)}" fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round"/>`;
  else { out += keep.map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="2.6" fill="var(--ink)" opacity="${mode === 'clean' ? .9 : .35}"/>`).join('') + all.filter(p => p[1] < lo || p[1] > hi).map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="4" fill="none" stroke="var(--red)" stroke-width="2"/>`).join('');
    if (mode === 'avg') { const k = 7; out += `<path d="${path(keep.map((p, i) => [p[0], mean(keep.slice(Math.max(0, i-k), i+k+1).map(r => r[1]))]))}" fill="none" stroke="var(--red)" stroke-width="3" stroke-linejoin="round"/>`; } }
  let note = 'Your scroll speed since the start line, scaled to km/h. Nothing leaves this page.';
  if (mode === 'clean') note = drop ? `${drop} of ${all.length} readings sit more than 1.5 interquartile ranges outside the middle half, so they are circled and left out.` : `No outliers in ${all.length} readings. You scroll steadily.`;
  if (mode === 'avg') note = 'Each point becomes the mean of itself and up to seven neighbours on either side.';
  if (mode === 'fit') { const mxx = mean(keep.map(p => p[0])), my_ = mean(keep.map(p => p[1])), b = keep.reduce((s, p) => s + (p[0]-mxx)*(p[1]-my_), 0)/keep.reduce((s, p) => s + (p[0]-mxx)**2, 0), a0 = my_ - b*mxx; const e = all.length-1; out += `<path d="${path([[0, a0],[e, a0+b*e]])}" stroke="var(--red)" stroke-width="3" fill="none"/>`; note = `Speed = ${a0.toFixed(1)} ${b < 0 ? '−' : '+'} ${Math.abs(b).toFixed(2)} × reading number. You are ${Math.abs(b) < .05 ? 'holding your pace' : b > 0 ? 'getting faster' : 'slowing down'}.`; }
  svg.innerHTML = out; $('#trace-note').textContent = note; const s = mom(keep.map(p => p[1])), f = x => x.toFixed(2).replace('-', '−');
  $('#moments').innerHTML = [['mean, km/h', s.m.toFixed(0)], ['standard deviation', s.sd.toFixed(0)], ['skewness', f(s.sk)], ['excess kurtosis', f(s.ku)]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  const H = Array(15).fill(0); keep.forEach(p => H[clamp(Math.floor(p[1]/342*15), 0, 14)]++); const top = Math.max(...H); D.bars = H.map(n => n/top); needs = 2;
}
$('#modes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.m; $$('#modes button').forEach(x => x.setAttribute('aria-pressed', x === b)); redraw(); });

/* ---------- 2: how far a question travels ---------- */
const QA = [['What is a good biryani recipe?', 0], ['Who leads the driver standings?', 1], ['Why does an undercut work?', 3]], asked = new Set(); let calls = 0, askTimer = [];
$('#asks').innerHTML = QA.map(([q], i) => `<button type="button" data-q="${i}">${q}</button>`).join('');
$('#asks').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const [q, lvl] = QA[b.dataset.q]; let end = lvl; if (lvl === 3 && asked.has(q)) end = 2;
  askTimer.forEach(clearTimeout); askTimer = []; const li = $$('#route li'); li.forEach(l => l.className = ''); $('#answer').textContent = 'Checking…'; D.ask = 1;
  for (let i = 0; i <= end; i++) askTimer.push(setTimeout(() => { li[i].className = i === end ? 'stop-here' : 'pass'; if (i !== end) return; if (end === 3) { calls++; asked.add(q); }
    $('#answer').textContent = ['Stopped at the first check, so no model is called.', 'Answered from the standings already on the page. Faster, free, and it can’t be made up.', 'Asked before, so the saved answer comes back. No second model call.', 'Only now does it call the model, through the server. The answer is saved for next time.'][end] + ` Model calls so far: ${calls}.`; }, calm ? 0 : i*420)); });

/* ---------- 3: a small mutation optimizer ---------- */
const isNum = s => /^-?\d+$/.test(s);
function compile(src) {
  const out = []; let t = 0;
  src.split(/[\n;]/).forEach((ln, no) => { ln = ln.replace(/#.*/, '').trim(); if (!ln) return; const err = m => { throw Error(`Line ${no+1}: ${m}`); };
    const pr = /^print\b/.test(ln), as = ln.match(/^([a-z_]\w*)\s*=(.*)$/i); if (!pr && !as) err('write name = expression, or print expression.');
    const ex = pr ? ln.slice(5) : as[2], tk = ex.match(/\d+|[a-z_]\w*|[-+*()]|\S/gi) || []; let i = 0; const bad = tk.find(x => !/^(\d+|[a-z_]\w*|[-+*()])$/i.test(x)); if (bad) err(`“${bad}” isn't supported. Use +, −, * and brackets.`);
    const atom = () => { const x = tk[i++]; if (x === undefined) err('something is missing at the end.'); if (x === '(') { const r = sum(); if (tk[i++] !== ')') err('a bracket is not closed.'); return r; } if (x === '-') { const r = atom(); return isNum(r) ? String(-BigInt(r)) : emit('-', '0', r); } if (/^[+*)]$/.test(x)) err(`unexpected “${x}”.`); return x; };
    const emit = (op, a, b) => { const d = 't' + (++t); out.push({ d, op, a, b }); return d; };
    const term = () => { let l = atom(); while (tk[i] === '*') { i++; l = emit('*', l, atom()); } return l; }, sum = () => { let l = term(); while (tk[i] === '+' || tk[i] === '-') { const o = tk[i++]; l = emit(o, l, term()); } return l; };
    const r = sum(); if (i < tk.length) err(`unexpected “${tk[i]}”.`);
    if (pr) out.push({ op: 'print', a: r }); else { const last = out[out.length-1]; if (last && last.d === r && /^t\d+$/.test(r)) last.d = as[1]; else out.push({ d: as[1], op: '=', a: r }); } });
  if (!out.length) throw Error('Write a program first.'); if (out.length > 60) throw Error('Keep it under 60 steps for this demo.'); return out;
}
const show = i => i.op === 'print' ? `print ${i.a}` : i.op === '=' ? `${i.d} = ${i.a}` : `${i.d} = ${i.a} ${i.op} ${i.b}`;
const calc = (o, a, b) => o === '+' ? a+b : o === '-' ? a-b : a*b;
function exec(p, inp) { const env = {}, out = []; const g = x => isNum(x) ? BigInt(x) : x in env ? env[x] : inp(x); for (const i of p) { if (i.op === 'print') out.push(g(i.a)); else env[i.d] = i.op === '=' ? g(i.a) : calc(i.op, g(i.a), g(i.b)); } return out.join(); }
const inputs = [...Array(50)].map((_, k) => { const m = {}; return x => { if (!(x in m)) { let h = k*7919 + 13; for (const c of x) h = (h*31 + c.charCodeAt(0)) % 100003; m[x] = BigInt(k < 3 ? k-1 : h % 401 - 200); } return m[x]; }; });
const same = (a, b) => inputs.every(f => exec(a, f) === exec(b, f));
function* mutations(p) {
  const edit = (i, ins, why) => ({ i, why, p: ins ? p.map((x, k) => k === i ? ins : x) : p.filter((_, k) => k !== i) }); const copy = (x, a) => ({ d: x.d, op: '=', a });
  const lastDef = (n, i) => { for (let k = i-1; k >= 0; k--) if (p[k].d === n) return k; return -1; }, touched = (n, a, b) => { for (let k = a+1; k < b; k++) if (p[k].d === n) return true; return false; };
  for (let i = 0; i < p.length; i++) { const x = p[i]; if (x.op === 'print') continue;
    if (x.op !== '=' && isNum(x.a) && isNum(x.b)) yield edit(i, copy(x, String(calc(x.op, BigInt(x.a), BigInt(x.b)))), 'work out a constant expression');
    if (x.op === '+' && (x.a === '0' || x.b === '0')) yield edit(i, copy(x, x.a === '0' ? x.b : x.a), 'adding zero does nothing'); if (x.op === '-' && x.b === '0') yield edit(i, copy(x, x.a), 'subtracting zero does nothing');
    if (x.op === '*' && (x.a === '1' || x.b === '1')) yield edit(i, copy(x, x.a === '1' ? x.b : x.a), 'multiplying by one does nothing'); }
  for (let i = 0; i < p.length; i++) { const x = p[i]; if (!'+-*'.includes(x.op)) continue; for (let j = 0; j < i; j++) { const y = p[j]; if (y.op === x.op && (y.a === x.a && y.b === x.b || x.op !== '-' && y.a === x.b && y.b === x.a) && y.d !== y.a && y.d !== y.b && ![y.a, y.b, y.d].some(n => touched(n, j, i))) { yield edit(i, copy(x, y.d), `reuse ${y.d} instead of working it out again`); break; } } }
  for (let i = 0; i < p.length; i++) { const x = p[i]; for (const f of ['a', 'b']) { if (!x[f] || isNum(x[f])) continue; const k = lastDef(x[f], i); if (k < 0 || p[k].op !== '=' || p[k].a === x[f]) continue; const v = p[k].a; if (!isNum(v) && touched(v, k, i)) continue; yield edit(i, { ...x, [f]: v }, `use the known value ${v} for ${x[f]}`); } }
  for (let i = p.length-1; i >= 0; i--) { const x = p[i]; if (x.op === 'print') continue; let used = false; for (let k = i+1; k < p.length; k++) { if (p[k].a === x.d || p[k].b === x.d) { used = true; break; } if (p[k].d === x.d) break; } if (!used) yield edit(i, null, `${x.d} is never used, so drop it`); }
}
let prog = [], orig = [], tried = 0, kept = 0, mark = null, optTimer = 0;
function paint() { const n = prog.length; $('#tac-head').textContent = `Compiled steps: ${orig.length}${n < orig.length ? ` down to ${n}` : ''}`; const rows = prog.map(show); $('#tac').innerHTML = (mark ? mark.old.map((x, i) => i === mark.i ? `<li class="cut">${show(x)}</li>${mark.gone ? '' : `<li class="new">${rows[i]}</li>`}` : `<li>${show(x)}</li>`) : rows.map(r => `<li>${r}</li>`)).join(''); D.plates = clamp(n, 0, 14); needs = 40; }
function load(msg = true) { clearInterval(optTimer); optTimer = 0; mark = null; tried = kept = 0; try { orig = compile($('#code').value); prog = orig; if (msg) $('#opt-log').textContent = `${orig.length} step${orig.length === 1 ? '' : 's'}. Try a change.`; paint(); return true; } catch (e) { prog = orig = []; $('#tac').innerHTML = ''; $('#tac-head').textContent = 'Compiled steps'; $('#opt-log').textContent = e.message; return false; } }
function next() { if (!orig.length && !load()) return false; for (const m of mutations(prog)) { tried++; if (!same(orig, m.p)) continue; mark = { old: prog, i: m.i, gone: m.p.length < prog.length }; prog = m.p; kept++; paint(); $('#opt-log').textContent = `Kept: ${m.why}. Output still matches on 50 test inputs.`; return true; }
  mark = null; paint(); $('#opt-log').textContent = `Done. ${orig.length} step${orig.length === 1 ? '' : 's'} became ${prog.length} after ${kept} change${kept === 1 ? '' : 's'}, and the output matched on 50 test inputs every time.`; return false; }
$('#opt-step').onclick = () => { clearInterval(optTimer); next(); }; $('#opt-reset').onclick = () => load();
$('#opt-run').onclick = () => { clearInterval(optTimer); if (calm) { let g = 0; while (next() && g++ < 300); return; } let g = 0; optTimer = setInterval(() => { if (!next() || g++ > 300) clearInterval(optTimer); }, 420); };
$('#code').addEventListener('input', () => load()); load();

/* ---------- 4: one plan, twenty worlds ---------- */
const need = [9,17,12,24,11,20,8,14,27,10,18,12,22,13,16,25,11,19,15,23], USUAL = 12;
$('#worlds').innerHTML = need.map(() => '<i></i>').join('');
const bound = (k, n) => { if (!k) return 0; const C = (n, r) => { let c = 1; for (let i = 0; i < r; i++) c = c*(n-i)/(i+1); return c; }; const tail = p => { let s = 0; for (let i = k; i <= n; i++) s += C(n, i)*p**i*(1-p)**(n-i); return s; }; let a = 0, b = 1; for (let i = 0; i < 50; i++) { const m = (a+b)/2; tail(m) > .05 ? b = m : a = m; } return a; };
function plan(x) { x = +x; $('#cut').value = x; $('#cut-out').textContent = x; const ok = need.map(n => x >= n), k = ok.filter(Boolean).length; $$('#worlds i').forEach((e, i) => e.classList.toggle('ok', ok[i])); D.gates = ok.map(Number); needs = 40;
  $$('[data-cut]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.cut === x));
  $('#verdict').textContent = (x < USUAL ? 'The model still says no. ' : 'The model says yes. ') + `The plan really works in ${k} of 20 worlds.` + (x >= USUAL ? ` Certificate: at least ${Math.floor(bound(k, 20)*100)}%.` : ''); }
$('#cut').addEventListener('input', e => plan(e.target.value)); $$('[data-cut]').forEach(b => b.onclick = () => plan(b.dataset.cut)); plan(USUAL);

/* ---------- 6: an adaptive test ---------- */
const BANK = [[-2,'Which end of a stack do you remove from?',['The top','The bottom','The middle','Either end']],[-1.5,'Which structure serves items in the order they arrived?',['Queue','Stack','Heap','Tree']],[-1,'What does binary search need the data to be?',['Sorted','Unique','Numeric','Linked']],[-.5,'What is the average lookup time in a hash table?',['O(1)','O(log n)','O(n)','O(n log n)']],[0,'Which walk of a binary search tree visits keys in sorted order?',['In-order','Pre-order','Post-order','Level-order']],[.5,'What is quicksort’s worst case?',['O(n²)','O(n log n)','O(n)','O(log n)']],[1,'Shortest paths with negative edges but no negative cycle: which algorithm?',['Bellman–Ford','Dijkstra','Prim','Kruskal']],[1.5,'How long does it take to build a heap from n unsorted items?',['O(n)','O(n log n)','O(log n)','O(n²)']],[2,'Amortised cost of find in a disjoint set with path compression and union by rank?',['O(α(n))','O(log n)','O(n)','O(√n)']],[2.5,'Which finds strongly connected components in a single depth-first pass?',['Tarjan’s','Kosaraju’s','Floyd–Warshall','Prim’s']]];
const sig = x => 1/(1 + Math.exp(-x)), LABEL = b => b < -.75 ? 'easy' : b < .75 ? 'medium' : 'hard'; let skill, used, now;
function meter() { const m = sig((skill - .8)*1.25); D.level = m*10; needs = 40; $('#bubbles').innerHTML = [...Array(10)].map((_, i) => `<i style="--f:${clamp(m*10 - i, 0, 1).toFixed(2)}"></i>`).join(''); $('#bubbles').setAttribute('aria-label', `Estimated mastery ${Math.round(m*100)}%`); $('#mastery').textContent = Math.round(m*100) + '%'; return m; }
function ask() { const left = BANK.filter(q => !used.has(q)); if (used.size >= 5 || !left.length) { const m = meter(); $('#q').textContent = m > .7 ? 'That is above the 70% target. Next on your roadmap: graphs, then review in a week.' : m > .4 ? 'Nearly there. Your roadmap would start with heaps and graphs this week.' : 'Good to know early. Your roadmap would start with stacks, queues and searching.'; $('#opts').innerHTML = '<button type="button" data-again>Take it again</button>'; $('#q-why').textContent = 'The real app has 138 questions on 23 topics and fits the plan to your weekly hours.'; return; }
  now = left.reduce((a, b) => Math.abs(b[0] - skill) < Math.abs(a[0] - skill) ? b : a); used.add(now); $('#q').textContent = now[1]; const order = now[2].map((t, i) => [t, i]).sort(() => Math.random() - .5); $('#opts').innerHTML = order.map(([t, i]) => `<button type="button" data-o="${i}">${t}</button>`).join(''); if (used.size === 1) $('#q-why').textContent = 'Question 1 of 5. It starts in the middle, then follows you.'; }
function restart() { skill = 0; used = new Set(); meter(); ask(); }
$('#opts').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('again' in b.dataset) return restart(); if (!now) return; const ok = b.dataset.o === '0', p = .25 + .75*sig((skill - now[0])*1.25), was = LABEL(now[0]); skill = clamp(skill + 1.9*((ok ? 1 : 0) - p), -2.6, 3); const right = now[2][0]; now = null; meter(); ask(); if (used.size <= 5 && now) $('#q-why').textContent = `${ok ? 'Right' : `Not quite, it was ${right}`}. Question ${used.size} of 5 is ${LABEL(now[0])}, the closest match to your level now.`; else if (!now) $('#q-why').textContent = `${ok ? 'Right' : `Not quite, it was ${right}`}. ` + $('#q-why').textContent; });
restart();

/* ---------- finish, contact, short version ---------- */
function finish() { const s = (lapDone - began)/1000; $('#lap-time').textContent = `${Math.floor(s/60)}:${(s%60).toFixed(1).padStart(4,'0')}`; if (samples.length) { $('#lap-top').textContent = Math.round(Math.max(...samples)); $('#lap-avg').textContent = Math.round(mean(samples)); } }
$('#copy').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText('shashwat.karn@icloud.com'); b.textContent = 'Copied'; } catch { b.textContent = 'Select the address above'; } setTimeout(() => b.textContent = 'Copy email', 2200); };
const brief = $('#brief'); $('#brief-open').onclick = () => brief.showModal(); $('#brief-close').onclick = () => brief.close(); brief.addEventListener('click', e => { if (e.target === brief) brief.close(); });

redraw();
if (!world) { vh = innerHeight; vw = innerWidth; fitName(); }
if (world) {
  measure(); new ResizeObserver(() => measure()).observe(document.body); addEventListener('resize', () => { measure(); needs = 2; });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); document.documentElement.classList.add('nogl'); });
  if (document.fonts) document.fonts.ready.then(measure);
  if (location.hash) { const i = stops.findIndex(s => '#' + s.id === location.hash); if (i > 0) setTimeout(() => go(i), 60); }
  window.__step = step; window.__world = world;
  if (!window.__manual) requestAnimationFrame(frame);
}
}
