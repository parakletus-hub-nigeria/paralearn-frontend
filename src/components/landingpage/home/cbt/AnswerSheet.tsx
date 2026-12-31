"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { createSheet, type Area, type SceneName } from "./sheet";

/** Every claim here is true of the shipped product (see CBT_DESIGN_GUIDE.md §4). */
const STOPS: { id: SceneName; title: string; text: string }[] = [
  { id: "laptop", title: "The light goes. The answers stay.", text: "Every answer is saved as it is picked, on the candidate’s computer first and then on ParaLearn." },
  { id: "network", title: "The network drops. The exam carries on.", text: "Answers wait on the computer and go up when the connection returns. The clock comes from the server, so a reload does not reset it." },
  { id: "lock", title: "Leaving the exam is counted.", text: "You set how many tab switches are allowed. At the limit, the paper submits and locks. Questions and options can be shuffled for each candidate." },
  { id: "score", title: "Handed in, and already marked.", text: "Objective questions are marked the moment a candidate submits. Schools on ParaLearn send the scores to their report cards in one click." },
  { id: "hall", title: "You watch every paper from one screen.", text: "See who is writing, who has finished and who keeps leaving. Add five minutes, hand a paper in, or unlock one without leaving your seat." },
];
const ORDER: SceneName[] = ["bulb", ...STOPS.map((s) => s.id)];
const NIGHTS: SceneName[] = ["laptop"];

// Timeline, in screens of scroll.
const START = 0.3;
const CHANGE = 0.75;
const HOLD = 0.95;
const LAP = CHANGE + HOLD;
const SCREENS = 1 + START + STOPS.length * LAP + 0.1;
const arrived = (i: number) => START + (i - 1) * LAP + CHANGE + HOLD * 0.7;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** The first screens of cbt.pln.ng. `code` is what the visitor has typed: the sheet shades it in. */
export default function AnswerSheet({ code, children }: { code: string; children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const words = useRef<(HTMLElement | null)[]>([]);
  const spell = useRef<(code: string) => void>(() => {});
  useEffect(() => { spell.current(code); }, [code]);

  useEffect(() => {
    const rootEl = root.current!, viewEl = view.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sheet = createSheet(canvas.current!, getComputedStyle(viewEl).fontFamily, ORDER, NIGHTS);
    let raf = 0, alive = true, ready = false, shown = NaN, last = 0, H = 1, size = "";

    const measure = () => {
      const W = viewEl.clientWidth;
      H = viewEl.clientHeight;
      const nav = document.querySelector<HTMLElement>("[data-pl-nav]")?.offsetHeight ?? 64;
      const narrow = W < 820 || W / H < 1.05;
      const top = nav + 14, foot = H - 14;
      const areas = words.current.map((el, i): Area => {
        const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = el!;
        // The hero's words sit above its picture on a phone; every other stop's sit below
        if (narrow) return i ? { x: 14, y: top, w: W - 28, h: Math.max(120, y - top - 14) } : { x: 14, y: y + h + 12, w: W - 28, h: Math.max(90, foot - y - h - 12) };
        if (ORDER[i] === "score") return { x: W * 0.05, y: top, w: W * 0.9, h: y - top - 10 };
        const left = x > W / 3 ? 0 : x + w, right = x > W / 3 ? x : W;
        const pad = Math.max(24, W * 0.03);
        return { x: left + pad, y: top + 8, w: right - left - pad * 2, h: foot - top - 8 };
      });
      // Keep each picture's own shape: none of them may spill over the words beside it
      const shape: Partial<Record<SceneName, number>> = { bulb: 1.06, laptop: 1.42, network: 1.06, lock: 1.3 };
      sheet.layout(W, H, areas.map((a, i) => {
        const ratio = shape[ORDER[i]];
        const h = ratio ? Math.min(a.h, a.w / ratio) : ORDER[i] === "score" ? Math.min(a.h, a.w * 0.62) : a.h;
        return { ...a, h, y: a.y + (a.h - h) / 2 };
      }));
    };

    const frame = (now: number) => {
      raf = 0;
      if (!alive || !ready) return;
      let goal = Math.min(SCREENS - 1, Math.max(0, -rootEl.getBoundingClientRect().top / H));
      if (still.matches) goal = goal < START ? 0 : arrived(Math.min(STOPS.length, Math.floor((goal - START) / LAP) + 1));
      const dt = Math.min(64, now - (last || now));
      last = now;
      const gap = goal - shown;
      const settled = still.matches || !(Math.abs(gap) > 0.0006) || Math.abs(gap) > 2;
      shown = settled ? goal : shown + gap * (1 - Math.exp(-dt / 85));

      const lap = Math.floor((shown - START) / LAP);
      const at = shown <= START ? 0 : Math.min(STOPS.length, lap + clamp((shown - START - lap * LAP) / CHANGE));
      const t = shown <= START ? 0 : at >= STOPS.length && lap >= STOPS.length ? 1 : clamp((shown - START - lap * LAP - CHANGE) / (HOLD * 0.8));
      const moving = sheet.draw(at, t, now);
      viewEl.toggleAttribute("data-night", at > 0.1 && at < 1.1);
      words.current.forEach((el, i) => {
        if (!el) return;
        const inn = still.matches || !i ? Number(!i || shown >= START + (i - 1) * LAP + CHANGE * 0.5) : clamp((shown - START - (i - 1) * LAP - CHANGE * 0.5) / 0.2);
        const leave = START + i * LAP + CHANGE * 0.06;
        const out = i === STOPS.length ? 0 : still.matches ? Number(shown > leave) : clamp((shown - leave) / 0.13);
        const seen = inn * (1 - out);
        el.style.opacity = seen.toFixed(3);
        el.style.visibility = seen > 0.01 ? "visible" : "hidden";
      });
      if (!settled || moving) wake(); else last = 0;
    };
    const wake = () => { raf ||= requestAnimationFrame(frame); };
    spell.current = (text) => { if (ready) { sheet.spell(text.trim(), performance.now(), still.matches); wake(); } };

    const watch = new ResizeObserver(() => {
      const next = `${viewEl.clientWidth}x${viewEl.clientHeight}`;
      if (!ready || next === size) return;
      size = next;
      measure();
      wake();
    });
    const pencil = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || still.matches || !ready) return;
      const { left, top } = viewEl.getBoundingClientRect();
      sheet.touch(e.clientX - left, e.clientY - top, performance.now());
      wake();
    };
    document.fonts.load(`800 40px ${getComputedStyle(viewEl).fontFamily}`).catch(() => undefined).then(() => {
      if (!alive) return;
      ready = true;
      size = `${viewEl.clientWidth}x${viewEl.clientHeight}`;
      measure();
      rootEl.dataset.ready = "";
      wake();
    });
    watch.observe(viewEl);
    viewEl.addEventListener("pointermove", pencil);
    window.addEventListener("scroll", wake, { passive: true });
    still.addEventListener("change", wake);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      watch.disconnect();
      viewEl.removeEventListener("pointermove", pencil);
      window.removeEventListener("scroll", wake);
      still.removeEventListener("change", wake);
    };
  }, []);

  return (
    <section ref={root} className="as" style={{ "--screens": SCREENS } as CSSProperties}>
      <span id="hall" className="as-anchor" style={{ "--at": arrived(STOPS.length) } as CSSProperties} />
      <div ref={view} className="as-view">
        <canvas ref={canvas} aria-hidden="true" />
        <div ref={(el) => { words.current[0] = el; }} className="as-words as-first">{children}</div>
        {STOPS.map((s, i) => (
          <div key={s.id} ref={(el) => { words.current[i + 1] = el; }} className="as-words" data-at={s.id}><h2>{s.title}</h2><p>{s.text}</p></div>
        ))}
      </div>
    </section>
  );
}
