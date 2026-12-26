"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { routespath } from "@/lib/routepath";
import type { AppDispatch, RootState } from "@/reduxToolKit/store";
import { generateLesson } from "@/reduxToolKit/lessonGenerator/lessonGeneratorThunks";
import { clearCurrentLesson } from "@/reduxToolKit/lessonGenerator/lessonGeneratorSlice";
import "./home/home.css";
import "./home/pages.css";
import "./home/services.css";
import "./home/service-pages.css";
import { biro } from "./home/hands";
import { SketchHero, ServiceFooter, ServiceNav, Steps } from "./home/ServiceFrame";
import { TEACHER } from "./home/sketches";

const TOPIC = "Simple interest";
/** An example, shortened. The headings are the ones SabiNote puts in a note. */
const NOTE: [heading: string, lines: string[]][] = [
  ["Introduction", ["Musa borrows ₦5,000 and pays back ₦5,500. Ask the class what the extra ₦500 is for."]],
  ["Learning objectives", ["Say what principal, rate and time mean.", "Work out simple interest from all three."]],
  ["Teaching points", ["Interest = principal × rate × time ÷ 100"]],
  ["Examples", ["₦20,000 at 5% a year for 3 years: 20,000 × 5 × 3 ÷ 100 = ₦3,000"]],
  ["Student activities", ["In pairs, compare two loans and choose the cheaper one."]],
  ["Exit ticket", ["Find the interest on ₦8,000 at 10% a year for 2 years."]],
];

const STEPS: [string, string][] = [
  ["You write one line.", "Pick the class, the subject, the week and how long the lesson is. Then type the topic."],
  ["It plans the teaching.", "How to open the lesson, what students should be able to do by the end, and the points to teach."],
  ["Then what the class does.", "Worked examples to put on the board, and activities for the students."],
  ["And how you know they got it.", "Questions to ask in class, an exit ticket and a longer assessment. Print the note or save it as a PDF."],
];
/** How many parts of the note are written by the end of each step. */
const WRITTEN = [0, 3, 5, 6];

/** The headings SabiNote puts in a note, as its note page shows them. */
const PARTS = [
  "Learning objectives", "Introduction", "Teaching points", "Key vocabulary", "Examples", "Student activities", "Conclusion",
  "Formative assessment", "Exit ticket", "Summative assessment", "Assessment rubric", "Success criteria", "Digital resources", "Physical materials", "Textbook references",
];

const FIELDS = [
  ["subject", "Subject", "Mathematics"], ["grade", "Class", "JSS 1"], ["topic", "Topic", "Simple interest"],
] as const;

/** Writes one real note without an account. The note is not saved. */
function TryIt({ onClose, dialog }: { onClose: () => void; dialog: React.RefObject<HTMLDialogElement | null> }) {
  const dispatch = useDispatch<AppDispatch>();
  const { generating, currentLesson, error } = useSelector((s: RootState) => s.lessonGenerator);
  const [form, setForm] = useState({ subject: "Mathematics", grade: "JSS 1", topic: "" });
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSent(true);
    await dispatch(generateLesson({ ...form, term: "First", week: 1, curriculum: "NERDC" }));
  };
  const done = sent && currentLesson && !generating;

  return (
    <dialog ref={dialog} className="sv-try" aria-labelledby="sv-try-title" onClose={() => { setSent(false); onClose(); }}>
      <button type="button" className="pl-link" onClick={() => dialog.current?.close()}>Close</button>
      {done ? (
        <>
          <h2 id="sv-try-title">Your note on {currentLesson.topic} is written.</h2>
          <p>{currentLesson.subject}, {currentLesson.grade}. Create an account to write notes you can open, keep and print.</p>
          <Link href={routespath.SABINOTE_REGISTER} className="pl-button">Create an account</Link>
        </>
      ) : (
        <form onSubmit={submit}>
          <h2 id="sv-try-title">Try it on your next topic.</h2>
          <p>No account needed. The note is not saved.</p>
          {FIELDS.map(([key, label, hint]) => (
            <label key={key}>{label}
              <input required value={form[key]} placeholder={hint} autoFocus={key === "topic"} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </label>
          ))}
          <button type="submit" className="pl-button" disabled={generating} aria-busy={generating}>{generating ? "Writing the note" : "Write the note"}</button>
          <p role="alert" className="sv-error">{sent && !generating && error ? `The note was not written: ${error}` : ""}</p>
        </form>
      )}
    </dialog>
  );
}

export default function SabiNoteLanding() {
  const dispatch = useDispatch<AppDispatch>();
  const dialog = useRef<HTMLDialogElement>(null);
  const openTry = () => dialog.current?.showModal();

  return (
    <div className="pl-home sv sv-sabi">
      <ServiceNav
        name="SabiNote" home="/" links={[["What is in a note", "#more"]]}
        signIn={<Link href={routespath.SABINOTE_LOGIN} className="pl-cell"><span>Log in</span></Link>}
        go={<Link href={routespath.SABINOTE_REGISTER} className="pl-cell pl-nav-go">Sign up</Link>}
      />
      <main>
        <SketchHero
          sketch={TEACHER} steps={STEPS.length}
          inside={(step) => (
            <div className="sv-exam">
              <Steps items={STEPS} step={step} />
              <div className="pl-lesson" aria-hidden="true">
                <div className="pl-lesson-top"><span>JSS 2</span><span>Mathematics</span><span>Week 5</span><span>40 minutes</span></div>
                <div className="pl-topic"><span>Topic</span><b className={biro.className}>{TOPIC}</b></div>
                {NOTE.map(([heading, lines], i) => (
                  <div key={heading} className="pl-lesson-part sv-part" data-on={i < WRITTEN[step] ? "" : undefined} style={{ "--i": i - (WRITTEN[step - 1] ?? 0) } as React.CSSProperties}>
                    <strong>{heading}</strong><div>{lines.map((line) => <p key={line}>{line}</p>)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        >
          <h1>You bring the topic. SabiNote writes the lesson note.</h1>
          <p>For Nigerian teachers, planned to the NERDC curriculum.</p>
          <div className="pl-actions">
            <Link href={routespath.SABINOTE_REGISTER} className="pl-button">Create an account</Link>
            <button type="button" className="pl-link" onClick={openTry}>Try one topic first</button>
          </div>
        </SketchHero>

        <section className="sv-parts" id="more">
          <h2>What is in a note</h2>
          <ul>{PARTS.map((p) => <li key={p}>{p}</li>)}</ul>
          <div>
            <p>Notes are planned to the NERDC curriculum, for any week from 1 to 13 and lessons of 30 minutes to two hours.</p>
            <p>It is a draft, and it can be wrong. Read it through before class, the way you would check a note from a colleague.</p>
          </div>
        </section>

        <section className="sv-end">
          <h2>What are you teaching on Monday?</h2>
          <p>Your school does not have to be on ParaLearn. Any teacher can sign up.</p>
          <div className="pl-actions">
            <Link href={routespath.SABINOTE_REGISTER} className="pl-button">Create an account</Link>
            <button type="button" className="pl-link" onClick={openTry}>Try one topic first</button>
          </div>
        </section>
      </main>
      <ServiceFooter links={<><Link href={routespath.SABINOTE_LOGIN}>Log in</Link><Link href={routespath.SABINOTE_REGISTER}>Sign up</Link></>} />
      <TryIt dialog={dialog} onClose={() => dispatch(clearCurrentLesson())} />
    </div>
  );
}
