/* A cut-down mutation optimizer: compile to three-address steps, try one rewrite at a time,
   and keep it only if the output still matches the original on 50 test inputs. */

export type Ins = { d?: string; op: string; a: string; b?: string };
export type Mutation = { i: number; why: string; p: Ins[] };

const isNum = (s?: string) => !!s && /^-?\d+$/.test(s);

export function compile(src: string): Ins[] {
  const out: Ins[] = [];
  let t = 0;
  src.split(/[\n;]/).forEach((raw, no) => {
    const ln = raw.replace(/#.*/, "").trim();
    if (!ln) return;
    const err = (m: string): never => {
      throw Error(`Line ${no + 1}: ${m}`);
    };
    const pr = /^print\b/.test(ln);
    const as = ln.match(/^([a-z_]\w*)\s*=(.*)$/i);
    if (!pr && !as) err("write name = expression, or print expression.");
    const ex = pr ? ln.slice(5) : as![2];
    const tk = ex.match(/\d+|[a-z_]\w*|[-+*()]|\S/gi) || [];
    let i = 0;
    const bad = tk.find((x) => !/^(\d+|[a-z_]\w*|[-+*()])$/i.test(x));
    if (bad) err(`“${bad}” isn't supported. Use +, −, * and brackets.`);
    const emit = (op: string, a: string, b: string) => {
      const d = "t" + ++t;
      out.push({ d, op, a, b });
      return d;
    };
    const atom = (): string => {
      const x = tk[i++];
      if (x === undefined) return err("something is missing at the end.");
      if (x === "(") {
        const r = sum();
        if (tk[i++] !== ")") err("a bracket is not closed.");
        return r;
      }
      if (x === "-") {
        const r = atom();
        return isNum(r) ? String(-BigInt(r)) : emit("-", "0", r);
      }
      if (/^[+*)]$/.test(x)) err(`unexpected “${x}”.`);
      return x;
    };
    const term = (): string => {
      let l = atom();
      while (tk[i] === "*") {
        i++;
        l = emit("*", l, atom());
      }
      return l;
    };
    const sum = (): string => {
      let l = term();
      while (tk[i] === "+" || tk[i] === "-") {
        const o = tk[i++];
        l = emit(o, l, term());
      }
      return l;
    };
    const r = sum();
    if (i < tk.length) err(`unexpected “${tk[i]}”.`);
    if (pr) out.push({ op: "print", a: r });
    else {
      const last = out[out.length - 1];
      if (last && last.d === r && /^t\d+$/.test(r)) last.d = as![1];
      else out.push({ d: as![1], op: "=", a: r });
    }
  });
  if (!out.length) throw Error("Write a program first.");
  if (out.length > 60) throw Error("Keep it under 60 steps for this demo.");
  return out;
}

export const show = (i: Ins) => (i.op === "print" ? `print ${i.a}` : i.op === "=" ? `${i.d} = ${i.a}` : `${i.d} = ${i.a} ${i.op} ${i.b}`);
const calc = (o: string, a: bigint, b: bigint) => (o === "+" ? a + b : o === "-" ? a - b : a * b);

function exec(p: Ins[], inp: (x: string) => bigint) {
  const env: Record<string, bigint> = {};
  const out: bigint[] = [];
  const g = (x: string) => (isNum(x) ? BigInt(x) : x in env ? env[x] : inp(x));
  for (const i of p) {
    if (i.op === "print") out.push(g(i.a));
    else env[i.d!] = i.op === "=" ? g(i.a) : calc(i.op, g(i.a), g(i.b!));
  }
  return out.join();
}

const inputs = [...Array(50)].map((_, k) => {
  const m: Record<string, bigint> = {};
  return (x: string) => {
    if (!(x in m)) {
      let h = k * 7919 + 13;
      for (const c of x) h = (h * 31 + c.charCodeAt(0)) % 100003;
      m[x] = BigInt(k < 3 ? k - 1 : (h % 401) - 200);
    }
    return m[x];
  };
});

export const same = (a: Ins[], b: Ins[]) => inputs.every((f) => exec(a, f) === exec(b, f));

export function* mutations(p: Ins[]): Generator<Mutation> {
  const edit = (i: number, ins: Ins | null, why: string): Mutation => ({ i, why, p: ins ? p.map((x, k) => (k === i ? ins : x)) : p.filter((_, k) => k !== i) });
  const copy = (x: Ins, a: string): Ins => ({ d: x.d, op: "=", a });
  const lastDef = (n: string, i: number) => {
    for (let k = i - 1; k >= 0; k--) if (p[k].d === n) return k;
    return -1;
  };
  const touched = (n: string | undefined, a: number, b: number) => {
    for (let k = a + 1; k < b; k++) if (p[k].d === n) return true;
    return false;
  };
  for (let i = 0; i < p.length; i++) {
    const x = p[i];
    if (x.op === "print") continue;
    if (x.op !== "=" && isNum(x.a) && isNum(x.b)) yield edit(i, copy(x, String(calc(x.op, BigInt(x.a), BigInt(x.b!)))), "work out a constant expression");
    if (x.op === "+" && (x.a === "0" || x.b === "0")) yield edit(i, copy(x, x.a === "0" ? x.b! : x.a), "adding zero does nothing");
    if (x.op === "-" && x.b === "0") yield edit(i, copy(x, x.a), "subtracting zero does nothing");
    if (x.op === "*" && (x.a === "1" || x.b === "1")) yield edit(i, copy(x, x.a === "1" ? x.b! : x.a), "multiplying by one does nothing");
  }
  for (let i = 0; i < p.length; i++) {
    const x = p[i];
    if (!"+-*".includes(x.op) || x.op === "=") continue;
    for (let j = 0; j < i; j++) {
      const y = p[j];
      if (
        y.op === x.op &&
        ((y.a === x.a && y.b === x.b) || (x.op !== "-" && y.a === x.b && y.b === x.a)) &&
        y.d !== y.a &&
        y.d !== y.b &&
        ![y.a, y.b, y.d].some((n) => touched(n, j, i))
      ) {
        yield edit(i, copy(x, y.d!), `reuse ${y.d} instead of working it out again`);
        break;
      }
    }
  }
  for (let i = 0; i < p.length; i++) {
    const x = p[i];
    for (const f of ["a", "b"] as const) {
      const n = x[f];
      if (!n || isNum(n)) continue;
      const k = lastDef(n, i);
      if (k < 0 || p[k].op !== "=" || p[k].a === n) continue;
      const v = p[k].a;
      if (!isNum(v) && touched(v, k, i)) continue;
      yield edit(i, { ...x, [f]: v }, `use the known value ${v} for ${n}`);
    }
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const x = p[i];
    if (x.op === "print") continue;
    let used = false;
    for (let k = i + 1; k < p.length; k++) {
      if (p[k].a === x.d || p[k].b === x.d) {
        used = true;
        break;
      }
      if (p[k].d === x.d) break;
    }
    if (!used) yield edit(i, null, `${x.d} is never used, so drop it`);
  }
}
