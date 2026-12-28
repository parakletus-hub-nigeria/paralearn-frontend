"use client";

import { useEffect, useRef } from "react";

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Slow at both ends, for camera moves tied to the scrollbar. */
export const glide = (t: number) => { const c = clamp01(t); return c * c * (3 - 2 * c); };

/**
 * Drives a sticky scene: calls `draw` with how many screens the visitor has
 * scrolled into it. The value trails the wheel slightly so moves stay smooth.
 * With reduced motion it is called with 0 and `still`, on load and on resize.
 */
export function useZoom<T extends HTMLElement>(draw: (p: number, root: T, still: boolean) => void) {
  const ref = useRef<T>(null);
  const latest = useRef(draw);
  useEffect(() => { latest.current = draw; });

  useEffect(() => {
    const root = ref.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (still.matches) {
      const once = () => latest.current(0, root, true);
      once();
      window.addEventListener("resize", once);
      return () => window.removeEventListener("resize", once);
    }
    let raf = 0, shown = NaN, last = 0;
    const frame = (now: number) => {
      raf = 0;
      const screen = (root.firstElementChild as HTMLElement).clientHeight || 1;
      const max = Math.max(0, root.clientHeight / screen - 1);
      const goal = Math.min(max, Math.max(0, -root.getBoundingClientRect().top / screen));
      const dt = Math.min(64, now - (last || now));
      last = now;
      const gap = goal - shown;
      const settled = !(Math.abs(gap) > 0.0008) || Math.abs(gap) > 2;
      shown = settled ? goal : shown + gap * (1 - Math.exp(-dt / 80));
      latest.current(shown, root, false);
      if (settled) last = 0; else wake();
    };
    const wake = () => { raf ||= requestAnimationFrame(frame); };
    wake();
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
    };
  }, []);
  return ref;
}

// ── Camera over an SVG ──────────────────────────────────────────────────────
export interface Rect { x: number; y: number; w: number; h: number }
export interface Shot { s: number; x: number; y: number }

/** The camera position that puts `art` inside `area`; `cover` fills it edge to edge. */
export function shot(art: Rect, area: Rect, cover = false): Shot {
  const s = (cover ? Math.max : Math.min)(area.w / art.w, area.h / art.h);
  return { s, x: area.x + area.w / 2 - (art.x + art.w / 2) * s, y: area.y + area.h / 2 - (art.y + art.h / 2) * s };
}

/** A straight fly-in from one shot to another at a steady rate of zoom. */
export function between(a: Shot, b: Shot, t: number): Shot {
  if (Math.abs(b.s / a.s - 1) < 0.02) return { s: a.s, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  const s = a.s * (b.s / a.s) ** t;
  const u = (s - a.s) / (b.s - a.s);
  return { s, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}
export const place = ({ s, x, y }: Shot) => `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${s.toFixed(4)})`;
