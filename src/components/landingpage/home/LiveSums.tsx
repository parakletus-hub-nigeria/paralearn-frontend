"use client";

import { useEffect, useState } from "react";
import { CLASS, STUDENTS, SUBJECTS, TOTALS } from "./classData";
import { pen } from "./hands";

/** Fired after each sum so the homepage pile can turn those three marks violet. */
export const SUM_EVENT = "pl-sum";
export interface SumDetail { s: number; j: number }

const DONE = 4;
const PAUSES = [180, 240, 240, 300, 850];

/**
 * ParaLearn adding up the sample class while you read: one subject at a time,
 * down the register, the way a teacher would. Click to pause.
 */
export default function LiveSums() {
  const [at, setAt] = useState({ sum: 0, phase: DONE });
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const nav = document.querySelector<HTMLElement>("[data-pl-nav]");
    let timer = 0;
    const tick = () => {
      // Wait while the tab is hidden or the homepage story has the header
      if (document.hidden || nav?.dataset.story !== undefined) timer = window.setTimeout(tick, 400);
      else setAt(({ sum, phase }) => (phase === DONE ? { sum: (sum + 1) % TOTALS, phase: 0 } : { sum, phase: phase + 1 }));
    };
    timer = window.setTimeout(tick, PAUSES[at.phase]);
    return () => window.clearTimeout(timer);
  }, [at, paused]);

  const s = at.sum % STUDENTS;
  const j = Math.floor(at.sum / STUDENTS);

  useEffect(() => {
    if (at.phase === DONE) window.dispatchEvent(new CustomEvent<SumDetail>(SUM_EVENT, { detail: { s, j } }));
  }, [at.phase, s, j]);

  const { name, scores, totals } = CLASS[s];
  return (
    <button type="button" className="pl-sums" onClick={() => setPaused(!paused)} aria-label={paused ? "Resume the live sums" : "Pause the live sums"} data-paused={paused ? "" : undefined}>
      <span className="pl-sums-who" key={at.sum}><b>{name}</b>{SUBJECTS[j][0]}</span>
      <span className={`pl-sums-do ${pen.className}`}>
        {scores[j].map((v, k) => (
          <i key={k} data-on={at.phase > k ? "" : undefined}>{k ? `+ ${v}` : v}</i>
        ))}
        <strong data-on={at.phase === DONE ? "" : undefined}>= {totals[j]}</strong>
      </span>
    </button>
  );
}
