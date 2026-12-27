"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { BRIEF, CREDITS, JOBS, KIT, PERSON, REEL } from "@/data/content";
import { fmtLap, useInView, useReducedMotion, useTicker } from "@/lib/hooks";
import { lap } from "@/lib/rig";

const Letters = ({ text, delay = 0 }: { text: string; delay?: number }) => (
  <span className="word" aria-hidden>
    {[...text].map((ch, i) => (
      <span key={i} className="ch" style={{ ["--d" as string]: `${delay + i * 45}ms` }}>
        {ch}
      </span>
    ))}
  </span>
);

export function Hero({ onStart, onBrief }: { onStart: () => void; onBrief: () => void }) {
  return (
    <section className="stop hero" id="start" data-stop aria-labelledby="start-h">
      <h1 className="hero-name" id="start-h" tabIndex={-1}>
        <span className="sr">{PERSON.name}</span>
        <Letters text={PERSON.first} />
        <Letters text={PERSON.last} delay={380} />
      </h1>
      <div className="hero-me">
        <Image src="/portrait.webp" alt={PERSON.portraitAlt} width={1131} height={1391} priority sizes="(max-width: 640px) 90vw, 50vw" />
      </div>
      <div className="hero-copy">
        <p className="mono kick">
          <span className="dot" /> Grid slot 01 · Night session
        </p>
        <h2>{PERSON.line}</h2>
        <p>{PERSON.intro}</p>
        <div className="acts">
          <button type="button" className="go" onClick={onStart}>
            Start the lap
          </button>
          <button type="button" onClick={onBrief}>
            30-second version
          </button>
        </div>
      </div>
      <div className="ticker" aria-hidden>
        <div className="ticker-in">
          {[0, 1].map((k) => (
            <span key={k}>
              VIT Vellore · Class of 2028 · CGPA 8.53 · Seven turns · Six live demos · One IEEE Access manuscript · One live client site · Scroll to drive ·{" "}
            </span>
          ))}
        </div>
      </div>
      <p className="scroll-cue mono" aria-hidden>
        <i /> Scroll to drive
      </p>
    </section>
  );
}

export function Pit() {
  return (
    <section className="stop chapter left pit" id="pit-lane" data-stop aria-labelledby="pit-lane-h">
      <div className="ghost-turn" aria-hidden>
        PIT
      </div>
      <article className="panel reveal">
        <header className="ch-head">
          <p className="ch-meta mono">
            <span className="ch-num">Pit lane</span>
            <span className="ch-kick">Experience · Education · Tools</span>
          </p>
          <h2 id="pit-lane-h" tabIndex={-1}>
            In the pits
          </h2>
        </header>
        <ol className="jobs">
          {JOBS.map((j) => (
            <li key={j.what}>
              <span className="mono">{j.when}</span>
              <div>
                <h3>{j.what}</h3>
                <p>{j.note}</p>
              </div>
            </li>
          ))}
        </ol>
        <h3 className="sub">The toolbox</h3>
        <dl className="kit">
          {KIT.map((k) => (
            <div key={k.k}>
              <dt className="mono">{k.k}</dt>
              <dd>{k.v}</dd>
            </div>
          ))}
        </dl>
      </article>
    </section>
  );
}

const HOLD = 6.5;

export function Reel() {
  const reduced = useReducedMotion();
  const track = useRef<HTMLUListElement>(null);
  const [ref, inView] = useInView<HTMLDivElement>();
  const [i, setI] = useState(0);
  const [on, setOn] = useState(true);
  const [hold, setHold] = useState(false);
  const [t, setT] = useState(0);
  const playing = on && !reduced;

  const go = (n: number, user = false) => {
    const k = (n + REEL.length) % REEL.length;
    setT(0);
    if (user) setOn(false);
    const el = track.current;
    if (el) el.scrollTo({ left: k * el.clientWidth, behavior: reduced ? "auto" : "smooth" });
  };

  useTicker(inView && playing && !hold, (dt) => {
    setT((v) => {
      if (v + dt > HOLD) {
        go(i + 1);
        return 0;
      }
      return v + dt;
    });
  });

  return (
    <section className="stop reel-sec" id="highlights" data-stop aria-labelledby="highlights-h">
      <div className="panel wide reveal" ref={ref} onPointerEnter={(e) => e.pointerType === "mouse" && setHold(true)} onPointerLeave={() => setHold(false)}>
        <header className="ch-head">
          <p className="ch-meta mono">
            <span className="ch-num">Replay</span>
            <span className="ch-kick">The best moments of the lap</span>
          </p>
          <h2 id="highlights-h" tabIndex={-1}>
            The highlight reel
          </h2>
        </header>
        <ul
          className="slides"
          ref={track}
          tabIndex={0}
          aria-label="Project slideshow"
          onScroll={(e) => {
            const el = e.currentTarget;
            const n = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
            if (n !== i) {
              setI(n);
              setT(0);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
              e.preventDefault();
              go(i + (e.key === "ArrowRight" ? 1 : -1), true);
            }
          }}
          onPointerDown={() => setOn(false)}
        >
          {REEL.map((r, k) => (
            <li className="slide" key={r.h} aria-roledescription="slide" aria-label={`${k + 1} of ${REEL.length}`}>
              <div className="pic">
                <Image src={r.img} alt={r.alt} width={1080} height={714} sizes="(max-width: 700px) 100vw, 640px" />
                <span className="frame-no mono" aria-hidden>
                  Frame {String(k + 1).padStart(2, "0")}
                </span>
              </div>
              <div className="txt">
                <h3>{r.h}</h3>
                <p>{r.p}</p>
                <a href={r.href} target="_blank" rel="noreferrer">
                  {r.cta} <span aria-hidden>↗</span>
                </a>
              </div>
            </li>
          ))}
        </ul>
        <div className="reel-ctl">
          <button type="button" onClick={() => go(i - 1, true)}>
            Previous
          </button>
          <button type="button" onClick={() => go(i + 1, true)}>
            Next
          </button>
          <div className="ticks">
            {REEL.map((r, k) => (
              <button key={r.h} type="button" aria-label={`Slide ${k + 1}: ${r.h}`} aria-current={k === i} onClick={() => go(k, true)}>
                <i style={{ transform: `scaleX(${k < i ? 1 : k > i ? 0 : playing ? Math.min(1, t / HOLD) : 1})` }} />
              </button>
            ))}
          </div>
          <span className="count mono">
            {i + 1} / {REEL.length}
          </span>
          <button type="button" onClick={() => { setOn(!on); setT(0); }} disabled={reduced}>
            {playing ? "Pause" : "Play"}
          </button>
        </div>
      </div>
    </section>
  );
}

export function Finish({ here, onAgain }: { here: boolean; onAgain: () => void }) {
  const [stats, setStats] = useState({ time: "0:00.0", top: "0", avg: "0" });
  const [copied, setCopied] = useState("Copy email");
  useEffect(() => {
    if (!here) return;
    const end = lap.finished || performance.now();
    const tr = lap.trace;
    setStats({
      time: lap.started ? fmtLap((end - lap.started) / 1000) : "0:00.0",
      top: String(Math.round(lap.top)),
      avg: tr.length ? String(Math.round(tr.reduce((a, b) => a + b, 0) / tr.length)) : "0",
    });
  }, [here]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PERSON.email);
      setCopied("Copied");
    } catch {
      setCopied("Select the address above");
    }
    setTimeout(() => setCopied("Copy email"), 2200);
  };

  return (
    <section className={`stop finish ${here ? "here" : ""}`} id="finish" data-stop aria-labelledby="finish-h">
      <div className="flag" aria-hidden>
        {[...Array(96)].map((_, k) => (
          <i key={k} style={{ ["--x" as string]: k % 16, ["--y" as string]: Math.floor(k / 16) }} className={((k % 16) + Math.floor(k / 16)) % 2 ? "w" : "b"} />
        ))}
      </div>
      <div className="finish-grid">
        <article className="panel reveal finish-panel">
          <p className="ch-meta mono">
            <span className="ch-num">Chequered flag</span>
          </p>
          <h2 id="finish-h" tabIndex={-1}>
            That&apos;s the lap. Shall we talk?
          </h2>
          <p>I like problems where the answer has to be checked, not just produced. If you have one, write to me.</p>
          <a className="mailto" href={`mailto:${PERSON.email}`}>
            {PERSON.email}
          </a>
          <div className="row">
            <button type="button" className="go" onClick={copy}>
              {copied}
            </button>
            <a className="btn" href={PERSON.linkedin} target="_blank" rel="noreferrer">
              LinkedIn
            </a>
            <a className="btn" href={PERSON.github} target="_blank" rel="noreferrer">
              GitHub
            </a>
          </div>
          <dl className="nums three result">
            <div>
              <dt>your lap time</dt>
              <dd>{stats.time}</dd>
            </div>
            <div>
              <dt>top speed, km/h</dt>
              <dd>{stats.top}</dd>
            </div>
            <div>
              <dt>average, km/h</dt>
              <dd>{stats.avg}</dd>
            </div>
          </dl>
          <p className="soft">Your racing line is lit behind you in red, and your speed is how fast you scrolled.</p>
        </article>
        <div className="credits" aria-label="Credits">
          <div className="roll">
            <p className="mono dim">End credits</p>
            {CREDITS.map((c) => (
              <div key={c.role} className="credit">
                <span className="mono">{c.role}</span>
                {c.names.map((n) => (
                  <strong key={n}>{n}</strong>
                ))}
              </div>
            ))}
            <div className="credit">
              <span className="mono">Thank you for driving</span>
              <strong>See you on the next lap</strong>
            </div>
          </div>
        </div>
      </div>
      <div className="again">
        <button type="button" className="go big" onClick={onAgain}>
          <span aria-hidden>◀◀</span> Rewind and go again
        </button>
        <p className="mono dim">
          © {PERSON.name} · Built from scratch for the 2027 season
        </p>
      </div>
    </section>
  );
}

export function Brief({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="brief" aria-labelledby="brief-h" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div>
        <div className="brief-top">
          <Image src="/portrait.webp" alt={PERSON.name} width={1131} height={1391} sizes="150px" />
          <div>
            <p className="mono dim">The 30-second version</p>
            <h2 id="brief-h">{PERSON.name}</h2>
            <p>B.Tech Computer Science, VIT Vellore, 2024 to 2028, CGPA 8.53.</p>
          </div>
        </div>
        <ul className="points">
          {BRIEF.map((b) => (
            <li key={b.b}>
              <b>{b.b}</b> {b.t}
              {b.b === "Live client work" && (
                <>
                  {" "}
                  <a href="https://drbidhuranjan.netlify.app/" target="_blank" rel="noreferrer">
                    See it live
                  </a>
                </>
              )}
            </li>
          ))}
        </ul>
        <div className="row">
          <a className="btn go" href={`mailto:${PERSON.email}`}>
            {PERSON.email}
          </a>
          <a className="btn" href={PERSON.linkedin} target="_blank" rel="noreferrer">
            LinkedIn
          </a>
          <a className="btn" href={PERSON.github} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <button type="button" onClick={onClose}>
            Back to the track
          </button>
        </div>
        <p className="soft">On a keyboard, keys 1 to 9 jump between turns and 0 returns to the grid.</p>
      </div>
    </dialog>
  );
}
