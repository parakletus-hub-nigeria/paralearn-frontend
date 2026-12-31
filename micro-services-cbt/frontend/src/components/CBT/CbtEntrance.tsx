"use client";

import { useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "@/components/landingpage/home/home.css";
import "@/components/landingpage/home/pages.css";
import "@/components/landingpage/home/service-pages.css";
import "@/components/landingpage/home/cbt/cbt.css";
import AnswerSheet from "@/components/landingpage/home/cbt/AnswerSheet";
import { ServiceFooter, ServiceNav } from "@/components/landingpage/home/ServiceFrame";

const JOBS = [
  ["Set the questions", "Type them, import them from Excel, or let ParaLearn AI draft a set from your notes for you to review. Objective, short-answer and essay questions sit in one exam."],
  ["Let candidates in", "Share one code, or print PIN slips ready to cut out. Passes can go out on WhatsApp. Candidates do not need an account."],
  ["Mark the theory", "Essays are marked on screen. ParaLearn AI suggests a score against your rubric, and you approve it or change it."],
  ["Give out results", "Every candidate gets a slip with a score, a WAEC-style grade and an attempt reference, to download or print."],
] as const;

/** An answer bubble shaded with a pencil. The scribble is drawn as it comes into view. */
function Bubble({ letter }: { letter: string }) {
  return (
    <svg viewBox="0 0 150 92" aria-hidden="true">
      <rect x="5" y="9" width="140" height="74" rx="37" fill="none" stroke="#ee6f8b" strokeWidth="5" />
      <text x="75" y="65" textAnchor="middle" fontSize="52" fontWeight="800" fill="#ee6f8b">{letter}</text>
      <path className="as-lead" pathLength={1} d="M14 58L30 24L24 72L46 14L36 78L60 12L50 80L74 11L64 81L88 11L78 81L102 11L92 80L116 14L106 79L129 20L120 72L137 34" />
    </svg>
  );
}

export default function CbtEntrance() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);

  const goToCode = () => {
    window.scrollTo({ top: 0, behavior: "instant" });
    // The form is hidden further down the page; wait for it to come back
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
        <AnswerSheet code={code}>
          <h1>Computer tests that survive the light going.</h1>
          <p>Built for Nigerian exam halls. Answers stay safe when the power or the network fails.</p>
          <form
            className="as-code"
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
                placeholder="MATH-8842" value={code} data-long={code.length > 9 ? "" : undefined} onChange={(event) => setCode(event.target.value.toUpperCase())}
              />
              <button type="submit" className="pl-button" disabled={joining} aria-busy={joining}>{joining ? "Opening" : "Enter"}</button>
            </div>
            <small>No account needed. Have your PIN ready if you were given one.</small>
          </form>
        </AnswerSheet>

        <section className="as-jobs" id="jobs">
          <span id="more" />
          <h2>Set it, sit it, mark it, record it.</h2>
          <ol>{JOBS.map(([title, text], i) => <li key={title}><Bubble letter={"ABCD"[i]} /><h3>{title}</h3><p>{text}</p></li>)}</ol>
          <p id="developers">Want exams inside your own student portal? There is an API with webhooks. <Link href="/cbt/api-docs">Read the API docs</Link></p>
        </section>

        <section className="as-end">
          <div className="as-row" aria-hidden="true">{Array.from({ length: 40 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</div>
          <h2>Forty walk‑in candidates tomorrow? Open a hall today.</h2>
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
