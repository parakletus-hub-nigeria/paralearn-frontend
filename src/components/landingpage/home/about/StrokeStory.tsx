"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { clamp, followScroll } from "../followScroll";
import { SCENES, createStrokes, type Box } from "./strokes";

const START = 0.25, TURN = 0.8, HOLD = 0.6, LAP = TURN + HOLD; // in screens of scroll
const SCREENS = START + (SCENES - 1) * LAP + 1;
const arrived = (i: number) => (i ? START + (i - 1) * LAP + TURN : 0);
const INK = "#1b1430", SHEET = "#fdfcff";

/** One paragraph of the story for every picture the strokes make. */
export default function StrokeStory() {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const words = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const rootEl = root.current!, viewEl = view.current!;
    let alive = true, stop = () => {};
    document.fonts.ready.then(() => {
      if (!alive) return;
      const strokes = createStrokes(canvas.current!);
      const mouse = { x: 0, y: 0, on: 0, goal: 0 };
      const play = followScroll(rootEl, viewEl, {
        max: SCREENS - 1,
        rest: (p) => arrived(p < START ? 0 : Math.min(SCENES - 1, 1 + Math.floor((p - START) / LAP))),
        resize() {
          const W = viewEl.clientWidth, H = viewEl.clientHeight;
          const top = document.querySelector<HTMLElement>("[data-pl-nav]")?.offsetHeight ?? 64;
          const narrow = W < 820 || W / H < 1.05;
          const own = viewEl.getBoundingClientRect();
          const keep = words.current.map((el): Box => {
            const shift = el!.style.transform; // measure where the words rest, not where they are mid-move
            el!.style.transform = "none";
            const r = el!.getBoundingClientRect();
            el!.style.transform = shift;
            return { x: r.left - own.left - 18, y: r.top - own.top - 18, w: r.width + 36, h: r.height + 36 };
          });
          const art = keep.map((k): Box => narrow
            ? { x: 0, y: top, w: W, h: Math.max(60, k.y - top) }
            : k.x > W / 3 ? { x: 0, y: top, w: k.x, h: H - top } : { x: k.x + k.w, y: top, w: W - k.x - k.w, h: H - top });
          strokes.layout(W, H, top, keep, art);
        },
        draw(p, _now, still) {
          const lap = Math.max(0, Math.floor((p - START) / LAP));
          const step = p <= START ? 0 : Math.min(SCENES - 1, lap + clamp((p - START - lap * LAP) / TURN));
          const ease = still ? 1 : 0.16;
          mouse.on += ((still ? 0 : mouse.goal) - mouse.on) * ease;
          if (Math.abs(mouse.goal - mouse.on) < 0.01) mouse.on = still ? 0 : mouse.goal;
          strokes.draw(step, still ? 0.35 : p * 0.5, mouse);
          words.current.forEach((el, i) => {
            if (!el) return;
            const inn = i ? clamp((p - arrived(i) + 0.3) / 0.24) : 1;
            const out = i === SCENES - 1 ? 0 : clamp((p - (i ? arrived(i) + HOLD : START)) / 0.2);
            const seen = still ? Number(inn === 1 && out === 0) : inn * (1 - out);
            el.style.opacity = seen.toFixed(3);
            el.toggleAttribute("data-off", seen < 0.5);
            el.style.transform = `translate3d(0, ${((1 - inn) ** 3 * 40 - out * 26).toFixed(1)}px, 0)`;
          });
          return !still && mouse.on !== mouse.goal;
        },
      });
      const move = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        const r = viewEl.getBoundingClientRect();
        mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.goal = 1;
        play.wake();
      };
      const leave = () => { mouse.goal = 0; play.wake(); };
      viewEl.addEventListener("pointermove", move, { passive: true });
      viewEl.addEventListener("pointerleave", leave);
      stop = () => { play.stop(); viewEl.removeEventListener("pointermove", move); viewEl.removeEventListener("pointerleave", leave); };
      rootEl.dataset.ready = "";
    });
    return () => { alive = false; stop(); };
  }, []);

  const part = (i: number, colour: string, side?: "right" | "top" | "mid") => ({
    ref: (el: HTMLElement | null) => { words.current[i] = el; }, className: `ab-words ab-${i}`, "data-side": side, style: { color: colour },
  });

  return (
    <div ref={root} className="ab" style={{ "--screens": SCREENS } as React.CSSProperties}>
      <div ref={view} className="ab-view">
        <canvas ref={canvas} aria-hidden="true" />
        <section {...part(0, INK)}>
          <h1>Education should be about teaching, not tallying.</h1>
          <p>Each stroke here is one total that somebody adds up by hand. There are <b>540</b>, for one class, in one term.</p>
        </section>
        <section {...part(1, SHEET, "right")}>
          <h2>We kept seeing the same last week of term.</h2>
          <p>Good schools. Principals with real plans for them, teachers who care about the children in front of them. And all of them stuck in the staff room, adding up scores, checking each other’s adding, and racing the closing date.</p>
        </section>
        <section {...part(2, SHEET, "mid")}>
          <h2>None of that is teaching.</h2>
          <p>So we built ParaLearn to do the adding, keep the records safe and get the report cards out. The office gets its peace back, and teachers get their weekends.</p>
        </section>
        <section {...part(3, SHEET, "right")}>
          <h2>A grade is a promise.</h2>
          <p>It says a student earned it. An adding mistake breaks that promise as surely as cheating does, so we guard against both.</p>
        </section>
        <section {...part(4, INK, "top")}>
          <h2>No manual.</h2>
          <p>If a teacher needs instructions to use a screen, the screen is wrong and we fix it.</p>
        </section>
        <section {...part(5, SHEET, "right")}>
          <h2>Nobody waits to be told.</h2>
          <p>As soon as a school publishes a result, the student and the parent can open it.</p>
        </section>
        <section {...part(6, SHEET, "top")} onFocus={() => {
          if (words.current[6]!.hasAttribute("data-off")) window.scrollTo({ top: window.scrollY + root.current!.getBoundingClientRect().top + SCREENS * view.current!.clientHeight });
        }}>
          <h2>We work from Port Harcourt, the Garden City.</h2>
          <p>We build for schools like the ones around us. If yours is one of them, come and say hello.</p>
          <div className="ab-go">
            <Link href="/contact" className="pl-button">Write to us</Link>
            <Link href="/auth/signup" className="pl-link">Register your school</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
