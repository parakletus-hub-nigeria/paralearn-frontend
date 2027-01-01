"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AMINA, CLASS, STUDENTS, aminaPosition, gradeOf, ordinal } from "../classData";
import { clamp, followScroll, smooth } from "../followScroll";
import { biro, marker } from "../hands";
import type { Rect } from "../useZoom";
import { createWorld } from "./world";

const STOPS = 6;
const START = 0.3, PULL = 0.95, HOLD = 0.75, LAP = PULL + HOLD; // in screens of scroll
const SCREENS = START + (STOPS - 1) * LAP + 1.1;
const arrived = (i: number) => (i ? START + (i - 1) * LAP + PULL : 0);
const [ONE, TWO, EXAM] = CLASS[AMINA].scores[0];

/** Same rule the sign-up form uses to suggest an address: the initials. */
const initials = (name: string) =>
  name.trim().split(/\s+/).map((w) => w.charAt(0)).join("").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Starts inside one exam mark and pulls back until the whole school is in view. */
export default function MarkStory() {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const slabs = useRef<(HTMLElement | null)[]>([]);
  const world = useRef<{ mark: (v: number) => void; site: (s: string) => void } | null>(null);
  const [typed, setTyped] = useState(String(EXAM));
  const [name, setName] = useState("");

  const wrong = typed.trim() === "" || Number(typed) > 60;
  const exam = wrong ? EXAM : Number(typed);
  const total = ONE + TWO + exam;
  const address = initials(name);

  const change = (value: string) => {
    const clean = value.replace(/\D/g, "").slice(0, 2);
    setTyped(clean);
    world.current?.mark(clean === "" || Number(clean) > 60 ? EXAM : Number(clean));
  };

  useEffect(() => {
    const viewEl = view.current!;
    let alive = true, stop = () => {};
    const fonts = { type: getComputedStyle(viewEl).fontFamily, hand: marker.style.fontFamily, sign: biro.style.fontFamily };
    Promise.all([document.fonts.load(`26px ${fonts.hand}`, "0123456789"), document.fonts.load(`26px ${fonts.sign}`), document.fonts.load(`800 40px ${fonts.type}`)]).catch(() => undefined).then(() => {
      if (!alive) return;
      const scene = createWorld(canvas.current!, fonts);
      let depth = 0, narrow = false;
      const play = followScroll(root.current!, viewEl, {
        max: SCREENS - 1,
        rest: (p) => arrived(p < START ? 0 : Math.min(STOPS - 1, 1 + Math.floor((p - START) / LAP))) + HOLD * 0.7,
        resize() {
          const W = viewEl.clientWidth, H = viewEl.clientHeight;
          const top = document.querySelector<HTMLElement>("[data-pl-nav]")?.offsetHeight ?? 64;
          narrow = W < 820 || W / H < 1.05;
          const pad = narrow ? 8 : 20;
          // The picture gets whatever the coloured slab leaves
          scene.layout(W, H, slabs.current.map((el): Rect => {
            const s = el!;
            if (s.offsetWidth > W * 0.7) return { x: pad, y: top + pad, w: W - pad * 2, h: Math.max(80, s.offsetTop - top - pad * 2) };
            return s.offsetLeft > W / 2 ? { x: pad, y: top + pad, w: s.offsetLeft - pad * 2, h: H - top - pad * 2 } : { x: s.offsetLeft + s.offsetWidth + pad, y: top + pad, w: W - s.offsetWidth - pad * 2, h: H - top - pad * 2 };
          }));
        },
        draw(p, now, still) {
          const lap = Math.max(0, Math.floor((p - START) / LAP));
          depth = p <= START ? 0 : Math.min(STOPS - 1, lap + clamp((p - START - lap * LAP) / PULL));
          const since = (i: number, from: number, long: number) => clamp((p - arrived(i) - from) / long);
          slabs.current.forEach((el, i) => {
            if (!el) return;
            const inn = i ? clamp((p - arrived(i) + 0.42) / 0.4) : 1;
            const out = i === STOPS - 1 ? 0 : clamp((p - (i ? arrived(i) + HOLD : START) + 0.02) / 0.34);
            const away = still ? Number(inn < 1 || out > 0) : Math.max(1 - smooth(inn), smooth(out));
            const side = narrow ? 0 : i === 2 ? -1 : i === 3 ? 1 : 0;
            el.toggleAttribute("data-off", away > 0.995);
            el.style.transform = side ? `translate3d(${away * side * 104}%, 0, 0)` : `translate3d(0, ${away * 104}%, 0)`;
          });
          return scene.draw(depth, {
            sum: since(1, -0.3, 0.55), sign: since(2, 0.02, 0.24), stamp: since(2, 0.34, 0.12), publish: since(4, -0.25, 0.8),
          }, now);
        },
      });
      stop = play.stop;
      world.current = {
        mark: (v) => { scene.setMark(v, performance.now(), depth > 2.4 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches); play.wake(); },
        site: (s) => { scene.setSite(s); play.wake(); },
      };
      root.current!.dataset.ready = "";
    });
    return () => { alive = false; stop(); };
  }, []);

  /** Tabbing into a slab that is off screen scrolls to it. */
  const reveal = (i: number) => {
    if (!slabs.current[i]!.hasAttribute("data-off")) return;
    window.scrollTo({ top: window.scrollY + root.current!.getBoundingClientRect().top + (arrived(i) + 0.3) * view.current!.clientHeight });
  };
  const slab = (i: number) => ({ ref: (el: HTMLElement | null) => { slabs.current[i] = el; }, className: `zo-slab zo-${i}`, onFocus: () => reveal(i) });

  return (
    <div ref={root} className="zo" style={{ "--screens": SCREENS } as React.CSSProperties}>
      {Array.from({ length: STOPS }, (_, i) => <span key={i} className="zo-anchor" id={i === STOPS - 1 ? "start" : undefined} style={{ "--at": arrived(i) + 0.3 } as React.CSSProperties} />)}
      <div ref={view} className="zo-view">
        <canvas ref={canvas} aria-hidden="true" />

        <section {...slab(0)}>
          <h1>It all starts with one mark.</h1>
          <div>
            <p>ParaLearn looks after the marks, registers, computer tests and report cards. Here is one mark. Scroll, and see where it goes.</p>
            <p className="zo-mark">
              <label htmlFor="zo-exam">Amina’s maths exam</label>
              <input id="zo-exam" inputMode="numeric" autoComplete="off" value={typed} aria-invalid={wrong} aria-describedby="zo-say" onChange={(e) => change(e.target.value)} />
              <span id="zo-say" role="status">{wrong ? "Type 0 to 60." : "out of 60"}</span>
            </p>
          </div>
        </section>

        <section {...slab(1)}>
          <h2>It adds itself up.</h2>
          <p>{ONE} and {TWO} from the tests, {exam} from the exam: {total}, {/^[AEF]/.test(gradeOf(total)) ? "an" : "a"} {gradeOf(total)}. Tests taken on a computer mark themselves. Tests on paper are typed in once, by whoever marked them.</p>
        </section>

        <section {...slab(2)}>
          <h2>Two people check it.</h2>
          <p>The class teacher reads the card and signs it. The head teacher publishes it, or sends it back with a note.</p>
          <p>Until then, nobody at home can see it.</p>
        </section>

        <section {...slab(3)}>
          <h2>It makes Amina {ordinal(aminaPosition(total))} of {STUDENTS}.</h2>
          <p>Change the mark and the class puts itself back in order.</p>
          <p className="zo-slide">
            <label htmlFor="zo-range">Maths exam: <b>{exam}</b></label>
            <input id="zo-range" type="range" min={0} max={60} value={exam} onChange={(e) => change(e.target.value)} />
          </p>
        </section>

        <section {...slab(4)}>
          <h2>Then the rest of the school.</h2>
          <p>Staff and students come in from a spreadsheet before term starts. One tap marks a whole class present. In the last week the head publishes each class, and the cards go home.</p>
        </section>

        <section {...slab(5)}>
          <h2><label htmlFor="pl-school">And it all lives at your school’s address.</label></h2>
          <input id="pl-school" type="text" autoComplete="organization" maxLength={60} spellCheck={false} placeholder="Type your school’s name" value={name}
            onChange={(e) => { setName(e.target.value); world.current?.site(initials(e.target.value)); }} />
          <div className="zo-go">
            <p aria-live="polite">
              {address
                ? <>We would suggest <b>{address}.pln.ng</b>. You can change it when you register.</>
                : "Open it in a web browser on a laptop, a tablet or a phone."}
            </p>
            <div>
              <a className="pl-link" href="https://wa.me/2348148876125" target="_blank" rel="noopener noreferrer">Ask us on WhatsApp</a>
              <Link href={name.trim() ? `/auth/signup?school=${encodeURIComponent(name.trim())}` : "/auth/signup"} className="pl-button">Register your school</Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
