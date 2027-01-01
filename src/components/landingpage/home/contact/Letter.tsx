"use client";

import { useEffect, useRef, useState } from "react";
import { clamp, followScroll, mix, smooth } from "../followScroll";
import { pen } from "../hands";
import { drawPlane, writePaper, type Folds } from "./plane";

const PHONE = "2348148876125";
const EMAIL = "paralearn.io@gmail.com";
const ROLES = ["proprietor", "principal", "head teacher", "teacher", "IT admin", "parent"];
const SIZES = ["fewer than 100", "100 to 500", "more than 500"];

const EMPTY = { name: "", role: "", school: "", size: "", message: "" };
type Note = typeof EMPTY;
type Errors = Partial<Record<keyof Note, string>>;
const article = (role: string) => (/^[aeiou]/i.test(role) ? "an" : "a");

/** Role and size are optional: the letter reads properly without them. */
const letter = (n: Note) =>
  `Dear ParaLearn,\n\nMy name is ${n.name.trim()}. ${n.role ? `I am ${article(n.role)} ${n.role} at` : "I am writing from"} ${n.school.trim()}${n.size ? `, a school with ${n.size} students` : ""}.\n\n${n.message.trim()}`;
/** The same letter with its gaps showing, for the sheet that folds. */
const draft = (n: Note) =>
  `Dear ParaLearn,\nMy name is ${n.name.trim() || "..........."}. ${n.role ? `I am ${article(n.role)} ${n.role} at` : "I am at"} ${n.school.trim() || "..............."}${n.size ? `, a school with ${n.size} students` : ""}.\nWhat I need is: ${n.message.trim()}`;

const FLIGHT = 3.2; // screens of scroll the flight lasts
const STOPS = [0.06, 1.16, 2.34]; // where the three addresses sit along it, in screen widths
const TRACK = 2.28;
/** Type sizes that fit each address on one line, in hundredths of the width: wide screens, then phones. */
const BIG = [10.6, 8.1, 12.4], TALL = [10.9, 7.9, 14];

/** Where the plane is at `u` along the flight, in screen widths and heights: two loops and a landing. */
function path(u: number) {
  const x = 0.2 + u * 2.85, loops = [0.34, 0.69];
  let dx = 0, dy = 0;
  for (const at of loops) {
    const t = clamp((u - at + 0.085) / 0.17), a = smooth(t) * Math.PI * 2;
    dx += Math.sin(a) * 0.1; dy -= (1 - Math.cos(a)) * 0.115;
  }
  return { x: x + dx, y: 0.85 + Math.sin(u * 9) * 0.03 + dy };
}

/**
 * A letter, not a form. There is no inquiry endpoint, so the note is handed to the visitor's own WhatsApp
 * or email, where they can see that it was sent. Each blank they fill makes one fold in a sheet of paper;
 * scrolling (or sending) lets the finished plane go, and it flies past the phone number, the email address
 * and the office.
 */
export default function Letter() {
  const [note, setNote] = useState<Note>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [opened, setOpened] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const flight = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const clouds = useRef<HTMLCanvasElement>(null);
  const scene = useRef<{ write: (text: string, folds: number) => void; launch: () => void } | null>(null);

  const filled = Object.values(note).filter((v) => v.trim()).length;
  const text = draft(note);
  useEffect(() => { scene.current?.write(text, filled); }, [text, filled]);
  const first = useRef({ text, filled });
  useEffect(() => { first.current = { text, filled }; });

  useEffect(() => {
    const canvas = sky.current!, g = canvas.getContext("2d")!, cg = clouds.current!.getContext("2d")!;
    const flightEl = flight.current!, viewEl = view.current!;
    const paper = document.createElement("canvas");
    let alive = true, stop = () => {};
    let W = 1, H = 1, dpr = 1, want = 0, launched = 0, last = 0, drawn = false;
    const folds: Folds = [0, 0, 0, 0, 0];

    const layClouds = () => {
      const c = clouds.current!;
      c.width = W * dpr; c.height = H * dpr;
    };
    /** Scribbled clouds, drawn in one line, drifting slower than the words. */
    const drawClouds = (shift: number) => {
      cg.setTransform(dpr, 0, 0, dpr, 0, 0);
      cg.clearRect(0, 0, W, H);
      cg.strokeStyle = "#8fa6f5"; cg.lineWidth = Math.max(4, W / 260); cg.lineCap = cg.lineJoin = "round";
      const s = Math.min(W, H);
      [[0.74, 0.31, 0.3], [1.28, 0.27, 0.2], [1.75, 0.31, 0.34], [2.2, 0.27, 0.22]].forEach(([x, y, w]) => {
        const ox = x * W - shift * 0.62, oy = y * H, r = w * s;
        if (ox + r * 1.4 < 0 || ox - r > W) return;
        cg.beginPath();
        for (let i = 0; i <= 130; i++) {
          const t = i / 130, a = -Math.PI + t * Math.PI * 1.02;
          const bump = Math.abs(Math.sin(t * Math.PI * 4.5)) * 0.26;
          cg.lineTo(ox + Math.cos(a) * r * (0.78 + bump), oy + Math.sin(a) * r * (0.3 + bump * 0.7));
        }
        cg.stroke();
      });
    };

    Promise.all([document.fonts.ready, document.fonts.load(`38px ${pen.style.fontFamily}`, "Dear ParaLearn")]).catch(() => undefined).then(() => {
      if (!alive) return;
      const write = (t: string) => writePaper(paper, t, pen.style.fontFamily);
      write(first.current.text);
      want = first.current.filled;
      const quiet = window.matchMedia("(prefers-reduced-motion: reduce)");
      const flat = () => { if (quiet.matches) delete flightEl.dataset.ready; else flightEl.dataset.ready = ""; };
      flat();

      const play = followScroll(flightEl, viewEl, {
        max: FLIGHT,
        rest: () => 0,
        resize() {
          W = document.documentElement.clientWidth; H = window.innerHeight;
          dpr = Math.min(window.devicePixelRatio || 1, 2);
          canvas.width = W * dpr; canvas.height = H * dpr;
          canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
          layClouds();
        },
        draw(p, now, still) {
          const dt = Math.min(64, now - (last || now));
          const box = dock.current!.getBoundingClientRect(), top = flightEl.getBoundingClientRect().top;
          // 0 while the letter is on screen, 1 once the sky has arrived
          const off = still ? 0 : clamp(1 - top / (H * 0.9));
          let busy = false;
          folds.forEach((v, i) => {
            const goal = Math.max(Number(i < want || launched > 0), clamp(off * 6.5 - i));
            const next = still ? goal : v + (goal - v) * (1 - Math.exp(-dt / 130));
            folds[i] = Math.abs(goal - next) < 0.004 ? goal : next;
            if (folds[i] !== goal) busy = true;
          });
          last = busy || launched ? now : 0;

          g.setTransform(dpr, 0, 0, dpr, 0, 0);
          if (drawn) g.clearRect(0, 0, W, H);
          drawn = false;

          const u = clamp(p / FLIGHT);
          const shift = (still ? 0 : smooth(u) * 0.35 + u * 0.65) * TRACK * W;
          if (!still) {
            track.current!.style.transform = `translate3d(${-shift.toFixed(1)}px, 0, 0)`;
            if (top < H) drawClouds(shift);
          }

          const done = folds[4], sheet = Math.min(box.width * 0.92, box.height / 1.5);
          const docked = {
            x: box.left + box.width / 2, y: box.top + box.height / 2, size: sheet * mix(1, 1.05, done),
            heading: mix(0.07, 0.72, smooth(done)), roll: smooth(done) * 0.62, pitch: smooth(done) * -0.35,
          };
          const gone = still ? 0 : Math.min(0, flightEl.getBoundingClientRect().bottom - H); // it all rides up when the footer comes
          const at = (v: number) => { const q = path(v); return { x: q.x * W - shift, y: q.y * H + gone }; };
          let pose = docked;
          if (launched) {
            // sent: off the top corner, and a clean sheet takes its place
            const t = (now - launched) / 1500;
            if (t >= 1) { launched = 0; folds.fill(0); want = 0; } else {
              const k = smooth(t) ** 1.4;
              pose = { ...docked, x: docked.x + k * W * 0.8, y: docked.y - k * H * 1.2 + Math.sin(t * 3.1) * H * 0.1, heading: 0.72 + Math.sin(t * 3) * 0.3, roll: 0.62 + t * 0.5 };
            }
            busy = true;
          } else if (off > 0) {
            const a = at(u), b = at(Math.min(1.01, u + 0.004)), go = smooth(off);
            let head = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
            if (head < -0.6) head += Math.PI * 2;
            const size = clamp(W * 0.24, 130, Math.min(400, H * 0.4));
            pose = {
              x: mix(docked.x, a.x, go), y: mix(docked.y, a.y, go) - Math.sin(go * Math.PI) * H * 0.12, size: mix(docked.size, size, go),
              heading: mix(docked.heading, head, go), roll: mix(docked.roll, 0.85, go), pitch: mix(docked.pitch, -0.25, go),
            };
            if (off >= 1) {
              // the way it came, in dashes
              g.strokeStyle = "#ffd23f"; g.lineWidth = Math.max(3, W / 360); g.lineCap = "round";
              g.setLineDash([W / 90, W / 62]);
              g.beginPath();
              for (let i = 0; i <= 240; i++) { const v = (i / 240) * Math.max(0, u - 0.012), q = at(v); if (v > u - 0.02) break; g.lineTo(q.x, q.y); }
              g.stroke();
              g.setLineDash([]);
            }
          }
          if (pose.y > -H * 0.4 && pose.y < H * 1.4) { drawPlane(g, paper, folds, pose, dpr); drawn = true; }
          return busy;
        },
      });
      const again = () => { flat(); play.wake(); };
      quiet.addEventListener("change", again);
      scene.current = {
        write: (t, n) => { write(t); want = n; play.wake(); },
        launch: () => { if (!quiet.matches) { launched = performance.now(); play.wake(); } },
      };
      play.wake();
      stop = () => { play.stop(); quiet.removeEventListener("change", again); };
    });
    return () => { alive = false; scene.current = null; stop(); };
  }, []);

  const set = (key: keyof Note) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setNote({ ...note, [key]: e.target.value });
    setErrors({ ...errors, [key]: undefined });
    setOpened("");
  };
  const send = (via: "WhatsApp" | "email") => {
    const missing: Errors = {};
    if (!note.name.trim()) missing.name = "Add your name.";
    if (!note.school.trim()) missing.school = "Add your school’s name.";
    if (!note.message.trim()) missing.message = "Tell us what you need.";
    setErrors(missing);
    const gap = Object.keys(missing)[0];
    if (gap) { form.current?.querySelector<HTMLElement>(`[name="${gap}"]`)?.focus(); return; }
    const words = letter(note);
    if (via === "WhatsApp") window.open(`https://wa.me/${PHONE}?text=${encodeURIComponent(words)}`, "_blank", "noopener,noreferrer");
    else window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`Note from ${note.school.trim()}`)}&body=${encodeURIComponent(words)}`;
    setOpened(via);
    scene.current?.launch();
  };

  const wide = (value: string, empty: number) => ({ "--ch": Math.min(30, Math.max(empty, value.length + 1)) }) as React.CSSProperties;
  const line = (key: "name" | "school", label: string, empty: number, auto: string) => (
    <input name={key} type="text" aria-label={label} autoComplete={auto} maxLength={100} value={note[key]} onChange={set(key)}
      style={wide(note[key], empty)} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? "ct-say" : undefined} />
  );
  const pick = (key: "role" | "size", label: string, options: string[]) => (
    <select name={key} aria-label={label} value={note[key]} onChange={set(key)} style={wide(note[key], 11)}>
      <option value="">choose</option>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
  const problems = Object.values(errors).filter(Boolean);
  const left = 5 - filled;

  /** Tabbing to an address that is off to the side scrolls the flight to it. */
  const reveal = (i: number) => {
    const el = flight.current!;
    if (!("ready" in el.dataset)) return;
    const r = track.current!.children[i].getBoundingClientRect();
    if (r.left >= 0 && r.left < window.innerWidth * 0.7) return;
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top + [0.05, 0.5, 1][i] * FLIGHT * view.current!.clientHeight });
  };
  const stop = (i: number) => ({ className: "ct-stop", style: { "--at": STOPS[i], "--big": BIG[i], "--tall": TALL[i] } as React.CSSProperties, onFocus: () => reveal(i) });

  return (
    <>
      <canvas ref={sky} className="ct-sky" aria-hidden="true" />
      <section className="ct-letter" style={{ "--pen": pen.style.fontFamily } as React.CSSProperties}>
        <h1>Write us a note.</h1>
        <div ref={dock} className="ct-dock" aria-hidden="true" />
        <form ref={form} noValidate onSubmit={(e) => { e.preventDefault(); send("WhatsApp"); }}>
          <p>Dear ParaLearn,</p>
          <p>
            My name is {line("name", "Your name", 13, "name")}. I am {article(note.role)} {pick("role", "Your role (optional)", ROLES)}{" "}
            at {line("school", "Your school’s name", 18, "organization")}, a school with {pick("size", "Number of students (optional)", SIZES)} students.
          </p>
          <label htmlFor="ct-message">What I need is:</label>
          <textarea id="ct-message" name="message" rows={2} maxLength={1000} value={note.message} onChange={set("message")}
            aria-invalid={!!errors.message} aria-describedby={errors.message ? "ct-say" : undefined} />
          <div className="ct-foot">
            <button type="submit" className="pl-button">Send on WhatsApp</button>
            <button type="button" className="pl-link" onClick={() => send("email")}>Send by email</button>
            <p id="ct-say" className="ct-say" role="status" data-bad={problems.length ? "" : undefined}>
              {problems.length ? problems.join(" ") : opened ? `Your note is waiting in ${opened}. Press send there and it reaches us.` : ""}
            </p>
          </div>
        </form>
        <p className="ct-folds" aria-hidden="true">{opened ? "Off it goes." : left === 5 ? "Five blanks, five folds." : left ? `${left} ${left === 1 ? "fold" : "folds"} to go.` : "Ready to fly."}</p>
      </section>

      <section ref={flight} className="ct-flight" aria-label="Other ways to reach us">
        <div ref={view} className="ct-view">
          <canvas ref={clouds} className="ct-clouds" aria-hidden="true" />
          <div ref={track} className="ct-track">
            <div {...stop(0)}>
              <h2>WhatsApp or call</h2>
              <a className="ct-big" href={`https://wa.me/${PHONE}`} target="_blank" rel="noopener noreferrer">+234 814 887 6125</a>
              <p><a className="pl-link" href={`tel:+${PHONE}`}>Call this number</a></p>
            </div>
            <div {...stop(1)}>
              <h2>Email</h2>
              <a className="ct-big" href={`mailto:${EMAIL}`}>{EMAIL}</a>
            </div>
            <div {...stop(2)}>
              <h2>Office</h2>
              <b>Port Harcourt</b>
              <p>Rivers State. Visits by appointment.</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
