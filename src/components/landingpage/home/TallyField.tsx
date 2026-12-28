"use client";

import { useEffect, useRef, useState } from "react";
import { TOTALS, seeded } from "./classData";

interface Stroke { x1: number; y1: number; x2: number; y2: number; red: boolean; gone: number }

/**
 * 540 tally strokes, one per total somebody adds by hand for one class. The
 * pointer rubs them out; the button does it for touch and keyboard.
 */
export default function TallyField({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const wipe = useRef<() => void>(() => {});
  const [left, setLeft] = useState(TOTALS);

  useEffect(() => {
    const el = box.current!;
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let strokes: Stroke[] = [];
    let raf = 0;
    let start = 0;
    let size = "";
    let W = 0;
    let H = 0;

    const build = () => {
      W = el.clientWidth;
      H = el.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = W * dpr;
      cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const frame = el.getBoundingClientRect();
      const avoid = [...el.querySelectorAll<HTMLElement>("[data-pl-clear]")].flatMap((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return [...range.getClientRects()].map((r) => ({ x: r.left - frame.left, y: r.top - frame.top, w: r.width, h: r.height }));
      });
      const groups = TOTALS / 5;
      let gw = Math.sqrt((W * H) / groups) * 1.1;
      let spots: [number, number][] = [];
      for (; gw > 14; gw *= 0.97) {
        const gh = gw * 0.86;
        const cols = Math.floor((W - gw * 0.3) / gw);
        const pad = (W - cols * gw) / 2;
        spots = [];
        for (let y = gh * 0.16; y + gh * 0.8 < H; y += gh) {
          for (let c = 0; c < cols; c++) {
            const x = pad + c * gw;
            if (avoid.every((b) => x + gw * 0.86 < b.x - 8 || x > b.x + b.w + 14 || y + gh * 0.76 < b.y || y > b.y + b.h)) spots.push([x, y]);
          }
        }
        if (spots.length >= groups) break;
      }
      const rand = seeded(540);
      const j = (n: number) => (rand() - 0.5) * n;
      const h = gw * 0.62;
      strokes = spots.slice(0, groups).flatMap(([x, y]) => {
        const s: Stroke[] = [0, 1, 2, 3].map((i) => {
          const sx = x + gw * (0.14 + i * 0.17);
          return { x1: sx + j(gw * 0.06), y1: y + j(gw * 0.08) + 3, x2: sx + j(gw * 0.08), y2: y + h + j(gw * 0.08), red: false, gone: 0 };
        });
        s.push({ x1: x + j(4), y1: y + h * 0.82, x2: x + gw * 0.8 + j(4), y2: y + h * 0.16, red: true, gone: 0 });
        return s;
      });
      setLeft(strokes.length);
    };

    const paint = (now: number) => {
      raf = 0;
      if (!start) start = now;
      const drawn = still ? 1 : Math.min(1, (now - start) / 2200);
      const upto = strokes.length * (1 - (1 - drawn) ** 2);
      let busy = drawn < 1;
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(2, Math.min(4, W / 420));
      strokes.forEach((s, i) => {
        if (i > upto) return;
        const age = s.gone ? (still ? 1 : Math.min(1, Math.max(0, (now - s.gone) / 420))) : 0;
        if (age >= 1) return;
        if (s.gone) busy = true;
        const t = Math.min(1, upto - i);
        ctx.globalAlpha = 1 - age;
        ctx.strokeStyle = s.red ? "#cf1f30" : "#2546c8";
        const slip = age * age * 26;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1 + slip);
        ctx.lineTo(s.x1 + (s.x2 - s.x1) * t, s.y1 + (s.y2 - s.y1) * t + slip);
        ctx.stroke();
      });
      if (busy) wake();
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(paint); };

    let px = 0;
    let py = 0;
    let has = false;
    const rub = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (!has) { px = x; py = y; has = true; }
      // Sweep from the last position so a fast hand leaves no gaps
      const dx = x - px;
      const dy = y - py;
      const len = dx * dx + dy * dy || 1;
      let hit = 0;
      for (const s of strokes) {
        if (s.gone) continue;
        const mx = (s.x1 + s.x2) / 2;
        const my = (s.y1 + s.y2) / 2;
        const t = Math.min(1, Math.max(0, ((mx - px) * dx + (my - py) * dy) / len));
        if (Math.hypot(mx - px - dx * t, my - py - dy * t) < 40) { s.gone = performance.now(); hit++; }
      }
      px = x;
      py = y;
      if (hit) { setLeft(strokes.filter((s) => !s.gone).length); wake(); }
    };
    const out = () => { has = false; };

    wipe.current = () => {
      const now = performance.now();
      if (strokes.some((s) => !s.gone)) strokes.forEach((s) => { if (!s.gone) s.gone = now + (s.x1 / W) * 700; });
      else { strokes.forEach((s) => { s.gone = 0; }); start = 0; }
      setLeft(strokes.filter((s) => !s.gone).length);
      wake();
    };

    const observer = new ResizeObserver(() => {
      const next = `${el.clientWidth}x${el.clientHeight}`;
      if (next === size) return;
      size = next;
      build();
      wake();
    });
    document.fonts.ready.then(() => observer.observe(el));
    el.addEventListener("pointermove", rub, { passive: true });
    el.addEventListener("pointerleave", out);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      el.removeEventListener("pointermove", rub);
      el.removeEventListener("pointerleave", out);
    };
  }, []);

  return (
    <section className="pl-tallies">
      <div ref={box} className="pl-tally-box">
        <canvas ref={canvas} aria-hidden="true" />
        {children}
      </div>
      <div className="pl-tally-foot">
        <p>
          Each stroke is one total added up by hand, for one class, in one term. <b>{left === 0 ? "All gone. That is the idea." : `${left} left.`}</b>
        </p>
        <button type="button" className="pl-button" onClick={() => wipe.current()}>{left === 0 ? "Bring them back" : "Rub them out"}</button>
      </div>
    </section>
  );
}
