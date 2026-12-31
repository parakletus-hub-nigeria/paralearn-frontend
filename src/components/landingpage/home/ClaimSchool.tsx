"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { glide, useZoom } from "./useZoom";

/** Same rule the sign-up form uses to suggest an address: the initials. */
const initials = (name: string) =>
  name.trim().split(/\s+/).map((w) => w.charAt(0)).join("").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Places on the wall around the claim card, in card widths and heights. */
const WALL = [-2, -1, 0, 1, 2].flatMap((y) => [-2, -1, 0, 1, 2].map((x) => [x, y] as const)).filter(([x, y]) => x || y);
const FAR = 0.2;
const TRAVEL = 1.15; // screens of scrolling from the whole wall to one card

/** One blank report card on a wall of them has your school's name on it. Scrolling flies into it. */
export default function ClaimSchool() {
  const [name, setName] = useState("");
  const address = initials(name);
  const world = useRef<HTMLDivElement>(null);
  const root = useZoom<HTMLDivElement>((p, el, still) => {
    if (still) return;
    const t = glide(p / TRAVEL);
    world.current!.style.transform = `scale(${FAR * (1 / FAR) ** t})`;
    // Once it fills the screen the header gets out of the way
    const { top, bottom } = el.getBoundingClientRect();
    document.querySelector("[data-pl-nav]")?.toggleAttribute("data-away", t > 0.97 && top <= 0 && bottom > 80);
  });
  /** Tabbing or tapping into the field while the card is still small goes all the way in. */
  const goIn = () => {
    const el = root.current!;
    const top = el.getBoundingClientRect().top;
    const full = el.firstElementChild!.clientHeight * (TRAVEL + 0.05);
    if (el.clientHeight > full && top > -full * 0.95) window.scrollTo({ top: window.scrollY + top + full });
  };

  return (
    <div ref={root} className="pl-zoom">
    <div className="pl-zoom-view">
    <div ref={world} className="pl-world">
    {WALL.map(([x, y]) => <i key={`${x}${y}`} aria-hidden="true" style={{ "--x": x, "--y": y } as React.CSSProperties} />)}
    <section className="pl-claim" onFocus={goIn}>
      <label htmlFor="pl-school"><h2>What is your school called?</h2></label>
      <input
        id="pl-school" type="text" autoComplete="organization" maxLength={60} spellCheck={false}
        placeholder="Type its name" value={name}
        style={{ "--len": Math.max(12, name.length) } as React.CSSProperties} onChange={(e) => setName(e.target.value)}
      />
      <div className="pl-claim-foot">
        <p aria-live="polite">
          {address
            ? <>We would suggest <b>{address}.pln.ng</b> as its address. You can change it when you register.</>
            : "Every school gets its own address, where staff and students sign in."}
        </p>
        <div className="pl-actions">
        <a className="pl-link" href="https://wa.me/2348148876125" target="_blank" rel="noopener noreferrer">Ask us on WhatsApp</a>
        <Link href={name.trim() ? `/auth/signup?school=${encodeURIComponent(name.trim())}` : "/auth/signup"} className="pl-button">
          Register your school
        </Link>
        </div>
      </div>
    </section>
    </div>
    </div>
    </div>
  );
}
