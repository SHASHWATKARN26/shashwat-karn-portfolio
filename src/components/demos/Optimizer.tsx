"use client";

import { useEffect, useRef, useState } from "react";
import { compile, mutations, same, show, type Ins } from "@/lib/optimizer";
import { useReducedMotion } from "@/lib/hooks";

const START = `x = a * 1
y = 3 * 4
z = x + 0
p = a + b
q = a + b
print p * q + y
print z`;

type Mark = { old: Ins[]; i: number; gone: boolean } | null;

export default function Optimizer() {
  const reduced = useReducedMotion();
  const [src, setSrc] = useState(START);
  const st = useRef({ orig: [] as Ins[], prog: [] as Ins[], kept: 0 });
  const [view, setView] = useState<{ prog: Ins[]; mark: Mark; log: string; orig: number }>({ prog: [], mark: null, log: "", orig: 0 });
  const timer = useRef(0);

  const load = (code: string) => {
    clearInterval(timer.current);
    try {
      const o = compile(code);
      st.current = { orig: o, prog: o, kept: 0 };
      setView({ prog: o, mark: null, orig: o.length, log: `${o.length} step${o.length === 1 ? "" : "s"}. Try a change.` });
      return true;
    } catch (e) {
      st.current = { orig: [], prog: [], kept: 0 };
      setView({ prog: [], mark: null, orig: 0, log: (e as Error).message });
      return false;
    }
  };

  const next = () => {
    const s = st.current;
    if (!s.orig.length && !load(src)) return false;
    for (const m of mutations(s.prog)) {
      if (!same(s.orig, m.p)) continue;
      const mark = { old: s.prog, i: m.i, gone: m.p.length < s.prog.length };
      s.prog = m.p;
      s.kept++;
      setView({ prog: m.p, mark, orig: s.orig.length, log: `Kept: ${m.why}. Output still matches on 50 test inputs.` });
      return true;
    }
    setView({ prog: s.prog, mark: null, orig: s.orig.length, log: `Done. ${s.orig.length} step${s.orig.length === 1 ? "" : "s"} became ${s.prog.length} after ${s.kept} change${s.kept === 1 ? "" : "s"}, and the output matched on 50 test inputs every time.` });
    return false;
  };

  const run = () => {
    clearInterval(timer.current);
    if (reduced) {
      let g = 0;
      while (next() && g++ < 300);
      return;
    }
    let g = 0;
    timer.current = window.setInterval(() => {
      if (!next() || g++ > 300) clearInterval(timer.current);
    }, 420);
  };

  useEffect(() => {
    load(START);
    return () => clearInterval(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { prog, mark, log, orig } = view;
  const rows = prog.map(show);
  return (
    <div className="optimizer">
      <div className="two">
        <div>
          <label htmlFor="code">Your program</label>
          <textarea
            id="code"
            spellCheck={false}
            autoCapitalize="off"
            value={src}
            onChange={(e) => {
              setSrc(e.target.value);
              load(e.target.value);
            }}
          />
        </div>
        <div>
          <h4>
            Compiled steps: {orig}
            {prog.length < orig ? ` down to ${prog.length}` : ""}
          </h4>
          <ol className="tac">
            {mark
              ? mark.old.flatMap((x, i) =>
                  i === mark.i
                    ? [
                        <li key={i + "c"} className="cut">
                          {show(x)}
                        </li>,
                        ...(mark.gone ? [] : [<li key={i + "n"} className="new">{rows[i]}</li>]),
                      ]
                    : [<li key={i}>{show(x)}</li>],
                )
              : rows.map((r, i) => <li key={i}>{r}</li>)}
          </ol>
        </div>
      </div>
      <div className="row">
        <button type="button" className="go" onClick={() => { clearInterval(timer.current); next(); }}>
          Try next change
        </button>
        <button type="button" onClick={run}>
          Run to the end
        </button>
        <button type="button" onClick={() => load(src)}>
          Start over
        </button>
      </div>
      <p className="log" aria-live="polite">
        {log}
      </p>
      <p className="soft">A cut-down version in your browser with six of the eight rules. Names you never assign, like a and b, are treated as inputs.</p>
    </div>
  );
}
