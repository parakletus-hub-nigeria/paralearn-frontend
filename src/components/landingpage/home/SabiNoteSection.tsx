"use client";

import { biro } from "./hands";
import { Facts, PlayButton } from "./Service";
import { span, useScene } from "./useScene";

export const TOPIC = "Simple interest";
/** An example, shortened. The headings are the ones SabiNote puts in a note. */
export const NOTE: [heading: string, lines: string[]][] = [
  ["Introduction", ["Musa borrows ₦5,000 and pays back ₦5,500. Ask the class what the extra ₦500 is for."]],
  ["Learning objectives", ["Say what principal, rate and time mean.", "Work out simple interest from all three."]],
  ["Teaching points", ["Interest = principal × rate × time ÷ 100"]],
  ["Examples", ["₦20,000 at 5% a year for 3 years: 20,000 × 5 × 3 ÷ 100 = ₦3,000"]],
  ["Student activities", ["In pairs, compare two loans and choose the cheaper one."]],
  ["Exit ticket", ["Find the interest on ₦8,000 at 10% a year for 2 years."]],
];
const TYPED = 18;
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

/** A teacher writes one line; the lesson note writes the rest. */
export default function SabiNoteSection() {
  const { ref, t, toggle, label } = useScene<HTMLDivElement>(END);
  const typed = Math.round(span(t, 2, TYPED) * TOPIC.length);

  return (
    <section className="pl-sabi" id="sabinote">
      <div className="pl-sabi-copy">
        <h2>SabiNote writes the lesson note.</h2>
        <p>
          The teacher gives it a topic. It drafts the whole note to the NERDC curriculum, ready to read through and take
          to class.
        </p>
        <Facts
          who="Any teacher. Your school does not have to be on ParaLearn."
          give="Class, subject, topic, week and lesson length."
          get="Objectives, teaching points, worked examples, activities and assessment questions, to print or save as a PDF."
        />
        <p className="pl-open"><a href="https://sabinote.pln.ng">Open SabiNote</a><span>sabinote.pln.ng</span></p>
      </div>

      <div className="pl-lesson-side">
        <div ref={ref} className="pl-lesson" role="img" aria-label={`Example: a teacher writes the topic “${TOPIC}” and a full lesson note is drafted under it.`}>
          <div className="pl-lesson-top"><span>JSS 2</span><span>Mathematics</span><span>Week 5</span><span>40 minutes</span></div>
          <div className="pl-topic">
            <span>Topic</span>
            <b className={biro.className}><Written text={TOPIC} n={typed} /></b>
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
