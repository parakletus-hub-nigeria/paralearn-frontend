"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import SiteLayout from "../home/SiteLayout";
import ClaimSchool from "../home/ClaimSchool";
import { biro, marker } from "../home/hands";
import { AMINA, CLASS, STUDENTS, SUBJECTS, aminaPosition, averageOf, gradeOf, ordinal } from "../home/classData";

const amina = CLASS[AMINA];
const TESTS = amina.scores[0][0] + amina.scores[0][1];

/** Four people touch a report card. The visitor plays each in turn. */
function Relay() {
  const [mark, setMark] = useState("");
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const list = useRef<HTMLOListElement>(null);
  const actions = useRef<(HTMLButtonElement | null)[]>([]);

  const exam = Number(mark);
  const saved = step > 0;
  const total = TESTS + exam;
  const place = aminaPosition(total);
  const average = averageOf(amina.sum - amina.totals[0] + total);

  const save = () => {
    if (mark.trim() === "" || !Number.isInteger(exam) || exam < 0 || exam > 60) {
      setError("Type a whole number from 0 to 60.");
      return;
    }
    next(1);
  };
  const next = (to: number) => {
    setError("");
    setStep(to);
    // Keep keyboard users on the next person's button
    requestAnimationFrame(() => {
      actions.current[to]?.focus({ preventScroll: true });
      // On a phone the steps and the card are stacked; line them up on one screen
      if (window.matchMedia("(max-width: 819px)").matches) list.current?.scrollIntoView({ block: "start" });
    });
  };

  const people = [
    {
      who: "Subject teacher", todo: "Mark the exam and type the score.", done: `Typed ${mark || 0}. The total worked itself out.`,
      act: (
        <form onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
          <label htmlFor="pl-exam">Amina’s maths exam, out of 60</label>
          <input id="pl-exam" inputMode="numeric" maxLength={2} autoComplete="off" value={mark} aria-invalid={!!error} aria-describedby="pl-exam-error"
            onChange={(e) => { setMark(e.target.value.replace(/\D/g, "")); setError(""); }} />
          <button type="submit" className="pl-button">Save the mark</button>
          <small id="pl-exam-error" role="alert">{error}</small>
        </form>
      ),
    },
    {
      who: "Class teacher", todo: "Look over the finished card and sign it.", done: "Checked and signed.",
      act: <button type="button" ref={(el) => { actions.current[1] = el; }} className="pl-button" onClick={() => next(2)}>Sign the card</button>,
    },
    {
      who: "Head teacher", todo: "Publish it. Until then, nobody at home can see it.", done: "Published. Wrong ones go back with a note.",
      act: <button type="button" ref={(el) => { actions.current[2] = el; }} className="pl-button" onClick={() => next(3)}>Publish</button>,
    },
    {
      who: "Parent", todo: step < 3 ? "Open the card on a phone." : `It’s here. Amina came ${ordinal(place)} of ${STUDENTS}, with ${total} in Mathematics.`, done: "",
      act: <button type="button" ref={(el) => { actions.current[3] = el; }} className="pl-link" onClick={() => { setMark(""); setStep(0); }}>Pass another card round</button>,
    },
  ];

  return (
    <section className="pl-relay">
      <div className="pl-relay-copy">
        <h1>From the teacher’s pen to the parent’s phone.</h1>
        <p className="pl-lead">Four people handle a report card. Be each of them.</p>
        <ol ref={list}>
          {people.map((p, i) => (
            <li key={p.who} data-state={i < step ? "done" : i === step ? "now" : "later"} aria-current={i === step ? "step" : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M4.500 13 Q8 16 9.500 19.500 Q13 10 20 4.500" /></svg>
              <h2>{p.who}</h2>
              <p>{i < step ? p.done : p.todo}</p>
              {i === step && <div className="pl-act">{p.act}</div>}
            </li>
          ))}
        </ol>
      </div>

      <div className="pl-card-wrap">
        <div className="pl-card" data-step={step}>
          <header><b>Your School’s Name</b><span>First term</span></header>
          <div className="pl-card-top">
            <div><b>{amina.name}</b><span>JSS 2A</span></div>
            <div><b>{saved ? ordinal(place) : "–"}</b><span>of {STUDENTS}</span></div>
          </div>
          <table>
            <caption className="pl-sr">Amina Yusuf’s report card</caption>
            <thead className="pl-sr"><tr><th>Subject</th><th>Total</th><th>Grade</th></tr></thead>
            <tbody>
              {SUBJECTS.map(([name], j) => {
                const value = j ? amina.totals[j] : total;
                const blank = !j && !saved;
                return (
                  <tr key={name} data-hot={j ? undefined : ""}>
                    <th scope="row">{name}</th><td>{blank ? "" : value}</td><td>{blank ? "" : gradeOf(value)}</td>
                  </tr>
                );
              })}
              <tr className="pl-avg"><th scope="row">Average</th><td>{saved ? average : ""}</td><td /></tr>
            </tbody>
          </table>
          <div className="pl-sign"><span className={biro.className}>{step > 1 ? "B. Okafor" : ""}</span><small>Class teacher</small></div>
          <div className={`pl-stamp ${marker.className}`} aria-hidden="true">Published</div>
        </div>
      </div>
    </section>
  );
}

const TERM: [when: string, what: string, how: string][] = [
  ["Before term", "Set up the school", "Five short steps: the school year, classes, subjects, grades and your report card design. Then upload staff and students from a spreadsheet."],
  ["Every morning", "Take the register", "Present, absent or late. One tap marks the whole class, and the office sees it straight away."],
  ["Any week", "Prepare lessons", "SabiNote drafts the lesson note for the week you are teaching, ready to read through and print. On sabinote.pln.ng you can edit it too, and download a PDF or Word file."],
  ["Test weeks", "Run the tests", "Tests on a computer mark themselves. Tests on paper are typed in once, by whoever marked them."],
  ["Exam weeks", "Keep exams honest", "Students who keep leaving the exam screen are flagged, and their paper closes."],
  ["Last week", "Send the results home", "The broadsheet adds itself up. Class teachers sign, the head publishes, and the card goes to parents."],
];

const ROLES: [job: string, office: boolean, teacher: boolean, student: boolean][] = [
  ["Enter marks", true, true, false],
  ["Take the register", true, true, false],
  ["Write comments", true, true, false],
  ["Set computer tests", true, true, false],
  ["Sit computer tests", false, false, true],
  ["Sign report cards", false, true, false],
  ["Publish report cards", true, false, false],
  ["Open a published card", true, true, true],
];

const Tick = ({ on, who }: { on: boolean; who: string }) => (
  <td data-who={who}>
    {on ? <svg viewBox="0 0 24 24" role="img" aria-label="Yes"><path pathLength={1} d="M4.500 13 Q8 16 9.500 19.500 Q13 10 20 4.500" /></svg> : <span className="pl-sr">No</span>}
  </td>
);

export default function ProductPage() {
  const page = useRef<HTMLDivElement>(null);

  // Tick each week and each row off as it is read
  useEffect(() => {
    const rows = page.current!.querySelectorAll("[data-tick]");
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.setAttribute("data-ticked", ""); seen.unobserve(e.target); } }),
      { rootMargin: "0px 0px -22% 0px" },
    );
    rows.forEach((r) => seen.observe(r));
    return () => seen.disconnect();
  }, []);

  return (
    <SiteLayout>
      <div ref={page}>
        <Relay />

        <section className="pl-term">
          <h2>One term, ticked off.</h2>
          <ol>
            {TERM.map(([when, what, how]) => (
              <li key={when} data-tick="">
                <span>{when}</span>
                <h3>{what}<svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d="M4.500 13 Q8 16 9.500 19.500 Q13 10 20 4.500" /></svg></h3>
                <p>{how}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="pl-roles">
          <div>
            <h2>Everyone gets their own desk.</h2>
            <p>It all runs in a web browser, on a laptop, a tablet or a phone. The results app also works without internet and sends everything when the network comes back.</p>
            <p>Running a university? There is a separate version for faculties and departments. <Link href="/contact">Ask us about it</Link>.</p>
          </div>
          <table>
            <thead><tr><th scope="col"><span className="pl-sr">Job</span></th><th scope="col">Office</th><th scope="col">Teachers</th><th scope="col">Students</th></tr></thead>
            <tbody>
              {ROLES.map(([job, office, teacher, student]) => (
                <tr key={job} data-tick="">
                  <th scope="row">{job}</th><Tick on={office} who="Office" /><Tick on={teacher} who="Teachers" /><Tick on={student} who="Students" />
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <ClaimSchool />
      </div>
    </SiteLayout>
  );
}
