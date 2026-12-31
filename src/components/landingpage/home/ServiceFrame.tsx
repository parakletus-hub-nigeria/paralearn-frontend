"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import logo from "./logo.svg"; // public/mainLogo.svg with its picture recompressed
import NoScrollbar from "./NoScrollbar";
import type { Sketch } from "./sketches";
import { clamp01, glide, place, between, shot, useZoom, type Rect } from "./useZoom";

/** The same broadsheet-row header as pln.ng, for a product with its own address. */
export function ServiceNav({ name, home, onHome, links, signIn, go }: {
  name: string; home: string; onHome?: () => void; links: [label: string, href: string][]; signIn: ReactNode; go: ReactNode;
}) {
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const room = document.documentElement.scrollHeight - window.innerHeight;
      bar.current?.style.setProperty("--done", room > 0 ? Math.min(1, window.scrollY / room).toFixed(4) : "0");
    };
    const queue = () => { raf ||= requestAnimationFrame(measure); };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", queue); window.removeEventListener("resize", queue); };
  }, []);

  return (
    <header ref={bar} className="pl-nav sv-nav" data-pl-nav="">
      <NoScrollbar />
      <a className="pl-skip" href="#more">Skip the animation</a>
      <Link href={home} className="pl-logo" aria-label={`ParaLearn ${name}`} onClick={onHome}>
        <span><Image src={logo} alt="" fill priority sizes="180px" /></span>
      </Link>
      <b className="sv-name">{name}</b>
      <nav aria-label="Main">{links.map(([label, href]) => <a key={href} href={href} className="pl-cell"><span>{label}</span></a>)}</nav>
      {signIn}{go}
    </header>
  );
}

export function ServiceFooter({ links }: { links: ReactNode }) {
  return (
    <footer className="pl-footer">
      <address>
        <a href="https://wa.me/2348148876125" target="_blank" rel="noopener noreferrer">WhatsApp +234 814 887 6125</a>
        <a href="mailto:paralearn.io@gmail.com">paralearn.io@gmail.com</a>
      </address>
      <nav aria-label="Footer">{links}<a href="https://pln.ng">ParaLearn</a></nav>
      <div className="pl-legal"><span>© {new Date().getFullYear()} ParaLearn</span></div>
    </footer>
  );
}

const TRAVEL = 1.35; // screens from the whole drawing to inside it
const HOLD = 0.9; // screens each step stays up

/**
 * A ballpoint drawing you fall into. The headline is on the same paper; scrolling
 * flies the camera to the sketch's target until it fills the screen, and `inside`
 * takes over.
 */
export function SketchHero({ sketch, steps, inside, children }: {
  sketch: Sketch; steps: number; inside: (step: number) => ReactNode; children: ReactNode;
}) {
  const { box: art, target } = sketch;
  const camera = useRef<SVGGElement>(null);
  const ink = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(steps - 1);
  const [live, setLive] = useState(false);

  const root = useZoom<HTMLElement>((p, el, still) => {
    const W = wall.current!.clientWidth, H = wall.current!.clientHeight;
    const nav = document.querySelector<HTMLElement>("[data-pl-nav]");
    const top = nav?.offsetHeight ?? 76;
    const narrow = W < 820 || W / H < 1.05;
    const text = front.current!.firstElementChild!.getBoundingClientRect().height;
    // Keep clear of the form, which reaches further right than the text around it
    const clear = Math.max(W * 0.36, (front.current!.querySelector("form")?.getBoundingClientRect().right ?? 0) + 8);
    const room: Rect = narrow
      ? { x: -W * 0.16, y: top + text + 30, w: W * 1.18, h: Math.max(H * 0.2, H - top - text - 30) }
      : { x: clear, y: top + 6, w: W - clear, h: H - top - 6 };
    const far = shot(art, room);
    far.x = room.x + room.w - (art.x + art.w) * far.s; // hard against the right
    far.y = H - (art.y + art.h) * far.s + 2; // and standing on the bottom edge
    const near = shot(target, { x: 0, y: 0, w: W, h: H }, true);

    const raw = still ? 0 : p / TRAVEL;
    const now = between(far, near, glide(raw));
    camera.current!.setAttribute("transform", place(now));
    ink.current!.style.transform = `translate(${now.x + art.x * now.s}px, ${now.y + art.y * now.s}px) scale(${now.s})`;
    wall.current!.dataset.ready = "";
    if (still) return;
    front.current!.style.opacity = String(1 - clamp01(raw / 0.3));
    front.current!.toggleAttribute("inert", raw > 0.4);
    el.style.setProperty("--in", String(clamp01((raw - 0.86) / 0.13)));
    nav?.toggleAttribute("data-away", raw > 0.55 && el.getBoundingClientRect().bottom > H * 0.4);
    setStep(Math.min(steps - 1, Math.max(0, Math.floor((p - TRAVEL - 0.1) / HOLD))));
  });
  useEffect(() => { setLive(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);

  return (
    <section ref={root} className="sv-hero" data-live={live ? "" : undefined} style={{ "--screens": 1 + TRAVEL + 0.2 + steps * HOLD } as React.CSSProperties}>
      <div className="sv-view">
        <div ref={wall} className="sv-wall">
          <svg aria-hidden="true"><g ref={camera}>{sketch.paper}</g></svg>
          <div ref={ink} className="sv-ink" style={{ width: art.w, height: art.h }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- already exported at its final size */}
            {[sketch.line, sketch.shade].map((src) => <img key={src} src={src} alt="" fetchPriority="high" />)}
          </div>
          <div ref={front} className="sv-front"><div>{children}</div></div>
        </div>
        <div className="sv-inside">{inside(step)}</div>
      </div>
    </section>
  );
}

/** The caption beside whatever is happening inside. All steps are in the page; one shows at a time. */
export function Steps({ items, step }: { items: [title: string, text: string][]; step: number }) {
  return (
    <div className="sv-steps">
      {items.map(([title, text], i) => (
        <div key={title} data-on={i === step ? "" : undefined}><h2>{title}</h2><p>{text}</p></div>
      ))}
    </div>
  );
}
