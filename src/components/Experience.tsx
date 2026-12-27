"use client";

import dynamic from "next/dynamic";
import Lenis from "lenis";
import { useCallback, useEffect, useRef, useState } from "react";
import { CHAPTERS } from "@/data/content";
import { STOPS, clamp } from "@/lib/laps";
import { emitRig, lap, resetLap, rig } from "@/lib/rig";
import { fmtLap } from "@/lib/hooks";
import Intro, { type IntroMode } from "./Intro";
import Hud, { type Stop } from "./Hud";
import Cuts, { type Cut } from "./Cuts";
import Chapter from "./Chapter";
import { Brief, Finish, Hero, Pit, Reel } from "./Sections";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STOP_LIST: Stop[] = [
  { id: "start", turn: "GRID", title: "Shashwat Karn", label: "Start line" },
  ...CHAPTERS.map((c, i) => ({ id: c.id, turn: c.turn, title: c.title, label: `Turn ${i + 1} of ${CHAPTERS.length}` })),
  { id: "pit-lane", turn: "PIT", title: "In the pits", label: "Pit lane" },
  { id: "highlights", turn: "REPLAY", title: "The highlight reel", label: "Replay" },
  { id: "finish", turn: "FLAG", title: "Shall we talk?", label: "Chequered flag" },
];
const LAST = STOP_LIST.length - 1;
const smooth = (x: number) => x * x * (3 - 2 * x);

export default function Experience() {
  const [intro, setIntro] = useState<IntroMode | "pending" | null>("pending");
  const [live, setLive] = useState(false);
  const [gl, setGl] = useState<boolean | null>(null);
  const [active, setActive] = useState(0);
  const [cut, setCut] = useState<Cut>(null);
  const [brief, setBrief] = useState(false);
  const [reduced, setReduced] = useState(false);
  const lenis = useRef<Lenis | null>(null);
  const anchors = useRef<number[]>([]);
  const busy = useRef(false);
  const activeRef = useRef(0);
  const liveRef = useRef(false);
  const cutKey = useRef(0);
  const timers = useRef<number[]>([]);
  const later = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));

  /* first visit gets the full titles; a return visit in the same session gets a quick fade */
  useEffect(() => {
    const r = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduced(r);
    rig.reduced = r;
    let ok = false;
    try {
      const c = document.createElement("canvas");
      ok = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      ok = false;
    }
    setGl(ok);
    document.documentElement.classList.toggle("nogl", !ok);
    let seen = false;
    try {
      seen = sessionStorage.getItem("sk-lap") === "1";
    } catch {}
    const deep = location.hash && location.hash !== "#start";
    setIntro(r || deep ? null : seen ? "cold" : "full");
    if (r || deep) {
      setLive(true);
      liveRef.current = true;
      resetLap();
    }
    return () => timers.current.forEach(clearTimeout);
  }, []);

  const startLive = useCallback(() => {
    setIntro(null);
    setLive(true);
    liveRef.current = true;
    resetLap();
    rig.boost = 1;
    try {
      sessionStorage.setItem("sk-lap", "1");
    } catch {}
  }, []);

  /* where each section sits in the scroll, so the camera reaches its turn as the section centres */
  const measure = useCallback(() => {
    const els = [...document.querySelectorAll<HTMLElement>("[data-stop]")];
    const max = document.documentElement.scrollHeight - innerHeight;
    let prev = -1;
    anchors.current = els.map((el, i) => {
      let a = i === 0 ? 0 : i === els.length - 1 ? max : el.offsetTop + el.offsetHeight / 2 - innerHeight / 2;
      a = Math.max(prev + 1, Math.min(max, a));
      prev = a;
      return a;
    });
  }, []);

  const showTag = useCallback((i: number) => {
    if (busy.current || !liveRef.current || rig.reduced) return;
    const split = lap.started ? `+${fmtLap((performance.now() - lap.started) / 1000)}` : "";
    setCut({ kind: "tag", i, key: ++cutKey.current, split });
    document.documentElement.classList.remove("pulse");
    void document.documentElement.offsetWidth;
    document.documentElement.classList.add("pulse");
  }, []);

  /* the scroll engine: scroll position drives the camera along the lap */
  useEffect(() => {
    const r = rig.reduced;
    const l = r ? null : new Lenis({ lerp: 0.11, smoothWheel: true, wheelMultiplier: 0.9, touchMultiplier: 1.4 });
    lenis.current = l;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    let lastY = scrollY;
    let lastT = performance.now();
    let lastSample = 0;
    let raf = 0;

    const frame = (now: number) => {
      l?.raf(now);
      const y = l ? l.animatedScroll : scrollY;
      const dt = Math.max(1, now - lastT) / 1000;
      const v = Math.abs(y - lastY) / dt;
      lastY = y;
      lastT = now;
      const target = Math.min(340, v * 0.11);
      rig.speed += (target - rig.speed) * (target > rig.speed ? 0.25 : 0.06);
      if (rig.speed < 0.5) rig.speed = 0;

      const A = anchors.current;
      if (A.length > 1) {
        let i = 0;
        while (i < A.length - 2 && y >= A[i + 1]) i++;
        const f = clamp((y - A[i]) / Math.max(1, A[i + 1] - A[i]));
        rig.t = STOPS[i] + (STOPS[i + 1] - STOPS[i]) * smooth(f);
        const dw = (k: number) => (k >= 1 && k <= LAST - 1 ? 1 : 0);
        const w = (x: number) => 1 - smooth(clamp(x / 0.32));
        rig.dwell = f < 0.5 ? dw(i) * w(f) : dw(i + 1) * w(1 - f);
        rig.crane = i >= LAST - 1 ? smooth(f) : 0;
        const a = f < 0.5 ? i : i + 1;
        if (a !== activeRef.current) {
          activeRef.current = a;
          rig.active = a;
          setActive(a);
          if (a === LAST && !lap.finished && lap.started) lap.finished = performance.now();
          if (a > 0) showTag(a);
          emitRig();
        }
      }
      if (liveRef.current && !rig.rewind && rig.speed > 3 && now - lastSample > 125) {
        lastSample = now;
        if (!lap.finished) {
          lap.trace.push(rig.speed);
          if (lap.trace.length > 2000) lap.trace.shift();
          lap.top = Math.max(lap.top, rig.speed);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      l?.destroy();
      lenis.current = null;
    };
  }, [measure, showTag]);

  /* while the titles run, the page holds still */
  useEffect(() => {
    const hold = intro !== null;
    if (hold) lenis.current?.stop();
    else lenis.current?.start();
    document.documentElement.classList.toggle("held", hold);
  }, [intro]);

  const focusStop = (i: number) => {
    const h = document.querySelector<HTMLElement>(`#${STOP_LIST[i].id} [tabindex="-1"]`);
    h?.focus({ preventScroll: true });
  };

  /* jumping to a turn: angled panels close over the frame, the camera cuts, the panels open */
  const jump = useCallback((i: number) => {
    if (busy.current) return;
    measure();
    const y = anchors.current[i] ?? 0;
    if (rig.reduced) {
      window.scrollTo({ top: y, behavior: "auto" });
      focusStop(i);
      return;
    }
    busy.current = true;
    setCut({ kind: "wipe", i, key: ++cutKey.current });
    later(480, () => {
      if (lenis.current) lenis.current.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo({ top: y, behavior: "auto" });
      rig.boost = 1;
    });
    later(1250, () => {
      busy.current = false;
      setCut(null);
      focusStop(i);
    });
  }, [measure]); // eslint-disable-line react-hooks/exhaustive-deps

  /* the ending: rewind the tape back to the grid and run the lights again */
  const again = useCallback(() => {
    if (busy.current) return;
    if (rig.reduced) {
      window.scrollTo({ top: 0, behavior: "auto" });
      resetLap();
      focusStop(0);
      return;
    }
    busy.current = true;
    rig.rewind = 1;
    setCut({ kind: "rewind", key: ++cutKey.current });
    const done = () => {
      rig.rewind = 0;
      busy.current = false;
      setCut(null);
      setIntro("short");
    };
    if (lenis.current) lenis.current.scrollTo(0, { duration: 2.6, easing: (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2), force: true, lock: true, onComplete: done });
    else {
      window.scrollTo({ top: 0, behavior: "smooth" });
      later(1800, done);
    }
  }, []);

  /* keys 1 to 9 jump between turns, 0 returns to the grid */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (brief || intro || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (/^[0-9]$/.test(e.key)) {
        const n = +e.key;
        jump(n === 9 ? LAST : n);
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [brief, intro, jump]);

  useEffect(() => {
    const els = document.querySelectorAll(".reveal");
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add("in")), { rootMargin: "0px 0px -12% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className={`site ${live ? "is-live" : "is-held"} ${reduced ? "calm" : ""} ${active === 0 || active >= LAST - 1 ? "hud-off" : ""}`}>
      {gl && <Scene />}
      <div className="veil" aria-hidden />
      <div className="grain" aria-hidden />
      <div className="letterbox" aria-hidden>
        <i />
        <i />
      </div>

      <a className="skip-link" href="#real-lap">
        Skip to the projects
      </a>
      <Hud stops={STOP_LIST} active={active} onJump={jump} onBrief={() => setBrief(true)} live={live} />

      <main>
        <Hero onStart={() => jump(1)} onBrief={() => setBrief(true)} />
        {CHAPTERS.map((c, i) => (
          <Chapter key={c.id} c={c} index={i + 1} total={CHAPTERS.length} />
        ))}
        <Pit />
        <Reel />
        <Finish here={active === LAST} onAgain={again} />
      </main>

      <Cuts cut={cut} stops={STOP_LIST} />
      <Brief open={brief} onClose={() => setBrief(false)} />
      {intro === "pending" ? <div className="intro is-pending" aria-hidden /> : intro && <Intro mode={intro} onDone={startLive} />}
      <noscript>
        <style>{".intro{display:none!important}.reveal{opacity:1!important;transform:none!important}"}</style>
      </noscript>
    </div>
  );
}
