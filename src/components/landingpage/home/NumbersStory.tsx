"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { marker } from "./hands";
import { MARKS } from "./classData";
import { createNumbers, type PictureName } from "./numbers";

const STOPS: { id: PictureName; anchor: string; title: string; text: string; href: string; go: string; at: string }[] = [
  {
    id: "portal", anchor: "portal", title: "Every morning, the register.",
    text: "Attendance, scores and comments collect at your school’s own address all term. Report cards stop being a fresh job in the last week.",
    href: "/auth/signup", go: "Register your school", at: "yourschool.pln.ng",
  },
  {
    id: "sabinote", anchor: "sabinote", title: "Every week, the lesson note.",
    text: "The teacher picks the week and the topic comes from the scheme of work. SabiNote drafts the note, and the teacher corrects it and takes it to class.",
    href: "https://sabinote.pln.ng", go: "Open SabiNote", at: "sabinote.pln.ng",
  },
  {
    id: "cbt", anchor: "cbt", title: "At test time, the exam hall.",
    text: "Share one code. Candidates write on any computer or phone while you watch every paper. Objective answers are marked the moment a paper goes in.",
    href: "https://cbt.pln.ng", go: "Open ParaLearn CBT", at: "cbt.pln.ng",
  },
  {
    id: "results", anchor: "results", title: "In the last week, the report cards.",
    text: "An Excel score sheet goes in and a PDF for the whole class comes out, with totals, grades and positions worked out. It runs on the school’s laptop, with no internet.",
    href: "https://rms.pln.ng", go: "Open ParaLearn Results", at: "rms.pln.ng",
  },
];
const PICTURES: PictureName[] = [...STOPS.map((s) => s.id), "school"];

// Timeline, in screens of scroll.
const START = 0.55; // the loose marks lie still this long
const FLY = 0.8;
const HOLD = 0.6;
const LAP = FLY + HOLD;
const SCREENS = START + PICTURES.length * LAP + 1;
/** Scroll position where picture `i` is complete. */
const arrived = (i: number) => START + i * LAP + FLY + 0.12;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const n = (v: number) => v.toLocaleString("en-NG");
/** Same rule the sign-up form uses to suggest an address: the initials. */
const initials = (name: string) =>
  name.trim().split(/\s+/).map((w) => w.charAt(0)).join("").toLowerCase().replace(/[^a-z0-9]/g, "");

/** The marks leave the report cards and draw what ParaLearn does in the rest of the term, then the visitor's own school. */
export default function NumbersStory() {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const words = useRef<(HTMLElement | null)[]>([]);
  const spell = useRef<(name: string) => void>(() => {});
  const [name, setName] = useState("");
  const address = initials(name);

  useEffect(() => {
    const rootEl = root.current!, viewEl = view.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hand = marker.style.fontFamily;
    let numbers: ReturnType<typeof createNumbers> | null = null;
    let raf = 0, alive = true, shown = NaN, last = 0, H = 1, size = "";

    const measure = () => {
      const W = viewEl.clientWidth;
      H = viewEl.clientHeight;
      const top = document.querySelector<HTMLElement>("[data-pl-nav]")?.offsetHeight ?? 64;
      const narrow = W < 820 || W / H < 1.05;
      const side = narrow ? Math.min(W - 32, (H - top) * 0.46) : Math.min(H - top - 40, W * 0.56);
      const picture = narrow
        ? { x: (W - side) / 2, y: top + 18, w: side, h: side }
        : { x: W - side - Math.max(24, W * 0.04), y: top + (H - top - side) / 2, w: side, h: side };
      const first = words.current[0]!;
      const clear = { x: 0, y: first.offsetTop - 26, w: Math.max(first.offsetWidth + first.offsetLeft + 30, narrow ? W : 0), h: first.offsetHeight + 52 };
      numbers!.layout(W, H, picture, clear, top);
    };

    const frame = (now: number) => {
      raf = 0;
      if (!alive || !numbers) return;
      const max = SCREENS - 1;
      let goal = Math.min(max, Math.max(-1, -rootEl.getBoundingClientRect().top / H));
      if (still.matches) goal = goal < START ? 0 : arrived(Math.min(PICTURES.length - 1, Math.floor((goal - START) / LAP)));
      const dt = Math.min(64, now - (last || now));
      last = now;
      const gap = goal - shown;
      const settled = still.matches || !(Math.abs(gap) > 0.0006) || Math.abs(gap) > 2;
      shown = settled ? goal : shown + gap * (1 - Math.exp(-dt / 85));

      const lap = Math.floor((shown - START) / LAP);
      const step = shown <= START ? 0 : Math.min(PICTURES.length, lap + clamp((shown - START - lap * LAP) / FLY));
      const typing = numbers.draw(step, now);
      words.current.forEach((el, i) => {
        if (!el) return;
        const from = i ? START + (i - 1) * LAP + FLY * 0.62 : -9;
        const to = i ? START + i * LAP + FLY * 0.12 : START + 0.1;
        const inn = still.matches ? Number(shown >= from) : clamp((shown - from) / 0.2);
        const out = i === PICTURES.length ? 0 : still.matches ? Number(shown > to) : clamp((shown - to) / 0.14);
        const seen = inn * (1 - out);
        el.style.opacity = seen.toFixed(3);
        el.style.visibility = seen > 0.01 ? "visible" : "hidden";
        el.style.transform = `translate3d(0, ${(1 - (1 - (1 - inn) ** 3)) * 34 - out * 22}px, 0)`;
      });
      if (!settled || typing) wake(); else last = 0;
    };
    const wake = () => { raf ||= requestAnimationFrame(frame); };
    spell.current = (text) => { numbers?.spell(text.trim(), performance.now()); wake(); };

    const watch = new ResizeObserver(() => {
      const next = `${viewEl.clientWidth}x${viewEl.clientHeight}`;
      if (!numbers || next === size) return;
      size = next;
      measure();
      wake();
    });
    // The pictures are only worked out when the scene is a screen or two away
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      const type = getComputedStyle(viewEl).fontFamily;
      Promise.all([document.fonts.load(`26px ${hand}`, "0123456789"), document.fonts.load(`800 40px ${type}`)]).catch(() => undefined).then(() => {
        if (!alive) return;
        numbers = createNumbers(canvas.current!, hand, type, PICTURES);
        size = `${viewEl.clientWidth}x${viewEl.clientHeight}`;
        measure();
        rootEl.dataset.ready = "";
        wake();
      });
    }, { rootMargin: "150% 0px" });
    near.observe(rootEl);
    watch.observe(viewEl);
    window.addEventListener("scroll", wake, { passive: true });
    still.addEventListener("change", wake);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      near.disconnect();
      watch.disconnect();
      window.removeEventListener("scroll", wake);
      still.removeEventListener("change", wake);
    };
  }, []);

  /** Tabbing into words that are not on screen yet scrolls to them. */
  const reveal = (i: number) => {
    const el = words.current[i]!;
    if (getComputedStyle(el).position !== "absolute" || +el.style.opacity > 0.5) return;
    window.scrollTo({ top: window.scrollY + root.current!.getBoundingClientRect().top + arrived(i - 1) * view.current!.clientHeight });
  };

  return (
    <div ref={root} className="nm" id="term" style={{ "--screens": SCREENS } as React.CSSProperties}>
      {STOPS.map((s, i) => <span key={s.anchor} id={s.anchor} className="nm-anchor" style={{ "--at": arrived(i) } as React.CSSProperties} />)}
      <div ref={view} className="nm-view">
        <canvas ref={canvas} aria-hidden="true" />
        <div ref={(el) => { words.current[0] = el; }} className="nm-words">
          <h2>That was week 13. What about the other twelve?</h2>
          <p>A school makes marks all term. Watch what the same {n(MARKS)} can do.</p>
        </div>
        {STOPS.map((s, i) => (
          <div key={s.id} ref={(el) => { words.current[i + 1] = el; }} className="nm-words" onFocus={() => reveal(i + 1)}>
            <h2>{s.title}</h2>
            <p>{s.text}</p>
            <p className="nm-go"><Link href={s.href} className="pl-button">{s.go}</Link><span>{s.at}</span></p>
          </div>
        ))}
        <section ref={(el) => { words.current[PICTURES.length] = el; }} className="nm-words nm-claim" onFocus={() => reveal(PICTURES.length)}>
          <h2><label htmlFor="pl-school">What is your school called?</label></h2>
          <input
            id="pl-school" type="text" autoComplete="organization" maxLength={60} spellCheck={false} placeholder="Type its name" value={name}
            onChange={(e) => { setName(e.target.value); spell.current(e.target.value); }}
          />
          <p aria-live="polite">
            {address
              ? <>We would suggest <b>{address}.pln.ng</b> as its address. You can change it when you register.</>
              : "Every school gets its own address, where staff and students sign in."}
          </p>
          <div className="nm-go">
            <Link href={name.trim() ? `/auth/signup?school=${encodeURIComponent(name.trim())}` : "/auth/signup"} className="pl-button">Register your school</Link>
            <a className="pl-link" href="https://wa.me/2348148876125" target="_blank" rel="noopener noreferrer">Ask us on WhatsApp</a>
          </div>
          <small>Running a university? Faculties, courses and exam halls have their own version. <Link href="/contact">Ask us about it</Link>.</small>
        </section>
      </div>
    </div>
  );
}
