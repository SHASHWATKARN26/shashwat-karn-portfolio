"use client";

import Image from "next/image";
import type { Chapter as C } from "@/data/content";
import PoleReplay from "./demos/PoleReplay";
import ScrollStats from "./demos/ScrollStats";
import Routing from "./demos/Routing";
import Optimizer from "./demos/Optimizer";
import Worlds from "./demos/Worlds";
import AdaptiveTest from "./demos/AdaptiveTest";

const DEMOS = { pole: PoleReplay, stats: ScrollStats, routing: Routing, optimizer: Optimizer, worlds: Worlds, tracker: AdaptiveTest } as const;

export default function Chapter({ c, index, total }: { c: C; index: number; total: number }) {
  const Demo = c.demo && c.demo in DEMOS ? DEMOS[c.demo as keyof typeof DEMOS] : null;
  const side = "left";
  return (
    <section className={`stop chapter ${side}`} id={c.id} data-stop aria-labelledby={`${c.id}-h`}>
      <div className="ghost-turn" aria-hidden>
        {c.turn}
      </div>
      <article className="panel reveal">
        <header className="ch-head">
          <p className="ch-meta mono">
            <span className="ch-num">
              Turn {String(index).padStart(2, "0")} / {String(total).padStart(2, "0")}
            </span>
            <span className="ch-kick">{c.kicker}</span>
          </p>
          <h2 id={`${c.id}-h`} tabIndex={-1}>
            {c.title}
          </h2>
          <p className="lede">{c.lede}</p>
        </header>

        {Demo && (
          <div className="module">
            <span className="module-tag mono">
              <i /> Live on this page
            </span>
            <Demo />
          </div>
        )}

        {c.shot && (
          <a className="shot" href={c.shot.href} target="_blank" rel="noreferrer">
            <Image src={c.shot.src} alt={c.shot.alt} width={c.shot.w} height={c.shot.h} sizes="(max-width: 1000px) 100vw, 640px" />
          </a>
        )}

        {c.points && (
          <ul className="points">
            {c.points.map((p) => (
              <li key={p.b}>
                <b>{p.b}</b> {p.t}
              </li>
            ))}
          </ul>
        )}

        {c.numbers && (
          <dl className="nums three">
            {c.numbers.map((n) => (
              <div key={n.l}>
                <dt>{n.l}</dt>
                <dd>{n.v}</dd>
              </div>
            ))}
          </dl>
        )}

        {c.body?.map((b) => (
          <p key={b.slice(0, 24)}>{b}</p>
        ))}
        {c.note && <p className="soft">{c.note}</p>}
        {c.stack && <p className="soft stack">{c.stack}</p>}
        {c.links && (
          <p className="links">
            {c.links.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
                {l.label} <span aria-hidden>↗</span>
              </a>
            ))}
          </p>
        )}
      </article>
    </section>
  );
}
