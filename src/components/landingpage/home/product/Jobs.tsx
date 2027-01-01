"use client";

import Link from "next/link";
import { useState } from "react";

const PEOPLE = [
  ["office", "in the office", "Setting up takes five short steps: the school year, classes, subjects, grades and your report card design."],
  ["teacher", "a teacher", "SabiNote also drafts the lesson note for the week you are teaching, ready to read through and correct."],
  ["student", "a student", "In a computer test, leave the exam screen too often and it is flagged, and the paper closes."],
] as const;
type Who = (typeof PEOPLE)[number][0];

const JOBS: [job: string, who: Who[]][] = [
  ["Enter marks", ["office", "teacher"]],
  ["Take the register", ["office", "teacher"]],
  ["Write comments", ["office", "teacher"]],
  ["Set computer tests", ["office", "teacher"]],
  ["Sit computer tests", ["student"]],
  ["Sign report cards", ["teacher"]],
  ["Publish report cards", ["office"]],
  ["Open a published card", ["office", "teacher", "student"]],
];

/** Say who you are, and a pen crosses out the jobs that are not yours. */
export default function Jobs() {
  const [who, setWho] = useState<Who>("teacher");
  return (
    <section className="jb" data-who={who}>
      <fieldset>
        <legend><h2>Who does what? I am</h2></legend>
        <div>
          {PEOPLE.map(([id, label]) => (
            <label key={id}><input type="radio" name="who" value={id} checked={who === id} onChange={() => setWho(id)} /><span>{label}</span></label>
          ))}
        </div>
      </fieldset>
      <ul>
        {JOBS.map(([job, can], i) => {
          const mine = can.includes(who);
          return (
            <li key={job} data-off={mine ? undefined : ""} style={{ "--i": i } as React.CSSProperties}>
              <span>{job}<svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path pathLength={1} d="M0 6.500 C20 2 38 8 58 4.500 S88 3 100 5.500" /></svg></span>
              {!mine && <i className="pl-sr"> (not yours)</i>}
            </li>
          );
        })}
      </ul>
      <div className="jb-foot">
        <p aria-live="polite">{PEOPLE.find(([id]) => id === who)![2]}</p>
        <p>The results app also works without internet, and sends everything when the network comes back. Running a university? There is a separate version. <Link href="/contact">Ask us about it</Link>.</p>
      </div>
    </section>
  );
}
