"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "@/components/landingpage/home/home.css";
import "@/components/landingpage/home/pages.css";
import "@/components/landingpage/home/services.css";
import "@/components/landingpage/home/service-pages.css";
import { Hall } from "@/components/landingpage/home/CbtSection";
import { SketchHero, ServiceFooter, ServiceNav, Steps } from "@/components/landingpage/home/ServiceFrame";
import { STUDENT } from "@/components/landingpage/home/sketches";

/** Every claim here is true of the shipped product (see CBT_DESIGN_GUIDE.md §4). */
const STEPS: [string, string][] = [
  ["Every answer is saved as it is picked.", "It is kept on the candidate’s computer first, then sent to ParaLearn."],
  ["The network drops. The exam carries on.", "Answers wait on the computer and go up when the connection returns. The clock comes from the server, so a reload does not reset it."],
  ["Leaving the exam is counted.", "Questions and options can be shuffled for each candidate. You set how many tab switches are allowed. At the limit, the paper submits and locks."],
  ["Handed in, and already marked.", "Objective questions are marked the moment a candidate submits. Schools on ParaLearn send the scores to their report cards in one click."],
];
const PAPER = [
  { answered: 7, note: "Saved", tone: "ok", clock: "24:10" },
  { answered: 19, note: "No connection. Answers kept here", tone: "wait", clock: "15:32" },
  { answered: 28, note: "Left the exam: 1 of 3 allowed", tone: "bad", clock: "08:47" },
  { answered: 40, note: "Submitted", tone: "ok", clock: "00:41" },
] as const;
const OPTIONS = ["x = 3 or 1/2", "x = −3 or −1/2", "x = 2 or 3/2", "x = 7 or 1/3"];

const JOBS = [
  ["Set the questions", "Type them, import them from Excel, or let ParaLearn AI draft a set from your notes for you to review. Objective, short-answer and essay questions sit in one exam."],
  ["Let candidates in", "Share one code, or print PIN slips ready to cut out. Passes can go out on WhatsApp. Candidates do not need an account."],
  ["Mark the theory", "Essays are marked on screen. ParaLearn AI suggests a score against your rubric, and you approve it or change it."],
  ["Give out results", "Every candidate gets a slip with a score, a WAEC-style grade and an attempt reference, to download or print."],
] as const;

/** What the camera finds on the student's screen: their paper, at four moments. */
function Paper({ step }: { step: number }) {
  const now = PAPER[step];
  const done = step === PAPER.length - 1;
  return (
    <div className="sv-paper" data-tone={now.tone} aria-hidden="true">
      <header><b>SS 2 Mathematics</b><span className="sv-note">{now.note}</span><strong>{now.clock}</strong></header>
      <div className="sv-question" data-hidden={done ? "" : undefined}>
        <p>Solve 2x² − 7x + 3 = 0</p>
        <ol>{OPTIONS.map((o, i) => <li key={o} data-picked={i ? undefined : ""}><b>{"ABCD"[i]}</b>{o}</li>)}</ol>
      </div>
      <div className="sv-slip" data-hidden={done ? undefined : ""}><span>Score</span><strong>33 / 40</strong><span>Grade</span><strong>A1</strong></div>
      <ul>{Array.from({ length: 40 }, (_, i) => <li key={i} data-on={i < now.answered ? "" : undefined}>{i + 1}</li>)}</ul>
    </div>
  );
}

export default function CbtEntrance() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);

  const goToCode = () => {
    window.scrollTo({ top: 0, behavior: "instant" });
    // The form is switched off while the camera is inside the screen; wait for it to come back
    setTimeout(() => codeInput.current?.focus({ preventScroll: true }), 120);
  };

  return (
    <div className="pl-home sv sv-cbt">
      <ServiceNav
        name="CBT" home="/cbt"
        links={[["The exam hall", "#hall"], ["What you do", "#jobs"], ["Developers", "#developers"]]}
        signIn={<Link href="/cbt/auth" className="pl-cell"><span>Examiner sign in</span></Link>}
        go={<button type="button" className="pl-cell pl-nav-go" onClick={goToCode}>Enter<i> an exam</i></button>}
      />
      <main>
        <SketchHero
          sketch={STUDENT} steps={STEPS.length}
          inside={(step) => <div className="sv-exam"><Steps items={STEPS} step={step} /><Paper step={step} /></div>}
        >
          <h1>Computer tests that survive the light going.</h1>
          <p>Built for Nigerian exam halls. Answers stay safe when the power or the network fails.</p>
          <form
            className="sv-code"
            onSubmit={(event) => {
              event.preventDefault();
              if (joining) return;
              if (!code.trim()) return codeInput.current?.focus();
              setJoining(true);
              router.push(`/take/${encodeURIComponent(code.trim().toUpperCase())}`);
            }}
          >
            <label htmlFor="candidate-exam-code">Sitting an exam? Type your exam code</label>
            <div>
              <input
                id="candidate-exam-code" ref={codeInput} required maxLength={80} autoComplete="off" autoCapitalize="characters" spellCheck={false}
                placeholder="MATH-8842" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())}
              />
              <button type="submit" className="pl-button" disabled={joining} aria-busy={joining}>{joining ? "Opening" : "Enter"}</button>
            </div>
            <small>No account needed. Have your PIN ready if you were given one.</small>
          </form>
        </SketchHero>

        <section className="pl-cbt" id="hall">
          <span id="more" />
          <div className="pl-cbt-head">
            <h2>You watch every paper from one screen.</h2>
            <p>See who is writing, who has finished and who keeps leaving. Add five minutes, hand a paper in, or unlock one without leaving your seat.</p>
          </div>
          <Hall />
        </section>

        <section className="sv-jobs" id="jobs">
          <h2>Set it, sit it, mark it, record it.</h2>
          <dl>{JOBS.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}</dl>
          <p id="developers">Want exams inside your own student portal? There is an API with webhooks. <Link href="/cbt/api-docs">Read the API docs</Link></p>
        </section>

        <section className="sv-end">
          <h2>Forty walk-in candidates tomorrow? Open a hall today.</h2>
          <p>An exam hall is free to create. Schools already on ParaLearn sign in with the account they have.</p>
          <div className="pl-actions">
            <Link href="/cbt/auth?mode=register" className="pl-button">Create a free exam hall</Link>
            <Link href="/cbt/auth" className="pl-link">Examiner sign in</Link>
          </div>
        </section>
      </main>
      <ServiceFooter links={<><Link href="/take">Exam entrance</Link><Link href="/cbt/auth">Examiner sign in</Link><Link href="/cbt/api-docs">Developer API</Link></>} />
    </div>
  );
}
