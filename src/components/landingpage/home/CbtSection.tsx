"use client";

import { marker } from "./hands";
import { CLASS, STUDENTS, seeded } from "./classData";
import { Facts, PlayButton } from "./Service";
import { span, useScene } from "./useScene";

const QUESTIONS = 40;
const CODE = "MATH-8842";
const LEAVER = 22;
const LEAVES = [52, 64, 76]; // three tab switches; the third locks the paper
const START = 34;
const END = 128;

/** Each desk: when the student sits, how fast they work, what they score. */
const DESKS = (() => {
  const rand = seeded(8842);
  return CLASS.map((s) => {
    const finish = 98 + Math.floor(rand() * 20);
    return { name: s.name.split(" ")[0], sits: 12 + Math.floor(rand() * 18), finish, score: Math.round((s.totals[0] / 100) * QUESTIONS) };
  });
})();

/** The exam hall from the invigilator's side: everyone's paper, live. */
export function Hall() {
  const { ref, t, toggle, label } = useScene<HTMLDivElement>(END);
  let writing = 0, submitted = 0;
  const away = LEAVES.filter((at) => t >= at).length;
  const locked = away === LEAVES.length;

  const desks = DESKS.map((d, i) => {
    const seated = t >= d.sits;
    const isLeaver = i === LEAVER;
    const until = isLeaver ? Math.min(t, LEAVES[2]) : t;
    const answered = Math.round(span(until, START, d.finish) * QUESTIONS);
    const state = !seated ? "empty" : isLeaver && locked ? "locked" : t >= d.finish && !isLeaver ? "done" : "writing";
    if (state === "writing") writing++;
    if (state === "done") submitted++;
    return (
      <li key={d.name} data-state={state} data-away={isLeaver && !locked && away ? "" : undefined}>
        <i style={{ transform: `scaleY(${answered / QUESTIONS})` }} />
        <span>{d.name}</span>
        <b>{state === "empty" ? "" : state === "done" ? d.score : state === "locked" ? "Locked" : answered}</b>
      </li>
    );
  });

  return (
    <>
      <div ref={ref} className="pl-hall" role="img"
        aria-label={`An exam hall seen by the invigilator. ${STUDENTS} candidates join with a code and answer ${QUESTIONS} questions. One switches tabs three times and is locked out. The rest submit and are marked.`}>
        <div className="pl-board">
          <span>Exam code</span>
          <strong>{CODE}</strong>
          <dl>
            <div><dt>Writing</dt><dd>{writing}</dd></div>
            <div><dt>Submitted</dt><dd>{submitted}</dd></div>
            <div data-red={locked ? "" : undefined}><dt>Locked</dt><dd>{locked ? 1 : 0}</dd></div>
          </dl>
          <small>{submitted ? `Violet: marked, score out of ${QUESTIONS}` : `On each desk: questions answered, out of ${QUESTIONS}`}</small>
          <p className={marker.className} data-on={away ? "" : undefined}>
            {DESKS[LEAVER].name} left the exam {["once", "once", "twice", "3 times"][away]}.{locked && " Paper locked."}
          </p>
        </div>
        <ol>{desks}</ol>
      </div>
      <PlayButton label={label} what="exam hall" onClick={toggle} />
    </>
  );
}

export default function CbtSection() {
  return (
    <section className="pl-cbt" id="cbt">
      <div className="pl-cbt-head">
        <h2>ParaLearn CBT runs the exam hall.</h2>
        <div>
          <p>
            Share one code. Candidates open the exam on any computer or phone, and you watch every paper from your own
            screen. Objective answers are marked the moment a paper goes in.
          </p>
          <p className="pl-open"><a href="https://cbt.pln.ng">Open ParaLearn CBT</a><span>cbt.pln.ng</span></p>
        </div>
      </div>

      <Hall />

      <Facts
        who="Schools, tutors and exam centres. In an open exam, candidates need only the code and their name."
        give="Your questions: typed in, taken from your question bank, or drafted by AI from your own notes."
        get="Marked papers and a record of who left the exam. A school can send the scores to its ParaLearn report cards."
      />
    </section>
  );
}
