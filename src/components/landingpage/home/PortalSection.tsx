"use client";

import Link from "next/link";
import { AMINA, CLASS, seeded } from "./classData";
import { Facts, PlayButton } from "./Service";
import { WEEKS } from "./TermMap";
import { useScene } from "./useScene";

const DAYS = WEEKS * 5;
const DAY = 14;
const ROW = 40;
const names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

/** Ten lines of the class register, each with a few days missed. */
const REGISTER = (() => {
  const rand = seeded(13);
  return [...CLASS.slice(0, 9), CLASS[AMINA]].map((s) => {
    const missed = new Set(Array.from({ length: Math.floor(rand() * 5) }, () => Math.floor(rand() * DAYS)));
    let ticks = "", crosses = "";
    for (let d = 0; d < DAYS; d++) {
      const cx = d * DAY + DAY / 2;
      const cy = ROW / 2 + (rand() - 0.5) * 4;
      if (missed.has(d)) crosses += `M${cx - 4} ${cy - 5} l8 10 m0 -10 l-8 10`;
      else ticks += `M${cx - 4} ${cy} l3 5 l6 ${-10 - rand() * 3}`;
    }
    return { name: s.name, missed, ticks, crosses };
  });
})();

/** The main product. Its register fills itself in, one school day at a time. */
export default function PortalSection() {
  const { ref, t: day, toggle, label } = useScene<HTMLDivElement>(DAYS);
  const over = day >= DAYS;

  return (
    <section className="pl-portal" id="portal">
      <div className="pl-portal-head">
        <div>
          <h2>The school portal keeps the daily record.</h2>
          <p>
            The office, the teachers and the students all sign in at your school’s own address. Registers, scores and
            comments collect there all term, so report cards are not a fresh job in the last week.
          </p>
          <p className="pl-open"><Link href="/auth/signup">Register your school</Link><span>yourschool.pln.ng</span></p>
        </div>
        <Facts
          who="Primary and secondary schools."
          give="Your student and teacher lists, once, from Excel or CSV. Then the register and scores as the term goes."
          get="Attendance counts, the class broadsheet, and report cards you approve and publish to students."
        />
      </div>

      <div ref={ref} className="pl-book" style={{ "--at": day / DAYS } as React.CSSProperties}
        role="img" aria-label={`A class register filling in over ${WEEKS} weeks, with each student’s days present counted at the end of the row.`}>
        <div className="pl-book-top">
          <b>JSS 2A register</b>
          <span>{over ? "End of term" : `Week ${Math.floor(day / 5) + 1}, ${names[day % 5]}`}</span>
          <em>Days present</em>
        </div>
        {REGISTER.map((r) => {
          const present = Array.from({ length: day }, (_, d) => d).filter((d) => !r.missed.has(d)).length;
          return (
            <div className="pl-book-row" key={r.name}>
              <span>{r.name.split(" ")[0]}<i> {r.name.split(" ")[1]}</i></span>
              <div>
                <svg viewBox={`0 0 ${DAYS * DAY} ${ROW}`} preserveAspectRatio="none">
                  <path className="weeks" d={Array.from({ length: WEEKS }, (_, w) => `M${w * 5 * DAY} 0 V${ROW}`).join("")} />
                  <path className="tick" d={r.ticks} /><path className="cross" d={r.crosses} />
                </svg>
              </div>
              <b data-done={over ? "" : undefined}>{present}</b>
            </div>
          );
        })}
      </div>
      <PlayButton label={label} what="register" onClick={toggle} />
    </section>
  );
}
