"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { biro, marker, pen } from "./hands";
import { AMINA, CLASS, MARKS, SLIP, STUDENTS, SUBJECTS, TOTALS, aminaPosition, ordinal } from "./classData";
import { SUM_EVENT, type SumDetail } from "./LiveSums";
import { SCENES, STAGE_SCREENS, createStage, type Box } from "./stage";

const right = ordinal(aminaPosition(CLASS[AMINA].totals[0]));
const wrong = ordinal(aminaPosition(SLIP));
const n = (v: number) => v.toLocaleString("en-NG");

/** [appears, gone] in screens of scroll; see the timeline in stage.ts */
const captions: { at: [number, number]; ink?: boolean; title: string; text: string }[] = [
  {
    at: [1.35, 2.2], ink: true,
    title: "Three scores, one total.",
    text: `First test, second test, exam. Somebody adds them up with a biro, then does it ${n(TOTALS - 1)} more times for the rest of the class.`,
  },
  {
    at: [2.3, 2.95], ink: true,
    title: `Then 83 is copied as ${SLIP}.`,
    text: `Amina drops from ${right} to ${wrong}. Nobody sees it until a parent comes to the school with the exam script.`,
  },
  {
    at: [4.08, 4.56],
    title: "With ParaLearn, each score is typed once.",
    text: "Every teacher enters their own subject. The pile becomes the class broadsheet as they go.",
  },
  {
    at: [4.62, 5.25],
    title: "The adding is done for you.",
    text: `${n(MARKS)} scores become ${n(TOTALS)} totals. Nothing is copied from one sheet to another, so nothing is copied wrong.`,
  },
  {
    at: [5.37, 6.02],
    title: "So is the ranking.",
    text: `Averages and positions for all ${STUDENTS} students. Amina is back at ${right}.`,
  },
  {
    at: [6.2, 7.1],
    title: "The row becomes a report card.",
    text: "Totals, grades, position and comments, laid out in your school’s own design. That is the same 83, all the way from the exam script.",
  },
  {
    at: [7.32, 99],
    title: `${STUDENTS} report cards. One approval.`,
    text: "Check them, approve them, print them. Students can open theirs on the school’s portal once you publish.",
  },
];

/** The running count in the header, so you always know what the pile has become. */
function tallyAt(p: number): string {
  if (p < 1.72) return `${n(MARKS)} marks to add up`;
  if (p < 2.55) return `1 total done, ${n(TOTALS - 1)} to go`;
  if (p < 3.38) return "1 mistake, not yet noticed";
  if (p < 4.6) return `${n(Math.min(MARKS, Math.round((MARKS * (p - 3.38)) / 0.95)))} of ${n(MARKS)} scores in`;
  if (p < 5.4) return `${n(TOTALS)} totals, no adding`;
  if (p < 6.15) return `${STUDENTS} positions`;
  if (p < 7.3) return "1 report card";
  return `${STUDENTS} report cards`;
}

/** Where "Watch it get done" stops, with time to read each caption. */
const STOPS = [2.1, 2.8, 4.42, 5.1, 5.88, 6.96, 8.05];

const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

export default function MarksStory() {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const steps = useRef<(HTMLDivElement | null)[]>([]);

  const stopPlay = useRef<() => void>(() => {});

  /** Scroll through the story on its own. Any touch, wheel or key takes over. */
  const play = () => {
    stopPlay.current();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = window.scrollY + root.current!.getBoundingClientRect().top;
    const screen = view.current!.clientHeight;
    const takeover = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    let raf = 0;
    let leg = 0;
    let from = (window.scrollY - top) / screen;
    let began = 0;
    const stop = () => {
      cancelAnimationFrame(raf);
      takeover.forEach((t) => window.removeEventListener(t, stop));
    };
    const run = (now: number) => {
      began ||= now;
      const to = STOPS[leg];
      const move = still ? 1 : 900 + (to - from) * 750;
      const t = Math.min(1, (now - began) / move);
      const eased = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
      if (t < 1 || now - began < move + 60) window.scrollTo({ top: top + (from + (to - from) * eased) * screen, behavior: "instant" });
      if (now - began > move + 2300) {
        from = to;
        began = now;
        if (++leg === STOPS.length) return stop();
      }
      raf = requestAnimationFrame(run);
    };
    stopPlay.current = stop;
    takeover.forEach((t) => window.addEventListener(t, stop, { passive: true }));
    raf = requestAnimationFrame(run);
  };

  useEffect(() => {
    const rootEl = root.current!;
    const viewEl = view.current!;
    const heroEl = hero.current!;
    const countEl = count.current!;
    const tallyEl = document.querySelector<HTMLElement>("[data-pl-tally]");
    const navEl = document.querySelector<HTMLElement>("[data-pl-nav]");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hands = [biro, marker, pen].map((f) => f.style.fontFamily);
    const stage = createStage(canvas.current!, hands, getComputedStyle(document.body).fontFamily);

    let raf = 0;
    let alive = true;
    let ready = false;
    let H = 1;
    let shown = -1;
    let introAt = 0;
    let introDone = false;
    let last = 0;
    let popUntil = 0;
    let painted = false; // the canvas already shows the settled pile
    let sharpness = 2;
    let slow = 0;
    let idle = 0;
    const hand = { x: -999, y: -999, tx: -999, ty: -999, force: 0, on: false };

    // Set through the text node: replacing an element's children restyles the page
    const setText = (el: HTMLElement, text: string) => {
      const node = el.firstChild ?? el.appendChild(document.createTextNode(""));
      if (node.nodeValue !== text) node.nodeValue = text;
    };
    const target = () => Math.min(STAGE_SCREENS, Math.max(0, -rootEl.getBoundingClientRect().top / H));

    // Later scenes need more sprites; make them while nothing else is happening
    const whenIdle = window.requestIdleCallback ?? ((fn: () => void) => window.setTimeout(fn, 60));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    const prepare = () => {
      cancelIdle(idle);
      idle = whenIdle(() => { if (alive && (raf || stage.prepare())) prepare(); });
    };

    const measure = () => {
      const box = viewEl.getBoundingClientRect();
      H = box.height;
      const nav = document.querySelector<HTMLElement>("[data-pl-nav]")?.offsetHeight ?? 64;
      // One box per line of text, so marks crowd right up to the ragged edge
      const avoid: Box[] = [];
      const old = heroEl.style.transform;
      heroEl.style.transform = "none";
      heroEl.querySelectorAll<HTMLElement>("[data-pl-clear]").forEach((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const rects = el.dataset.plClear === "box" ? [el.getBoundingClientRect()] : [...range.getClientRects()];
        for (const r of rects) avoid.push({ x: r.left - box.left - 6, y: r.top - box.top + r.height * 0.06, w: r.width + 12, h: r.height * 0.9 });
      });
      heroEl.style.transform = old;
      stage.layout(box.width, box.height, nav, avoid, sharpness);
      painted = false;
      prepare();
    };

    const frame = (now: number) => {
      raf = 0;
      if (!alive || !ready) return;
      const dt = Math.min(64, now - (last || now));
      last = now;

      const box = rootEl.getBoundingClientRect();
      let goal = Math.min(STAGE_SCREENS, Math.max(0, -box.top / H));
      if (still.matches) goal = SCENES.reduce((a, b) => (Math.abs(b - goal) < Math.abs(a - goal) ? b : a));
      const gap = goal - shown;
      const settled = still.matches || shown < 0 || Math.abs(gap) > 2.5 || Math.abs(gap) < 0.0006;
      shown = settled ? goal : shown + gap * (1 - Math.exp(-dt / 90));

      if (!introAt) introAt = now;
      const intro = still.matches || introDone || shown > 0.6 ? 1 : ease((now - introAt) / 2100);
      // The headline counts up as the marks land, in a box that never changes width
      if (intro < 1) {
        if (!countEl.style.width) countEl.style.width = `${countEl.offsetWidth}px`;
        setText(countEl, n(Math.round(MARKS * intro)));
      } else if (!introDone) {
        introDone = true;
        setText(countEl, n(MARKS));
        countEl.style.width = "";
      }
      if (tallyEl) setText(tallyEl, tallyAt(shown));
      // The header shows the story's count while the story is on screen
      if (navEl) {
        if (shown > 0.9 && box.bottom > H * 0.5) navEl.dataset.story = "";
        else delete navEl.dataset.story;
      }

      const follow = 1 - Math.exp(-dt / 70);
      hand.x += (hand.tx - hand.x) * follow;
      hand.y += (hand.ty - hand.y) * follow;
      const force = hand.on && shown < 0.5 && !still.matches ? 1 : 0;
      hand.force += (force - hand.force) * follow;
      if (hand.force < 0.004) hand.force = 0;

      // Between scrolls only the marks being added up change
      const resting = settled && introDone && hand.force === 0 && shown < 0.4;
      if (resting && painted) stage.drawPops(shown, now);
      else stage.draw(shown, intro, hand, now, !settled);
      painted = resting;

      // A device that cannot keep up gets a coarser canvas, swapped in at rest
      if (!settled) slow = dt > 36 ? slow + 1 : Math.max(0, slow - 0.5);
      else if (slow > 12 && Math.min(sharpness, window.devicePixelRatio) > 1.4) {
        sharpness = 1.4;
        slow = 0;
        measure();
        stage.draw(shown, intro, hand, now, false);
      }

      const leave = Math.min(1, Math.max(0, (shown - 0.18) / 0.42));
      heroEl.style.opacity = String(1 - leave);
      heroEl.style.transform = `translate3d(0, ${-leave * leave * 90}px, 0)`;
      heroEl.style.pointerEvents = leave > 0.6 ? "none" : "";
      steps.current.forEach((el, i) => {
        if (!el) return;
        const [a, b] = captions[i].at;
        const inn = still.matches ? Number(shown >= a) : ease((shown - a) / 0.2);
        const out = still.matches ? Number(shown > b) : Math.min(1, Math.max(0, (shown - b + 0.1) / 0.1));
        el.style.opacity = String(inn * (1 - out));
        el.style.transform = `translate3d(0, ${((1 - inn) * 34 - out * 22).toFixed(1)}px, 0)`;
      });

      const moving = Math.hypot(hand.tx - hand.x, hand.ty - hand.y) > 0.4 && hand.force > 0;
      if (!settled || !introDone || moving || hand.force !== force || (now < popUntil && shown < 0.4)) wake();
      else last = 0;
    };
    const wake = () => {
      if (!raf && alive) raf = requestAnimationFrame(frame);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || shown > 0.6) return;
      const box = viewEl.getBoundingClientRect();
      hand.tx = e.clientX - box.left;
      hand.ty = e.clientY - box.top;
      if (!hand.on) { hand.x = hand.tx; hand.y = hand.ty; }
      hand.on = true;
      wake();
    };
    const onSum = (e: Event) => {
      const { s, j } = (e as CustomEvent<SumDetail>).detail;
      const now = performance.now();
      stage.markAdded(s, j, now);
      popUntil = now + 650;
      if (shown < 0.4) wake();
    };
    const onLeave = () => { hand.on = false; wake(); };
    // Tabbing back to the hero buttons should bring them back into view
    const onFocus = () => { if (target() > 0.3) window.scrollTo({ top: 0 }); };

    let size = "";
    const observer = new ResizeObserver(() => {
      const next = `${viewEl.clientWidth}x${viewEl.clientHeight}`;
      if (!ready || next === size) return;
      size = next;
      measure();
      wake();
    });

    const text = String(MARKS) + "0123456789Amina’s maths exam";
    Promise.all([document.fonts.ready, ...hands.map((h) => document.fonts.load(`44px ${h}`, text))])
      .catch(() => undefined)
      .then(() => {
        if (!alive) return;
        measure();
        size = `${viewEl.clientWidth}x${viewEl.clientHeight}`;
        ready = true;
        rootEl.dataset.ready = "";
        wake();
      });

    observer.observe(viewEl);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener(SUM_EVENT, onSum);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    still.addEventListener("change", wake);
    heroEl.addEventListener("focusin", onFocus);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      cancelIdle(idle);
      observer.disconnect();
      window.removeEventListener("scroll", wake);
      window.removeEventListener(SUM_EVENT, onSum);
      stopPlay.current();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      still.removeEventListener("change", wake);
      heroEl.removeEventListener("focusin", onFocus);
    };
  }, []);

  return (
    <div ref={root} className="pl-story" style={{ "--screens": STAGE_SCREENS + 1 } as React.CSSProperties}>
      <div ref={view} className="pl-view">
        <canvas ref={canvas} className="pl-canvas" aria-hidden="true" />

        <div ref={hero} className="pl-hero">
          <h1 aria-label={`${n(MARKS)} marks to add up by hand. For one class.`}>
            <span data-pl-clear="">
              <span ref={count} className="pl-counter">{n(MARKS)}</span> marks to add{"\u00a0"}up{" "}
              <span className="pl-byhand">
                by hand.
                <svg viewBox="0 0 400 30" preserveAspectRatio="none" aria-hidden="true">
                  <path pathLength={1} d="M4 20 C90 8 250 4 396 12" />
                </svg>
              </span>
              <br />For one class.
            </span>
          </h1>
          <p>
            <span data-pl-clear="">
              That is one term’s results: {STUDENTS} students, {SUBJECTS.length} subjects, three scores each. ParaLearn is
              the school software that adds them up, ranks the class and makes the report cards.
            </span>
          </p>
          <div className="pl-actions" data-pl-clear="box">
            <Link href="/auth/signup" className="pl-button">Register your school</Link>
            <button type="button" className="pl-link" onClick={play}>Watch it get done</button>
          </div>
        </div>

        <div className="pl-steps">
          {captions.map((c, i) => (
            <div key={c.title} ref={(el) => { steps.current[i] = el; }} className="pl-step" data-ink={c.ink ? "" : undefined}>
              <h2>{c.title}</h2>
              <p>{c.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
