"use client";

import { useEffect, useRef, useState } from "react";

const BEAT = 100;

/**
 * A scene that plays itself once when it scrolls into view. Everything it shows
 * is a function of `t` (beats of a tenth of a second), so it can pause anywhere.
 * It starts on its finished frame: that is what people see without JavaScript
 * or with reduced motion.
 */
export function useScene<T extends HTMLElement>(end: number) {
  const ref = useRef<T>(null);
  const [t, setT] = useState(end);
  const [playing, setPlaying] = useState(false);
  const [inView, setInView] = useState(false);
  const done = t >= end;

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let begun = still;
    if (!still) setT(0);
    const seen = new IntersectionObserver(([e]) => {
      setInView(e.isIntersecting);
      if (e.isIntersecting && !begun) {
        begun = true;
        setPlaying(true);
      }
    }, { rootMargin: "-22% 0px" });
    seen.observe(ref.current!);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !inView || done) return;
    const id = setInterval(() => setT((v) => Math.min(end, v + 1)), BEAT);
    return () => clearInterval(id);
  }, [playing, inView, done, end]);

  const toggle = () => {
    if (done) { setT(0); setPlaying(true); }
    else setPlaying(!playing);
  };
  return { ref, t, toggle, label: done ? "Play again" : playing ? "Pause" : "Play" };
}

/** How far through [from, to] the scene is, 0 to 1. */
export const span = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
