"use client";

import Link from "next/link";
import { AMINA, CLASS, STUDENTS, SUBJECTS, averageOf, gradeOf, ordinal } from "./classData";
import { Facts, PlayButton } from "./Service";
import { useScene } from "./useScene";

const OFF = 10;
const FIRST = 20;
const BACK = FIRST + STUDENTS + 14;
const SENT = BACK + 12;
const END = SENT + 6;
const LINES = 9;

/** A result sheet goes in, the internet goes off, and the report cards still come out. */
export function Bench() {
  const { ref, t, toggle, label } = useScene<HTMLDivElement>(END);
  const made = Math.min(STUDENTS, Math.max(0, t - FIRST));
  const offline = t >= OFF && t < BACK;
  const sent = t >= SENT;
  // The sheet scrolls up under the reading line as each student's card is made
  const top = Math.min(STUDENTS - LINES, Math.max(0, made - 5));

  return (
    <>
      <div ref={ref} className="pl-bench" role="img"
        aria-label={`An Excel sheet of ${STUDENTS} students is opened. The internet goes off, and ${STUDENTS} report cards are still made on the laptop. When the internet returns, the scores are sent to ParaLearn.`}>
        <div className="pl-wire" data-offline={offline ? "" : undefined} data-sent={sent ? "" : undefined}>
          <span>This laptop</span>
          <i><b /></i>
          <em>{offline ? "No internet" : sent ? "Scores sent" : t >= BACK ? "Sending scores" : "Connected"}</em>
          <i><b /></i>
          <span>ParaLearn</span>
        </div>

        <div className="pl-xls">
          <header><b>JSS 2A.xlsx</b></header>
          <div className="pl-xls-row" data-head=""><span>Name</span><span>1st CA</span><span>2nd CA</span><span>Exam</span></div>
          <div className="pl-xls-view" style={{ "--lines": LINES } as React.CSSProperties}>
            <div style={{ transform: `translateY(${(-top * 100) / STUDENTS}%)` }}>
              {CLASS.map((s, i) => (
                <div className="pl-xls-row" key={s.name} data-made={i < made ? "" : undefined}>
                  <span>{s.name}</span>{s.scores[0].map((v, j) => <span key={j}>{v}</span>)}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="pl-deal">
          {CLASS.map((s, i) => (
            <div key={s.name} className="pl-slip" data-on={i < made ? "" : undefined} style={{ "--i": i } as React.CSSProperties}>
              {/* Only the top of the pile can be read. Phones deal every fourth card, so theirs is filled in too. */}
              {(i === made - 1 || i === Math.floor((made - 1) / 4) * 4 || i === AMINA) && (
                <>
                  <header><b>{s.name}</b><span>JSS 2A</span></header>
                  {SUBJECTS.slice(0, 7).map(([name], j) => (
                    <p key={name}><span>{name}</span><b>{s.totals[j]}</b><b>{gradeOf(s.totals[j])}</b></p>
                  ))}
                  <footer><span>Average {averageOf(s.sum)}</span><strong>{ordinal(s.rank + 1)}</strong></footer>
                </>
              )}
            </div>
          ))}
          <p className="pl-made"><b>{made}</b> of {STUDENTS} report cards</p>
        </div>
      </div>
      <PlayButton label={label} what="report cards" onClick={toggle} />
    </>
  );
}

export default function ResultsSection() {
  return (
    <section className="pl-res" id="results">
      <h2>ParaLearn Results prints the report cards, even with no internet.</h2>

      <Bench />

      <div className="pl-res-foot">
        <div>
          <p>
            It runs on the school’s own laptop. You need internet the first time you sign in, and again when you want to
            send the scores up. Everything between works without it.
          </p>
          <p className="pl-open"><a href="https://rms.pln.ng">Open ParaLearn Results</a><span>rms.pln.ng</span></p>
          <p>
            Running a university? Faculties, courses, exam halls and timetables have their own version.{" "}
            <Link href="/contact">Ask us about it</Link>.
          </p>
        </div>
        <Facts
          who="Any school with a term’s scores to turn into report cards, on the portal or not."
          give="An Excel or CSV score sheet. It can make blank ones for your teachers to fill."
          get="Totals, grades and positions worked out, mistakes in the sheet pointed out, and a PDF of report cards for each class."
        />
      </div>
    </section>
  );
}
