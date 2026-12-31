"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import LiveSums from "./LiveSums";
import NoScrollbar from "./NoScrollbar";
import logo from "./logo.svg"; // public/mainLogo.svg with its picture recompressed

const PAGES = [["Product", "/product"], ["About", "/about"], ["Contact", "/contact"]] as const;

/** The marker ring round the page you are on, and the biro line under a hover. */
const Pen = () => (
  <svg viewBox="0 0 120 48" preserveAspectRatio="none" aria-hidden="true">
    <path className="ring" pathLength={1} d="M30 7 C62 0 112 3 115 22 C118 42 78 46 48 45 C18 44 2 36 5 22 C8 8 40 3 74 6" />
    <path className="line" pathLength={1} d="M14 39 C40 35 78 36 107 38" />
  </svg>
);

/**
 * The header is one row of a class broadsheet, and it is working: the first cell
 * adds up real sums while you read. On the homepage (`tally`) the scroll story
 * borrows that cell for its running count. The violet line along the bottom shows
 * how far down the page you are, in place of a scrollbar.
 */
export default function HomeNav({ tally = false }: { tally?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = bar.current!;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const room = document.documentElement.scrollHeight - window.innerHeight;
      el.style.setProperty("--done", room > 0 ? Math.min(1, window.scrollY / room).toFixed(4) : "0");
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(measure); };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header ref={bar} className="pl-nav" data-pl-nav="" data-open={open ? "" : undefined}>
      <NoScrollbar />
      <a className="pl-skip" href={tally ? "#term" : "#main"}>{tally ? "Skip the animation" : "Skip to content"}</a>
      <Link href="/" className="pl-logo" aria-label="ParaLearn home" onClick={() => setOpen(false)}>
        <span><Image src={logo} alt="" fill priority sizes="180px" /></span>
      </Link>
      <div className="pl-work">
        <LiveSums />
        {tally && <p className="pl-tally" aria-hidden="true" data-pl-tally="" />}
      </div>
      <nav aria-label="Main">
        {PAGES.map(([label, href]) => (
          <Link key={href} href={href} className="pl-cell" aria-current={pathname === href ? "page" : undefined}>
            <span>{label}<Pen /></span>
          </Link>
        ))}
        <Link href="/auth/signin" className="pl-cell"><span>Sign in<Pen /></span></Link>
      </nav>
      <button ref={toggle} type="button" className="pl-cell pl-menu" aria-expanded={open} aria-controls="pl-sheet" onClick={() => setOpen(!open)}>
        {open ? "Close" : "Menu"}
      </button>
      <Link href="/auth/signup" className="pl-cell pl-nav-go">Register<i> your school</i></Link>

      <div id="pl-sheet" className="pl-sheet" hidden={!open}>
        <nav aria-label="Menu">
          {PAGES.map(([label, href]) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} onClick={() => setOpen(false)}>{label}</Link>
          ))}
          <Link href="/auth/signin" onClick={() => setOpen(false)}>Sign in</Link>
        </nav>
        <a href="https://wa.me/2348148876125" target="_blank" rel="noopener noreferrer">WhatsApp +234 814 887 6125</a>
      </div>
    </header>
  );
}
