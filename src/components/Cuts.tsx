"use client";

import { Fragment } from "react";
import type { Stop } from "./Hud";

/* Scene changes, styled like a race broadcast.
   tag: a lower third when a new turn comes on screen.
   wipe: a full cover of angled panels when you jump to a turn.
   rewind: tape-style rewind back to the grid. */
export type Cut =
  | { kind: "tag"; i: number; key: number; split: string }
  | { kind: "wipe"; i: number; key: number }
  | { kind: "rewind"; key: number }
  | null;

export default function Cuts({ cut, stops }: { cut: Cut; stops: Stop[] }) {
  if (!cut) return null;
  if (cut.kind === "tag") {
    const s = stops[cut.i];
    return (
      <Fragment key={cut.key}>
      <div className="cut-tag" aria-hidden>
        <div className="ct-turn">{s.turn}</div>
        <div className="ct-body">
          <span className="mono">{s.label}</span>
          <strong>{s.title}</strong>
        </div>
        <div className="ct-split mono">{cut.split}</div>
      </div>
      <i className="ct-scan" aria-hidden />
      </Fragment>
    );
  }
  if (cut.kind === "wipe") {
    const s = stops[cut.i];
    return (
      <div className="cut-wipe" key={cut.key} aria-hidden>
        <i className="w1" />
        <i className="w2" />
        <i className="w3" />
        <div className="cw-card">
          <span className="mono">{cut.i === 0 ? "Back to the grid" : cut.i === stops.length - 1 ? "Final corner" : "Cutting to"}</span>
          <strong>
            <em>{s.turn}</em> {s.title}
          </strong>
        </div>
      </div>
    );
  }
  return (
    <div className="cut-rewind" key={cut.key} aria-hidden>
      <div className="rw-label mono">
        <span className="rw-icon">◀◀</span> Rewind
      </div>
      <div className="rw-lines" />
    </div>
  );
}
