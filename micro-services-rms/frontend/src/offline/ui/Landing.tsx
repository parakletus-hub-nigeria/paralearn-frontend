"use client";

import React from "react";
import "@/components/landingpage/home/home.css";
import "@/components/landingpage/home/pages.css";
import "@/components/landingpage/home/service-pages.css";
import "@/components/landingpage/home/results/results.css";
import { marker } from "@/components/landingpage/home/hands";
import RedLine from "@/components/landingpage/home/results/RedLine";
import { ServiceFooter, ServiceNav } from "@/components/landingpage/home/ServiceFrame";

/**
 * Public landing page for rms.pln.ng, shown to signed-out visitors: what goes wrong
 * on a report card, then the same card made from the score sheet.
 * Every claim here is checked against the code: grading.ts (A to F bands, shared positions,
 * comments written from the average), parseWorkbook.ts (one tab per class, Teacher Data tab,
 * warnings), reportCardPdf.ts (one booklet per class, Noto for Yoruba and Igbo letters),
 * k12.ts (scores sent when online).
 */

/** Real warnings; the guide lists them all */
const CHECKS = [
  ["A 1st CA of 25, when it is out of 20", "The score, the most it can be, and whose it is", "Ask the teacher"],
  ["Three scores that add up to 104", "The subject and the total", "One of them is wrong"],
  ["A student missing from the maths sheet", "Who is missing, and from which subject", "Left off the list?"],
  ["The same name twice on one tab", "Both rows, by number", "Same person?"],
  ["“abs” typed where a score should be", "The student and the subject. The box is treated as blank", "Leave it empty"],
] as const;

const FAQ = [
  {
    q: "Do we need internet?",
    a: "Only once, to sign in or create your school account. After that you can open result sheets and print report cards with no internet. Scores are sent to ParaLearn the next time the laptop is online.",
  },
  {
    q: "What kind of result sheet can we use?",
    a: "An Excel file (.xlsx or .xls) or a CSV, with one tab per class and 1st CA, 2nd CA and Exam columns under each subject. Inside the app there is a template you can download and fill in.",
  },
  {
    q: "How are grades and positions worked out?",
    a: "Each subject is out of 100: A is 70 to 100, B 60 to 69, C 50 to 59, D 45 to 49, E 40 to 44 and F below 40. Students with the same score share a position, so two second places are followed by fourth.",
  },
  {
    q: "Can the card show comments, behaviour and attendance?",
    a: "Yes. Add a Teacher Data tab to the sheet with ratings, attendance and the class teacher's comment. Where a comment is left blank, one is written from the student's average.",
  },
  {
    q: "Will names with Yoruba or Igbo letters print correctly?",
    a: "Yes. Letters such as ọ, ẹ, ṣ and á print as they are typed in the sheet.",
  },
  {
    q: "Can we use our own colour and logo?",
    a: "Yes. Set your school name, motto, logo and colour once. If the colour is too light to read, the text on the card is printed in a darker shade of it.",
  },
];

export default function Landing({ onSignIn, onCreate }: { onSignIn: () => void; onCreate: () => void }) {
  return (
    <div className="pl-home sv sv-rms">
      <ServiceNav
        name="Results" home="/" links={[["Mistakes it finds", "#checks"], ["Questions", "#faq"], ["Guide", "#/guide"]]}
        signIn={<button type="button" className="pl-cell" onClick={onSignIn}><span>Sign in</span></button>}
        go={<button type="button" className="pl-cell pl-nav-go" onClick={onCreate}>Start<i> with your school</i></button>}
      />
      <main>
        <RedLine>
          <h1>There is a mistake on this report card.</h1>
          <p>ParaLearn Results makes report cards from your Excel score sheet, so nobody copies or adds up by hand. It works without internet.</p>
          <div className="pl-actions">
            <button type="button" className="pl-button" onClick={onCreate}>Create school account</button>
            <button type="button" className="pl-link" onClick={onSignIn}>Sign in</button>
          </div>
        </RedLine>

        <section className="rp-checks" id="checks">
          <span id="more" />
          <h2>It reads the sheet before it prints.</h2>
          <p>Mistakes in the score sheet are listed with the class and the student, so the teacher can find them. You decide what to fix.</p>
          <ol>
            {CHECKS.map(([wrong, says, fix]) => (
              <li key={wrong}><h3><span className="rp-under">{wrong}</span></h3><p>It tells you: {says.charAt(0).toLowerCase() + says.slice(1)}. <b className={marker.className}>{fix}</b></p></li>
            ))}
          </ol>
        </section>

        <section className="rp-faq" id="faq">
          <h2>Questions schools ask.</h2>
          <div>
            {FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
            <a href="#/guide" className="pl-link">Read the full guide</a>
          </div>
        </section>

        <section className="rp-end">
          <h2>Get this term’s report cards done.</h2>
          <svg viewBox="-140 -140 280 280" aria-hidden="true" fill="none" stroke="#9a63e6"><circle r="128" strokeWidth="9" /><circle r="94" strokeWidth="4" /><path d="M-48 4L-14 42L54 -44" strokeWidth="22" /></svg>
          <p>Your school does not have to be on ParaLearn already. If it is, sign in with the same account.</p>
          <div className="pl-actions">
            <button type="button" className="pl-button" onClick={onCreate}>Create school account</button>
            <button type="button" className="pl-link" onClick={onSignIn}>Sign in</button>
          </div>
        </section>
      </main>
      <ServiceFooter links={<><a href="#/guide">Guide</a><button type="button" className="pl-link" onClick={onSignIn}>Sign in</button><a href="https://cbt.pln.ng">ParaLearn CBT</a></>} />
    </div>
  );
}
