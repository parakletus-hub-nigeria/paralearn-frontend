"use client";

import { Facts, PlayButton } from "./Service";
import { span, useScene } from "./useScene";

const TOPIC = "Simple interest";
/** An example, shortened. The headings are the ones on sabinote.pln.ng, where this section sends people. */
const NOTE: [heading: string, lines: string[]][] = [
  ["Objectives", ["Say what principal, rate and time mean.", "Work out simple interest from all three."]],
  ["Lesson presentation", ["Step 1: Musa borrows ₦5,000 and pays back ₦5,500. Ask the class what the extra ₦500 is for."]],
  ["Subject content", ["₦20,000 at 5% a year for 3 years: 20,000 × 5 × 3 ÷ 100 = ₦3,000"]],
  ["Board summary", ["Interest = principal × rate × time ÷ 100"]],
  ["Evaluation questions", ["Find the interest on ₦8,000 at 10% a year for 2 years. Answer: ₦1,600"]],
];
const PICKED = 3; // the week is circled
const TYPED = 16; // and its topic has come in from the scheme of work
const PER = 3; // characters written each beat
const starts: number[][] = [];
let clock = TYPED + 8;
for (const [, lines] of NOTE) {
  starts.push(lines.map((line) => { const at = clock; clock += Math.ceil(line.length / PER) + 2; return at; }));
  clock += 3;
}
const END = clock;

/** Text that keeps its full size while it is being written, so nothing jumps. */
const Written = ({ text, n }: { text: string; n: number }) => (
  <>{text.slice(0, n)}<span className="pl-unwritten">{text.slice(n)}</span></>
);

/** A teacher circles the week; the scheme of work gives the topic and the note writes itself. */
export default function SabiNoteSection() {
  const { ref, t, toggle, label } = useScene<HTMLDivElement>(END);
  const typed = Math.round(span(t, PICKED + 7, TYPED) * TOPIC.length);

  return (
    <section className="pl-sabi" id="sabinote">
      <div className="pl-sabi-copy">
        <h2>SabiNote writes the lesson note.</h2>
        <p>
          The teacher picks the week, and the topic comes from the scheme of work. SabiNote drafts the plan to check, then
          the full note to correct and take to class.
        </p>
        <Facts
          who="Any teacher. Your school does not have to be on ParaLearn."
          give="State, class, subject, term, week and lesson length."
          get="Objectives, lesson steps, worked examples, a board summary and questions with answers. Edit it, then download a PDF or Word file."
        />
        <p className="pl-open"><a href="https://sabinote.pln.ng">Open SabiNote</a><span>sabinote.pln.ng</span></p>
      </div>

      <div className="pl-lesson-side">
        <div ref={ref} className="pl-lesson" role="img" aria-label={`Example: a teacher picks week 5, the topic “${TOPIC}” comes from the scheme of work, and a lesson note is drafted under it.`}>
          <div className="pl-lesson-top">
            <span>JSS 2</span><span>Mathematics</span>
            <span className="pl-pick" data-on={t >= PICKED ? "" : undefined}>
              Week 5<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path pathLength={1} d="M22 6C46 -2 92 2 97 18C101 34 60 40 34 37C10 35 0 26 4 15C8 6 34 1 58 3" /></svg>
            </span>
            <span>40 minutes</span>
          </div>
          <div className="pl-topic">
            <span>Topic</span>
            <strong><Written text={TOPIC} n={typed} /></strong>
          </div>
          {NOTE.map(([heading, lines], i) => (
            <div key={heading} className="pl-lesson-part" data-on={t >= starts[i][0] - 2 ? "" : undefined}>
              <strong>{heading}</strong>
              <div>{lines.map((line, j) => <p key={line}><Written text={line} n={Math.max(0, (t - starts[i][j]) * PER)} /></p>)}</div>
            </div>
          ))}
        </div>
        <div className="pl-under"><PlayButton label={label} what="lesson note" onClick={toggle} /><small>An example note, shortened.</small></div>
      </div>
    </section>
  );
}
