/* Corner 3 demo: a small mutation optimizer. It compiles arithmetic to three-address steps, proposes
   rewrites, and keeps one only if the output still matches the original on 50 test inputs. */
import { $, clamp } from '../lib/dom';
import { app, redrawScene } from '../app';

type Op = '=' | '+' | '-' | '*' | 'print';
interface Step { d?: string; op: Op; a: string; b?: string }
type Program = Step[];
interface Mutation { i: number; why: string; p: Program }

const isNum = (s: string | undefined): s is string => s !== undefined && /^-?\d+$/.test(s);

export function compile(src: string): Program {
  const out: Program = [];
  let t = 0;
  src.split(/[\n;]/).forEach((raw, no) => {
    const ln = raw.replace(/#.*/, '').trim();
    if (!ln) return;
    const err = (m: string): never => { throw new Error(`Line ${no + 1}: ${m}`); };
    const pr = /^print\b/.test(ln), as = ln.match(/^([a-z_]\w*)\s*=(.*)$/i);
    if (!pr && !as) err('write name = expression, or print expression.');
    const ex = pr ? ln.slice(5) : as![2], tk = ex.match(/\d+|[a-z_]\w*|[-+*()]|\S/gi) ?? [];
    let i = 0;
    const bad = tk.find(x => !/^(\d+|[a-z_]\w*|[-+*()])$/i.test(x));
    if (bad) err(`“${bad}” isn't supported. Use +, −, * and brackets.`);
    const emit = (op: Op, a: string, b: string) => { const d = 't' + (++t); out.push({ d, op, a, b }); return d; };
    const atom = (): string => {
      const x = tk[i++];
      if (x === undefined) return err('something is missing at the end.');
      if (x === '(') { const r = sum(); if (tk[i++] !== ')') err('a bracket is not closed.'); return r; }
      if (x === '-') { const r = atom(); return isNum(r) ? String(-BigInt(r)) : emit('-', '0', r); }
      if (/^[+*)]$/.test(x)) err(`unexpected “${x}”.`);
      return x;
    };
    const term = (): string => { let l = atom(); while (tk[i] === '*') { i++; l = emit('*', l, atom()); } return l; };
    const sum = (): string => { let l = term(); while (tk[i] === '+' || tk[i] === '-') { const o = tk[i++] as Op; l = emit(o, l, term()); } return l; };
    const r = sum();
    if (i < tk.length) err(`unexpected “${tk[i]}”.`);
    if (pr) out.push({ op: 'print', a: r });
    else {
      const last = out[out.length - 1];
      if (last && last.d === r && /^t\d+$/.test(r)) last.d = as![1];
      else out.push({ d: as![1], op: '=', a: r });
    }
  });
  if (!out.length) throw new Error('Write a program first.');
  if (out.length > 60) throw new Error('Keep it under 60 steps for this demo.');
  return out;
}

const show = (s: Step) => s.op === 'print' ? `print ${s.a}` : s.op === '=' ? `${s.d} = ${s.a}` : `${s.d} = ${s.a} ${s.op} ${s.b}`;
const calc = (o: Op, a: bigint, b: bigint) => o === '+' ? a + b : o === '-' ? a - b : a * b;

function exec(p: Program, input: (name: string) => bigint): string {
  const env: Record<string, bigint> = {}, out: bigint[] = [];
  const g = (x: string) => isNum(x) ? BigInt(x) : x in env ? env[x] : input(x);
  for (const s of p) {
    if (s.op === 'print') out.push(g(s.a));
    else env[s.d!] = s.op === '=' ? g(s.a) : calc(s.op, g(s.a), g(s.b!));
  }
  return out.join();
}

/* 50 fixed input sets: the first three are -1, 0 and 1 everywhere, the rest are hashed per name. */
const inputs = [...Array(50)].map((_, k) => {
  const m: Record<string, bigint> = {};
  return (x: string) => {
    if (!(x in m)) {
      let h = k * 7919 + 13;
      for (const c of x) h = (h * 31 + c.charCodeAt(0)) % 100003;
      m[x] = BigInt(k < 3 ? k - 1 : h % 401 - 200);
    }
    return m[x];
  };
});
const same = (a: Program, b: Program) => inputs.every(f => exec(a, f) === exec(b, f));

function* mutations(p: Program): Generator<Mutation> {
  const edit = (i: number, ins: Step | null, why: string): Mutation => ({ i, why, p: ins ? p.map((x, k) => k === i ? ins : x) : p.filter((_, k) => k !== i) });
  const copy = (x: Step, a: string): Step => ({ d: x.d, op: '=', a });
  const lastDef = (n: string, i: number) => { for (let k = i - 1; k >= 0; k--) if (p[k].d === n) return k; return -1; };
  const touched = (n: string | undefined, a: number, b: number) => { for (let k = a + 1; k < b; k++) if (p[k].d === n) return true; return false; };

  for (let i = 0; i < p.length; i++) {
    const x = p[i];
    if (x.op === 'print') continue;
    if (x.op !== '=' && isNum(x.a) && isNum(x.b)) yield edit(i, copy(x, String(calc(x.op, BigInt(x.a), BigInt(x.b)))), 'work out a constant expression');
    if (x.op === '+' && (x.a === '0' || x.b === '0')) yield edit(i, copy(x, x.a === '0' ? x.b! : x.a), 'adding zero does nothing');
    if (x.op === '-' && x.b === '0') yield edit(i, copy(x, x.a), 'subtracting zero does nothing');
    if (x.op === '*' && (x.a === '1' || x.b === '1')) yield edit(i, copy(x, x.a === '1' ? x.b! : x.a), 'multiplying by one does nothing');
  }
  for (let i = 0; i < p.length; i++) {
    const x = p[i];
    if (!'+-*'.includes(x.op)) continue;
    for (let j = 0; j < i; j++) {
      const y = p[j];
      if (y.op === x.op && (y.a === x.a && y.b === x.b || x.op !== '-' && y.a === x.b && y.b === x.a) && y.d !== y.a && y.d !== y.b && ![y.a, y.b, y.d].some(n => touched(n, j, i))) {
        yield edit(i, copy(x, y.d!), `reuse ${y.d} instead of working it out again`);
        break;
      }
    }
  }
  for (let i = 0; i < p.length; i++) {
    const x = p[i];
    for (const f of ['a', 'b'] as const) {
      const name = x[f];
      if (!name || isNum(name)) continue;
      const k = lastDef(name, i);
      if (k < 0 || p[k].op !== '=' || p[k].a === name) continue;
      const v = p[k].a;
      if (!isNum(v) && touched(v, k, i)) continue;
      yield edit(i, { ...x, [f]: v }, `use the known value ${v} for ${name}`);
    }
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const x = p[i];
    if (x.op === 'print') continue;
    let used = false;
    for (let k = i + 1; k < p.length; k++) {
      if (p[k].a === x.d || p[k].b === x.d) { used = true; break; }
      if (p[k].d === x.d) break;
    }
    if (!used) yield edit(i, null, `${x.d} is never used, so drop it`);
  }
}

export function initOptimizer(): void {
  let prog: Program = [], orig: Program = [], kept = 0, timer = 0;
  let mark: { old: Program; i: number; gone: boolean } | null = null;
  const code = $<HTMLTextAreaElement>('#code'), log = $('#opt-log');
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

  function paint(): void {
    const n = prog.length;
    $('#tac-head').textContent = `Compiled steps: ${orig.length}${n < orig.length ? ` → ${n}` : ''}`;
    const rows = prog.map(show);
    $('#tac').innerHTML = (mark
      ? mark.old.map((x, i) => i === mark!.i ? `<li class="cut">${show(x)}</li>${mark!.gone ? '' : `<li class="new">${rows[i]}</li>`}` : `<li>${show(x)}</li>`)
      : rows.map(r => `<li>${r}</li>`)).join('');
    app.demo.plates = clamp(n, 0, 14);
    redrawScene();
  }
  function load(msg = true): boolean {
    clearInterval(timer); timer = 0; mark = null; kept = 0;
    try {
      orig = compile(code.value); prog = orig;
      if (msg) log.textContent = `${plural(orig.length, 'step')}. Try a change.`;
      paint();
      return true;
    } catch (e) {
      prog = orig = [];
      $('#tac').innerHTML = '';
      $('#tac-head').textContent = 'Compiled steps';
      log.textContent = (e as Error).message;
      return false;
    }
  }
  function next(): boolean {
    if (!orig.length && !load()) return false;
    for (const m of mutations(prog)) {
      if (!same(orig, m.p)) continue;
      mark = { old: prog, i: m.i, gone: m.p.length < prog.length };
      prog = m.p; kept++;
      paint();
      log.textContent = `Kept: ${m.why}. The output still matches on all 50 test inputs.`;
      return true;
    }
    mark = null;
    paint();
    log.textContent = `Done. ${plural(orig.length, 'step')} became ${prog.length} after ${plural(kept, 'change')}, and the output matched on all 50 test inputs every time.`;
    return false;
  }

  $('#opt-step').onclick = () => { clearInterval(timer); next(); };
  $('#opt-reset').onclick = () => { load(); };
  $('#opt-run').onclick = () => {
    clearInterval(timer);
    let g = 0;
    if (app.calm) { while (next() && g++ < 300); return; }
    timer = window.setInterval(() => { if (!next() || g++ > 300) clearInterval(timer); }, 420);
  };
  code.addEventListener('input', () => { load(); });
  load();
}
