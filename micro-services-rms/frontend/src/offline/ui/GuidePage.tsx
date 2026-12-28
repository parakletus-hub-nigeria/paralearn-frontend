"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, Check, Link2, LogIn } from "lucide-react";
import { Brand } from "./Brand";
import { copyText } from "./util";
import "./rms-guide.css";

/**
 * The full how-to for rms.pln.ng, at #/guide (and #/guide/<section> to open at a section).
 * Public: signed-out visitors and teachers read it from the landing page; signed-in schools
 * read it inside the workspace. Every button name and rule here is checked against the code:
 * TemplatePage, NewBatch, BatchView, OfflineResultsApp (UI labels), parseWorkbook.ts (sheet
 * layout, matching, warnings), grading.ts (bands, comments, ranking), computeResults.ts
 * (averages, positions, not ranked), reportCardPdf.ts (what the card prints), k12.ts (sending).
 * Section links scroll instead of changing the hash, because the hash is the app's router.
 */

export const GUIDE_SECTIONS = [
  { id: "overview", label: "The term at a glance" },
  { id: "before", label: "Before you start" },
  { id: "signin", label: "1. Sign in" },
  { id: "profile", label: "2. School profile" },
  { id: "sheets", label: "3. Score sheets" },
  { id: "teachers", label: "4. For teachers" },
  { id: "own-sheet", label: "Using your own Excel" },
  { id: "open", label: "5. Open the sheets" },
  { id: "warnings", label: "6. Check the warnings" },
  { id: "cards", label: "7. Report cards" },
  { id: "send", label: "8. Send to ParaLearn" },
  { id: "approval", label: "Marks and approval (online)" },
  { id: "card", label: "What's on the card" },
  { id: "maths", label: "How results are worked out" },
  { id: "fix", label: "Fixing a mistake" },
  { id: "offline", label: "Offline and your data" },
  { id: "problems", label: "Problems and answers" },
] as const;

export type GuideSectionId = (typeof GUIDE_SECTIONS)[number]["id"];

const ROUTE = [
  { id: "signin", title: "Sign in", who: "Office · once" },
  { id: "profile", title: "School profile", who: "Office · each term" },
  { id: "sheets", title: "Make score sheets", who: "Office" },
  { id: "teachers", title: "Fill in scores", who: "Teachers", teacher: true },
  { id: "open", title: "Open all sheets", who: "Office" },
  { id: "warnings", title: "Check warnings", who: "Office" },
  { id: "cards", title: "Print report cards", who: "Office" },
  { id: "send", title: "Scores to ParaLearn", who: "Automatic" },
];

const APPROVAL_ROUTE = [
  { who: "Subject teacher", does: "Sends the filled sheet for each class they teach" },
  { who: "Form teacher", does: "Accepts or sends back each subject, then computes the results" },
  { who: "Exams & Records", does: "Checks the results, passes them or sends them back" },
  { who: "Admin, principal or VP", does: "Approves, and the school stamp goes on every card" },
];

const GRADES = [
  { g: "A", range: "70–100", remark: "Excellent" },
  { g: "B", range: "60–69", remark: "Very Good" },
  { g: "C", range: "50–59", remark: "Good" },
  { g: "D", range: "45–49", remark: "Fair" },
  { g: "E", range: "40–44", remark: "Pass" },
  { g: "F", range: "0–39", remark: "Fail" },
];

/** The warnings a school will actually meet, in the words the app uses */
const WARNINGS: Array<{ says: string; means: string; todo: string }> = [
  {
    says: "… is more than the 20 it's out of, so it was counted as 20.",
    means: "The heading gives the maximum, as in \"2nd CA (20)\", and the mark is above it. The card uses the maximum.",
    todo: "Nothing, if the maximum is right for that student. If not, correct the sheet and open it again.",
  },
  {
    says: "… is more than the 20 it's out of. Check the score.",
    means: "A mark is above the usual maximum, such as 25 for a 1st CA, but the heading doesn't give a maximum, so the mark was kept.",
    todo: "Ask the teacher for the right mark, then open the sheets again.",
  },
  {
    says: "… adds up to 104, over 100. Check the scores.",
    means: "The marks for one subject add up to more than 100.",
    todo: "One of the marks is wrong. Ask the teacher.",
  },
  {
    says: "JSS 1A Basic Science: no scores yet. Its cards will print without Basic Science …",
    means: "That subject's sheet for that class wasn't among the files you opened.",
    todo: "Wait for the teacher's file, or print without it.",
  },
  {
    says: "… isn't on this sheet, so has no Mathematics score.",
    means: "A student is on other sheets for the class but missing from this one.",
    todo: "Check with the subject teacher; the student may have been left off.",
  },
  {
    says: "… aren't on the other JSS 1A sheets, so were added as new.",
    means: "A name appears only on one sheet. Often it's a spelling difference with no admission number.",
    todo: "Correct the spelling, or add the admission number, so it matches.",
  },
  {
    says: "Matched by admission number although the name is spelt differently …",
    means: "Two sheets spell a name differently but share an admission number, so they were treated as one student.",
    todo: "Usually nothing. The card uses the spelling most sheets agree on.",
  },
  {
    says: "… a score differs between file A and file B. The scores from file B were used.",
    means: "Two files have the same subject for the same class with different marks.",
    todo: "If the wrong file won, open the sheets again without the outdated file.",
  },
  {
    says: "… has no scores, so isn't ranked or counted in the class average.",
    means: "A student has no marks at all (left, absent, or a blank row).",
    todo: "Nothing, if that's right. Their card says \"No scores were entered\".",
  },
  {
    says: "‘abs’ in Mathematics isn't a number; treated as blank.",
    means: "Something other than a number was typed in a score box.",
    todo: "Leave missed assessments empty instead of writing words in them.",
  },
  {
    says: "Scores without a student name; row skipped.",
    means: "A row has marks but no name.",
    todo: "Add the student's name in that row.",
  },
  {
    says: "… also appears in row 12. Both were kept; check this isn't a duplicate.",
    means: "The same name is on a tab twice.",
    todo: "Delete the duplicate row, or add admission numbers if they're two students.",
  },
  {
    says: "‘Maths’ in JSS 1A was taken as Mathematics, the same subject.",
    means: "Different spellings of a class or subject were joined together.",
    todo: "Nothing. This is just so you know.",
  },
];

const PROBLEMS: Array<{ q: string; a: React.ReactNode }> = [
  {
    q: "\"No class tabs with students were found in this file.\"",
    a: "The file isn't laid out the way the app reads. Use the sheets from Result sheet template, or check the layout in Using your own Excel.",
  },
  {
    q: "\"Write the session as YYYY/YYYY, for example 2026/2027.\"",
    a: "Type the session with four digits on each side of a slash, like 2026/2027.",
  },
  {
    q: "\"Couldn't load students from ParaLearn.\"",
    a: "Check the laptop is online and try again. If it says to sign in, sign in again; your work on the laptop is kept. You can also type classes yourself under Edit classes, subjects or score columns.",
  },
  {
    q: "\"Classes were loaded, but no enrolled students were found yet.\"",
    a: "Your classes exist in ParaLearn but no students are enrolled in them yet. Enrol them in the ParaLearn portal and click Refresh students, or send sheets with blank rows and let teachers write the names.",
  },
  {
    q: "I can't see Share to WhatsApp.",
    a: "It only appears on phones and tablets that can share files (most Android phones). On a laptop, click Download and send the file from WhatsApp yourself.",
  },
  {
    q: "Print doesn't open, or the page comes out wrong.",
    a: "Click Download instead, open the PDF, and print it from there on A4 paper at 100% (actual size).",
  },
  {
    q: "\"This batch isn't on this laptop.\"",
    a: "Batches are saved on the laptop that made them. On this laptop, open the same Excel files again in Result batches.",
  },
  {
    q: "The status says Sign in needed.",
    a: "Your ParaLearn sign-in has expired. Click Sign in, sign in again, and the scores carry on sending.",
  },
  {
    q: "A name with Yoruba or Igbo letters looks wrong on the card.",
    a: "Letters such as ọ, ẹ, ṣ and á print as they are typed in the sheet. If one looks wrong, check how it was typed in Excel.",
  },
  {
    q: "Approve and stamp is greyed out.",
    a: "The school stamp hasn't been uploaded yet. In Marks and approval, open Stamp and Exams & Records and upload it.",
  },
  {
    q: "A teacher can't send marks, or can't see their class.",
    a: "If the button is greyed out, the class has gone to Exams & Records or been approved: ask the form teacher. If the class or subject is missing, the teacher isn't assigned to it in ParaLearn: set it in the ParaLearn portal.",
  },
  {
    q: "\"This looks like a English Language sheet, not Mathematics.\"",
    a: "The file chosen is for a different subject. Choose the sheet for the subject you clicked Send marks on.",
  },
  {
    q: "We changed a student's name in ParaLearn.",
    a: "Click Refresh students on the Result sheet template page before downloading new sheets.",
  },
];

function B({ children }: { children: React.ReactNode }) {
  return <b className="rg-btn">{children}</b>;
}

function Note({ tone = "info", title, children }: { tone?: "info" | "warn" | "ok"; title: string; children: React.ReactNode }) {
  return (
    <div className={`rg-note is-${tone}`}>
      <strong>{title}</strong> {children}
    </div>
  );
}

function Section({
  id,
  step,
  who,
  when,
  title,
  children,
}: {
  id: GuideSectionId;
  step?: number;
  who?: string;
  when?: string;
  title: string;
  children: React.ReactNode;
}) {
  const teacher = who === "Teachers";
  return (
    <section id={`guide-${id}`} className={`rg-section${teacher ? " is-teacher" : ""}`} aria-labelledby={`guide-${id}-title`}>
      {(step || who || when) && (
        <div className="rg-meta">
          {step ? <span className="rg-num">{step}</span> : null}
          {who && <span className="rg-who">{who}</span>}
          {when && <span className="rg-when">{when}</span>}
        </div>
      )}
      <h2 id={`guide-${id}-title`} tabIndex={-1}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function scrollToSection(id: string, focus = true) {
  const el = document.getElementById(`guide-${id}`);
  if (!el) return;
  const smooth = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  if (focus) (document.getElementById(`guide-${id}-title`) as HTMLElement | null)?.focus({ preventScroll: true });
}

export default function GuidePage({
  startAt,
  signedIn,
  onHome,
  onSignIn,
}: {
  /** Open at this section, from #/guide/<section> */
  startAt?: string;
  signedIn: boolean;
  onHome: () => void;
  onSignIn?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (startAt && GUIDE_SECTIONS.some((s) => s.id === startAt)) {
      // After layout, so the section is where it will stay
      const t = window.setTimeout(() => scrollToSection(startAt, false), 60);
      return () => window.clearTimeout(t);
    }
    window.scrollTo(0, 0);
    document.getElementById("rms-content")?.scrollTo?.(0, 0);
  }, [startAt]);

  const copyTeacherLink = async () => {
    const ok = await copyText(`${window.location.origin}/#/guide/teachers`);
    setCopied(ok);
    if (ok) window.setTimeout(() => setCopied(false), 2500);
  };

  const body = (
    <div className="rg-layout">
      <nav className="rg-toc" aria-label="Guide sections">
        <span className="rg-toc-label">On this page</span>
        <ol>
          {GUIDE_SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#/guide/${s.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(s.id);
                }}
              >
                {s.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <article className="rg-article">
        <header className="rg-head">
          <h1>Guide</h1>
          <p className="rg-lede">
            Everything a school needs to go from blank score sheets to printed report cards, with the scores saved in ParaLearn. Teachers only type
            marks. The app adds them up, grades every subject, works out positions, prints one A4 card per student and sends the scores to
            ParaLearn. Most of it works without internet.
          </p>
          <div className="rg-keys">
            <span className="rg-key">
              <span className="rg-dot" />
              School office (admin)
            </span>
            <span className="rg-key is-teacher">
              <span className="rg-dot" />
              Teachers
            </span>
          </div>
        </header>

        <Section id="overview" title="The term at a glance">
          <ol className="rg-route">
            {ROUTE.map((r, i) => (
              <li key={r.id} className={r.teacher ? "is-teacher" : undefined}>
                <a
                  href={`#/guide/${r.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(r.id);
                  }}
                >
                  <span className="rg-route-n">{i + 1}</span>
                  <strong>{r.title}</strong>
                  <small>{r.who}</small>
                </a>
              </li>
            ))}
          </ol>
          <p>
            Steps 1 and 2 are done once (the profile gets a new next-term date each term). Steps 3 to 8 happen every term. If a teacher finds a
            mistake, even after printing, go back to step 4: the corrected sheet replaces the old scores everywhere. See{" "}
            <a
              href="#/guide/fix"
              className="rg-link"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("fix");
              }}
            >
              Fixing a mistake
            </a>
            .
          </p>
          <Note title="Want teachers to send their own marks, with a check and a stamp?">
            Use{" "}
            <a
              href="#/guide/approval"
              className="rg-link"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("approval");
              }}
            >
              Marks and approval
            </a>
            : subject teachers send their sheets online, the form teacher computes, Exams &amp; Records check, and the principal approves and
            stamps.
          </Note>
        </Section>

        <Section id="before" title="Before you start">
          <ul className="rg-list">
            <li>
              <strong>A laptop or desktop with Chrome or Edge.</strong> Use the same one all term: result batches and report cards are saved on the
              computer that made them.
            </li>
            <li>
              <strong>A normal browser window,</strong> not a private or incognito one. A private window forgets everything when it closes.
            </li>
            <li>
              <strong>Internet the first time.</strong> After the first sign-in the app opens with no connection. It needs internet again only to
              load students from ParaLearn and to send scores.
            </li>
            <li>
              <strong>Your school&apos;s ParaLearn admin account</strong> (school address, email and password). Schools not on ParaLearn yet can create
              an account in a minute.
            </li>
            <li>
              <strong>Teachers with Excel,</strong> or any spreadsheet app that opens and saves .xlsx files. Excel on a phone works.
            </li>
            <li>
              <strong>An A4 printer,</strong> for the report cards.
            </li>
          </ul>
        </Section>

        <Section id="signin" step={1} who="School office" when="Once. Needs internet." title="Sign in">
          <p>
            Go to <span className="rg-mono">rms.pln.ng</span>.
          </p>
          <h3>If your school already uses ParaLearn</h3>
          <ol className="rg-steps">
            <li>
              Click <B>Sign in</B>.
            </li>
            <li>
              In <strong>School&apos;s ParaLearn address</strong>, type the first part of the address you use for ParaLearn. For{" "}
              <span className="rg-mono">kings.pln.ng</span> you type <span className="rg-mono">kings</span>.
            </li>
            <li>
              Type the <strong>Email address</strong> and <strong>Password</strong> of your school&apos;s ParaLearn admin account, then sign in.
            </li>
          </ol>
          <p>
            Teachers, Exams &amp; Records staff, the principal and the VP sign in the same way, with their own ParaLearn login. Teachers see only{" "}
            <strong>Marks and approval</strong>, with just their own classes and subjects.
          </p>
          <h3>If your school isn&apos;t on ParaLearn yet</h3>
          <ol className="rg-steps">
            <li>
              Click <B>Create school account</B>.
            </li>
            <li>
              Type the <strong>School name</strong>, your first and last name, an email address and a password of at least 8 characters.
            </li>
            <li>
              The <strong>School&apos;s ParaLearn address</strong> is suggested from the school name. You&apos;ll use it to sign in. If it&apos;s
              already taken, the app gives you a free one and tells you what it is: write it down.
            </li>
          </ol>
          <h3>Getting the laptop ready for no internet</h3>
          <p>After signing in, keep the page open for a minute. The box at the bottom of the menu shows where things are:</p>
          <div className="rg-table-wrap">
            <table className="rg-table">
              <thead>
                <tr>
                  <th scope="col">It says</th>
                  <th scope="col">What it means</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>Ready without internet</strong>
                  </td>
                  <td>Done. The laptop can open Results with no connection.</td>
                </tr>
                <tr>
                  <td>
                    <strong>Getting ready for offline use</strong>
                  </td>
                  <td>Keep the page open while you&apos;re online.</td>
                </tr>
                <tr>
                  <td>
                    <strong>Offline use isn&apos;t set up</strong>
                  </td>
                  <td>Reload the page while online.</td>
                </tr>
                <tr>
                  <td>
                    <strong>Can&apos;t work offline here</strong>
                  </td>
                  <td>The browser is too old or unsupported. Use a current Chrome or Edge.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Where the browser allows it, an <B>Install app</B> button also appears there. It puts Results on the desktop like any other program.
          </p>
        </Section>

        <Section id="profile" step={2} who="School office" when="Once, then the date each term. Works offline." title="Set up the school profile">
          <p>
            The profile is printed at the top of every report card. The first time you sign in, the app opens it for you. Later, open{" "}
            <B>School profile</B> from the menu. A preview of the card changes as you type.
          </p>
          <ol className="rg-steps">
            <li>
              <strong>School details:</strong> the school name (the largest line on every card), the motto (printed beside the name) and a contact
              line, for example <span className="rg-mono">14 Ring Road, Ibadan | 0803 000 0000 | admin@school.ng</span>.
            </li>
            <li>
              <strong>Logo and card colour:</strong> click to add the logo (PNG, JPG or SVG). Until you add one, cards show the school&apos;s
              initials. Pick the school colour: it fills the bar, the table heading and the school name. If the colour is too light to read, the
              card prints text in a darker shade of it.
            </li>
            <li>
              <strong>Next term:</strong> the date the next term begins, for example <span className="rg-mono">Monday, 12 January 2027</span>. It
              prints at the bottom of every card. Update it each term; leave it empty to leave the line off.
            </li>
            <li>
              Click <B>Save profile</B> (or <B>Save and continue</B> the first time). <span className="rg-mono">Ctrl+S</span> also saves. It says{" "}
              <strong>All changes saved on this laptop</strong> when it&apos;s done.
            </li>
          </ol>
          <p>If you change the profile after making report cards, open the batch and click Redo cards to print the new look.</p>
        </Section>

        <Section id="sheets" step={3} who="School office" when="Every term. Loading students needs internet." title="Make the score sheets for teachers">
          <p>
            Open <B>Result sheet template</B> from the menu.
          </p>
          <ol className="rg-steps">
            <li>
              Click <B>Load students from ParaLearn</B>. Your classes, subjects and enrolled students come in, so every sheet already has each
              student&apos;s name and admission number. Click <B>Refresh students</B> later if anything changes in ParaLearn.
            </li>
            <li>
              <strong>Pick a class:</strong> tap one class, or keep <strong>All classes</strong>.
            </li>
            <li>
              <strong>Pick a subject:</strong> tap one subject, or keep <strong>All subjects</strong>. With many subjects, type in{" "}
              <strong>Find a subject</strong>.
            </li>
            <li>
              Under <strong>Send or download</strong>, click <B>Download</B>, or <B>Share to WhatsApp</B> on an Android phone.
            </li>
          </ol>
          <div className="rg-table-wrap">
            <table className="rg-table">
              <thead>
                <tr>
                  <th scope="col">You pick</th>
                  <th scope="col">You get</th>
                  <th scope="col">Send it to</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>One class and one subject</td>
                  <td>One Excel file with one tab</td>
                  <td>The teacher of that subject</td>
                </tr>
                <tr>
                  <td>One class, all subjects</td>
                  <td>One Excel sheet, every subject side by side (no tabs)</td>
                  <td>A class teacher who enters every subject</td>
                </tr>
                <tr>
                  <td>One subject, all classes</td>
                  <td>One Excel file, a tab for each class</td>
                  <td>A teacher who takes that subject in many classes</td>
                </tr>
                <tr>
                  <td>All classes, all subjects</td>
                  <td>
                    A zipped folder: choose <B>1 file per subject</B> or <B>1 file per class</B>
                  </td>
                  <td>Unzip it on the laptop, then send each file to its teacher</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            The right-hand side shows <strong>What the teacher will see</strong>, so you can check the sheet before sending it.
          </p>
          <h3>Changing classes, subjects or score columns</h3>
          <p>
            Open <B>Edit classes, subjects or score columns</B> at the bottom of the page.
          </p>
          <ul className="rg-list">
            <li>
              <strong>Classes</strong> and <strong>Subjects:</strong> one per line, or separated by commas. <B>Use common subjects</B> fills in a
              standard list. Each subject is marked out of 100.
            </li>
            <li>
              <strong>Score columns:</strong> 1st CA (out of 20), 2nd CA (out of 20) and Exam (out of 60) are on by default. A 3rd CA can be
              switched on; read the note below first.
            </li>
            <li>
              <strong>Blank rows per class</strong> (1 to 200): for classes with no students loaded from ParaLearn. Teachers write the names in. Or
              click <B>Use blank rows instead</B> to ignore the ParaLearn list altogether.
            </li>
            <li>
              <B>Download whole school as one CSV file instead</B> gives one long sheet for the whole school, with a Class column and a column for
              every subject and score. It suits a school where one person types all the marks.
            </li>
          </ul>
          <Note tone="warn" title="About a 3rd CA.">
            It prints on the cards, but ParaLearn doesn&apos;t receive it yet, so ParaLearn&apos;s totals will leave it out. The app also can&apos;t
            tell what each column is out of, so it only warns when a subject goes over 100. All the columns must still add up to 100, for example
            10 + 10 + 10 + 70. Talk to the ParaLearn team before using it.
          </Note>
        </Section>

        <Section id="teachers" step={4} who="Teachers" when="Works offline, on a laptop or a phone." title="For teachers: fill in the scores">
          <p className="rg-forward">
            You can send teachers straight to this part of the guide.{" "}
            <button type="button" className="rms-button small" onClick={copyTeacherLink}>
              {copied ? <Check size={14} aria-hidden /> : <Link2 size={14} aria-hidden />}
              {copied ? "Link copied" : "Copy link for teachers"}
            </button>
          </p>
          <div className="rg-sheet" role="img" aria-label="Example score sheet. Row 1: Class, JSS 1A, Subject, Mathematics. Row 2: S/N, Student Name, Admission No, 1st CA, 2nd CA, Exam. Then one row per student with the three score boxes filled in.">
            <table>
              <tbody>
                <tr className="rg-sheet-meta">
                  <td>Class</td>
                  <td>JSS 1A</td>
                  <td>Subject</td>
                  <td>Mathematics</td>
                  <td />
                  <td />
                </tr>
                <tr className="rg-sheet-head">
                  <td>S/N</td>
                  <td>Student Name</td>
                  <td>Admission No</td>
                  <td>1st CA</td>
                  <td>2nd CA</td>
                  <td>Exam</td>
                </tr>
                <tr>
                  <td>1</td>
                  <td>Adaeze Okafor</td>
                  <td>0012</td>
                  <td className="is-fill">17</td>
                  <td className="is-fill">15</td>
                  <td className="is-fill">48</td>
                </tr>
                <tr>
                  <td>2</td>
                  <td>Babatunde Adeyemi</td>
                  <td>0013</td>
                  <td className="is-fill">12</td>
                  <td className="is-fill">18</td>
                  <td className="is-fill">41</td>
                </tr>
                <tr>
                  <td>3</td>
                  <td>Chiamaka Eze</td>
                  <td>0014</td>
                  <td className="is-fill" />
                  <td className="is-fill" />
                  <td className="is-fill" />
                </tr>
              </tbody>
            </table>
          </div>
          <p className="rg-caption">Example sheet with made-up names. Teachers only type in the shaded columns.</p>
          <ol className="rg-steps">
            <li>Open the Excel file the school office sent you.</li>
            <li>
              For each student, type the marks under <strong>1st CA</strong> (out of 20), <strong>2nd CA</strong> (out of 20) and{" "}
              <strong>Exam</strong> (out of 60). Type numbers only. Half marks such as 12.5 are fine.
            </li>
            <li>If a student missed an assessment, leave that box empty. Don&apos;t type 0 unless they really scored 0, and don&apos;t type words like &quot;absent&quot;.</li>
            <li>If the file has every subject side by side, fill in the columns under each subject you teach. If it has several tabs (one per class), fill in every tab you teach.</li>
            <li>Save the file, keeping it as an Excel file.</li>
            <li>Send it back to the school office on WhatsApp, by email or on a flash drive.</li>
          </ol>
          <Note tone="ok" title="Please don't">
            change the first two lines (the class, subjects and column names), rename the tabs, add, delete or move columns, or save the file as a PDF or a picture. Renaming
            the file itself is fine. If a student is missing from your list, add their name in an empty row at the bottom and tell the office.
          </Note>
        </Section>

        <Section id="own-sheet" title="Using your school's own Excel instead">
          <p>
            Schools that already keep marks in one Excel workbook can open it directly, without the template. The app reads this layout:
          </p>
          <ul className="rg-list">
            <li>
              <strong>One tab per class.</strong> The tab name becomes the class name, for example <span className="rg-mono">JSS 1A</span>.
            </li>
            <li>
              <strong>Subject names across the top</strong> in row 1 (or row 2, under a title row), starting from column C. A subject name can be
              merged across its columns.
            </li>
            <li>
              <strong>The row under the subjects labels each column:</strong> <span className="rg-mono">1st CA</span>,{" "}
              <span className="rg-mono">2nd CA</span>, <span className="rg-mono">Exam</span> under every subject.
            </li>
            <li>
              <strong>Students from the next row down,</strong> with S/N in column A and the name in column B. Columns such as Admission No or
              Gender between the name and the first subject are read as student details.
            </li>
            <li>
              A <strong>Total</strong> column is ignored; totals are always worked out again.
            </li>
            <li>
              To have marks checked against their maximum, write it in the column label, for example <span className="rg-mono">1st CA (20)</span>{" "}
              or <span className="rg-mono">Exam /60</span>.
            </li>
          </ul>
          <h3>Comments, behaviour and attendance: the Teacher Data tab</h3>
          <p>
            Add a tab named <span className="rg-mono">Teacher Data</span> to put more on the cards. It needs a <strong>Name</strong> column. These
            columns are recognised by their headings:
          </p>
          <div className="rg-table-wrap">
            <table className="rg-table">
              <thead>
                <tr>
                  <th scope="col">Column heading</th>
                  <th scope="col">What goes on the card</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Name</td>
                  <td>Matches the row to the student. Needed.</td>
                </tr>
                <tr>
                  <td>Class</td>
                  <td>Only needed when two students in the school share a name.</td>
                </tr>
                <tr>
                  <td>Comment (or Remark)</td>
                  <td>The class teacher&apos;s comment. Left empty, one is written from the student&apos;s average.</td>
                </tr>
                <tr>
                  <td>Days Present (or Attendance)</td>
                  <td>Days the student attended.</td>
                </tr>
                <tr>
                  <td>Days Opened (or School Days)</td>
                  <td>Days the school was open, shown as &quot;58 / 60 days&quot;.</td>
                </tr>
                <tr>
                  <td>Any other heading, such as Punctuality or Neatness</td>
                  <td>A behaviour rating from 1 to 5. An empty box counts as 5.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="open" step={5} who="School office" when="Works offline. Takes seconds." title="Open all the returned sheets together">
          <p>
            Collect every teacher&apos;s file into one folder on the laptop first. Then open <B>Result batches</B>.
          </p>
          <ol className="rg-steps">
            <li>
              Drag all the files into the <strong>Open result sheets</strong> box at once, or click the box and select them all. Excel (.xlsx,
              .xls) and CSV files work. To start again, click the cross to clear the chosen files.
            </li>
            <li>
              Choose the <strong>Term</strong> (First Term, Second Term or Third Term) and type the <strong>Session</strong>, like{" "}
              <span className="rg-mono">2026/2027</span>.
            </li>
            <li>
              Click <B>Work out results</B>. The batch opens when it&apos;s done.
            </li>
          </ol>
          <h3>How the files are joined together</h3>
          <ul className="rg-list">
            <li>All the files become one set of results for the whole school, one class at a time.</li>
            <li>
              <strong>Students</strong> are matched by admission number first, then by name. A name typed slightly differently on one sheet still
              counts as the same student when the admission number agrees. Where spellings differ, the card uses the spelling most sheets agree on.
            </li>
            <li>
              <strong>Subjects and classes</strong> written differently are joined: &quot;Maths&quot; and &quot;Mathematics&quot; are one subject,
              &quot;JSS1A&quot; and &quot;JSS 1A&quot; one class.
            </li>
            <li>
              <strong>The same subject sent twice</strong> for one class: the file opened later wins, and the app tells you.
            </li>
          </ul>
          <h3>If this term already has results</h3>
          <p>The app asks what to do:</p>
          <ul className="rg-list">
            <li>
              <B>Replace it</B>: for a corrected or completed set of sheets. The new batch takes the old one&apos;s place on the laptop and in
              ParaLearn. Always open <strong>all</strong> the term&apos;s files together, not only the new ones: the app warns you if the new batch
              has fewer students or classes than the old one.
            </li>
            <li>
              <B>Keep both</B>: only when the new files are a different part of the school, for example the primary section after the secondary.
            </li>
            <li>
              <B>Cancel</B>: to add a late sheet. Cancel, then open it together with all the other sheets.
            </li>
          </ul>
        </Section>

        <Section id="warnings" step={6} who="School office" title="Check the warnings">
          <p>
            Problems are listed on the batch page with the file, the class and the row, so the teacher can find them. Warnings never stop you; you
            can print and fix later. Only a file the app can&apos;t read at all stops, with <strong>Fix these in the sheet, then open it again</strong>.
          </p>
          <p>
            Click <B>Copy list for teachers</B>, then paste it into WhatsApp or an email to send every problem at once. When the corrected files
            come back, open all the files again and choose Replace it.
          </p>
          <div className="rg-table-wrap">
            <table className="rg-table rg-stack">
              <thead>
                <tr>
                  <th scope="col">The warning says</th>
                  <th scope="col">What it means</th>
                  <th scope="col">What to do</th>
                </tr>
              </thead>
              <tbody>
                {WARNINGS.map((w) => (
                  <tr key={w.says}>
                    <td data-l="It says">
                      <q>{w.says}</q>
                    </td>
                    <td data-l="Means">{w.means}</td>
                    <td data-l="Do">{w.todo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="cards" step={7} who="School office" when="Works offline." title="Make and print the report cards">
          <p>The batch page has a tab for each class (and a Jump to class list when there are many), and the class list of students.</p>
          <ol className="rg-steps">
            <li>
              Click <B>Make report cards</B>. Classes are made one after another, and each shows <strong>Ready</strong> when done. If you stop or
              close the laptop, finished classes are kept: click <B>Resume</B> to carry on.
            </li>
            <li>
              For each class, <B>Print JSS 1A</B> (with your class name) sends the class to the printer, and <B>Download JSS 1A</B> saves it as one
              PDF booklet, one A4 page per student.
            </li>
            <li>
              <B>Download all classes</B> joins every class into one PDF. With only one class it says <B>Download booklet</B>.
            </li>
            <li>
              For one student, click their name to see their card, then <B>Print</B> or <B>Download</B>. <B>Back to the class list</B> returns.
            </li>
            <li>
              Changed the logo, colour or next-term date afterwards? Click <B>Redo cards</B>.
            </li>
          </ol>
          <p>
            To remove a batch from the laptop, click <B>Delete</B>, then <B>Delete from this laptop</B>. Scores already sent to ParaLearn stay
            there, and you can always rebuild the cards by opening the sheets again.
          </p>
        </Section>

        <Section id="send" step={8} who="Automatic" when="Needs internet." title="Scores go to ParaLearn">
          <p>
            While the app is open and the laptop is online, it sends the scores to your school&apos;s ParaLearn account by itself. If you worked
            offline, open the app when you&apos;re back online and leave it open until the batch says <strong>Sent to ParaLearn</strong>.
          </p>
          <div className="rg-table-wrap">
            <table className="rg-table">
              <thead>
                <tr>
                  <th scope="col">The batch says</th>
                  <th scope="col">What it means</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>Sent to ParaLearn</strong>
                  </td>
                  <td>Done. The scores are safe in ParaLearn.</td>
                </tr>
                <tr>
                  <td>
                    <strong>Not sent</strong>
                  </td>
                  <td>
                    The laptop is offline, or sending failed. It tries again by itself; <B>Send now</B> tries straight away.
                  </td>
                </tr>
                <tr>
                  <td>
                    <strong>Sign in needed</strong>
                  </td>
                  <td>
                    Your sign-in has expired. Click <B>Sign in</B>, sign in again, and it carries on.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <ul className="rg-list">
            <li>
              ParaLearn receives the <strong>1st CA, 2nd CA and Exam</strong> of every subject, for the term and session you chose. It records them
              out of 20, 20 and 60.
            </li>
            <li>
              <B>Send again</B> is always safe: the new scores replace the old ones in ParaLearn, they are never counted twice.
            </li>
            <li>Signing out keeps your batches on the laptop. Any batch not yet sent goes after you sign in again.</li>
          </ul>
        </Section>

        <Section id="approval" who="Everyone" when="Online. Each person on their own login." title="Marks and approval: send, check, approve and stamp">
          <p>
            Instead of collecting every Excel file on the office laptop, each teacher can send their own marks online. The results then pass
            through a check and an approval before the cards are printed with the school stamp. Open <B>Marks and approval</B> from the menu.
            Everyone sees only the work that is theirs to do.
          </p>
          <ol className="rg-route is-four">
            {APPROVAL_ROUTE.map((r, i) => (
              <li key={r.who}>
                <span>
                  <span className="rg-route-n">{i + 1}</span>
                  <strong>{r.who}</strong>
                  <small>{r.does}</small>
                </span>
              </li>
            ))}
          </ol>

          <h3>Before the first term: the stamp and Exams &amp; Records</h3>
          <p>
            The admin, principal or VP opens <B>Marks and approval</B>, then <B>Stamp and Exams &amp; Records</B>.
          </p>
          <ol className="rg-steps">
            <li>
              Click <B>Upload the stamp</B> and choose a clear picture of the school stamp, as a PNG or JPG under 2 MB. A PNG with a see-through
              background looks best. Results can&apos;t be approved until there is a stamp.
            </li>
            <li>
              Under <strong>Exams &amp; Records</strong>, tick the staff who check results, then click <B>Save</B>. While nobody is ticked, the
              admin, principal and VP do the check themselves.
            </li>
          </ol>
          <p>
            Form teachers and subject teachers come from ParaLearn: the form teacher is the class teacher set for the class, and subject teachers
            are the teachers assigned to each subject. If someone can&apos;t see a class they should, set it up in the ParaLearn portal.
          </p>

          <h3>Subject teacher: send your marks</h3>
          <ol className="rg-steps">
            <li>
              Fill in the Excel sheet for the class and subject, as in{" "}
              <a
                href="#/guide/teachers"
                className="rg-link"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection("teachers");
                }}
              >
                For teachers
              </a>
              .
            </li>
            <li>
              Under <strong>Subjects you teach</strong>, click <B>Send marks</B> beside the class.
            </li>
            <li>
              Choose the filled file. The app checks it first: it shows how many students have marks, lists anything to look at, and stops you if
              the sheet is for a different subject.
            </li>
            <li>
              Click <B>Send to the form teacher</B>. The class now shows <strong>Sent, waiting for the form teacher</strong>.
            </li>
          </ol>
          <p>
            Found a mistake? Click <B>Send again</B> with the corrected file. You can do this until the form teacher sends the class on. If the
            form teacher sends your sheet back, their note says what to fix.
          </p>

          <Note title="Covering for another teacher">
            Any teacher can do these steps for any class and subject: send marks, accept or send back a sheet, compute, and send the
            results to Exams &amp; Records. Find the class under <strong>All classes</strong> and click <B>Open</B>. Each step is recorded
            with your name and whether the class is yours, under <strong>Who did what (audit)</strong>. The Exams &amp; Records check,
            approving, stamping and reopening stay with the school leaders.
          </Note>

          <h3>Form teacher: accept, compute and send on</h3>
          <ol className="rg-steps">
            <li>
              Under <strong>Your form class</strong>, click <B>Open</B>. Every subject for the class is listed with who sent it and how many
              students have marks.
            </li>
            <li>
              For each subject, click <B>Accept</B>, or <B>Send back</B> with a note saying what is wrong. The note goes to the subject teacher.
            </li>
            <li>
              When the subjects are accepted, click <B>Compute results</B>. It works out totals, averages, grades and positions from the accepted
              subjects. Click <B>Look at the cards</B> to see them before anyone else does.
            </li>
            <li>
              Click <B>Send to Exams &amp; Records</B>. From now on the subject sheets are locked.
            </li>
          </ol>
          <p>
            If a subject is resent after you compute, the app asks you to <B>Compute again</B> before sending.
          </p>

          <h3>Exams &amp; Records: check</h3>
          <ol className="rg-steps">
            <li>
              Under <strong>Classes to check</strong>, click <B>Check</B>, then <B>Look at the cards</B>.
            </li>
            <li>
              Click <B>Pass the check</B>, or <B>Send back</B> with a note. A class sent back goes to the form teacher.
            </li>
          </ol>

          <h3>Admin, principal or VP: approve and stamp</h3>
          <ol className="rg-steps">
            <li>
              Under <strong>Classes to approve</strong>, click <B>Approve</B>, then <B>Look at the cards</B>.
            </li>
            <li>
              Click <B>Approve and stamp</B>, or <B>Send back</B> with a note to the form teacher.
            </li>
            <li>
              Once approved, anyone working on the class can click <B>Download stamped cards</B>. Each card carries the school stamp and{" "}
              <strong>Approved by</strong> with the name and date.
            </li>
          </ol>

          <h3>Where a class is</h3>
          <div className="rg-table-wrap">
            <table className="rg-table">
              <thead>
                <tr>
                  <th scope="col">The class says</th>
                  <th scope="col">What it means</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>Collecting subject marks</strong>
                  </td>
                  <td>Subject teachers are still sending, or the form teacher is accepting.</td>
                </tr>
                <tr>
                  <td>
                    <strong>Computed, not sent yet</strong>
                  </td>
                  <td>The form teacher has computed but not sent the results to Exams &amp; Records.</td>
                </tr>
                <tr>
                  <td>
                    <strong>With Exams &amp; Records</strong>
                  </td>
                  <td>Waiting for the check. Subject sheets are locked.</td>
                </tr>
                <tr>
                  <td>
                    <strong>Waiting for approval</strong>
                  </td>
                  <td>Passed the check. Waiting for the admin, principal or VP.</td>
                </tr>
                <tr>
                  <td>
                    <strong>Approved and stamped</strong>
                  </td>
                  <td>Done. The stamped cards can be downloaded.</td>
                </tr>
                <tr>
                  <td>
                    <strong>Sent back to the form teacher</strong>
                  </td>
                  <td>Read the note under <strong>What happened so far</strong>, fix, compute again and send again.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Every step is recorded with who did it and when, under <strong>What happened so far</strong> on the class page.
          </p>
          <Note tone="warn" title="Found a mistake after approval?">
            The admin, principal or VP clicks <B>Reopen to fix a mistake</B> and writes what is wrong. The class goes back to the form teacher,
            and it must be checked and approved again. Print the cards again once it is.
          </Note>
        </Section>

        <Section id="card" title="What's on the report card">
          <ol className="rg-anatomy">
            <li>
              <strong>Header:</strong> the logo, school name, motto and contact line, in the school colour, with &quot;Student report card&quot;, the
              term and the session.
            </li>
            <li>
              <strong>Student strip:</strong> student name, admission number, class, and position in class (&quot;2nd of 41&quot;).
            </li>
            <li>
              <strong>Academic performance:</strong> one row per subject with each CA, the exam, the total, the grade and remark, the
              student&apos;s position in that subject, and the class average, highest and lowest total in it.
            </li>
            <li>
              <strong>Summary:</strong> total score, average, overall grade and the class average.
            </li>
            <li>
              <strong>Behaviour &amp; skills and attendance,</strong> when the sheet has a Teacher Data tab. Otherwise they show &quot;Not
              recorded&quot;.
            </li>
            <li>
              <strong>Grading key:</strong> the A to F bands.
            </li>
            <li>
              <strong>Comments:</strong> the class teacher&apos;s and the principal&apos;s, each with a line for signature and date, and a space for
              the school stamp.
            </li>
            <li>
              <strong>Next term begins,</strong> when the date is set in the school profile.
            </li>
          </ol>
          <p>Each card fits one A4 page. Names with Yoruba and Igbo letters print with their accents.</p>
        </Section>

        <Section id="maths" title="How results are worked out">
          <p>Nothing needs calculating by hand. These are the rules the app uses.</p>
          <ul className="rg-list">
            <li>
              <strong>Subject total</strong> = 1st CA + 2nd CA + Exam, out of 100.
            </li>
          </ul>
          <div className="rg-grades" aria-label="Grade bands">
            {GRADES.map((g) => (
              <div key={g.g}>
                <b>{g.g}</b>
                <span className="rg-mono">{g.range}</span>
                <small>{g.remark}</small>
              </div>
            ))}
          </div>
          <ul className="rg-list">
            <li>
              <strong>Average:</strong> the average of the student&apos;s subject totals, counting only the subjects that have scores. The overall
              grade uses the same bands.
            </li>
            <li>
              <strong>Position in class:</strong> students are ranked by average. Equal averages share a place and the next place is skipped: 1st,
              2nd, 2nd, 4th.
            </li>
            <li>
              <strong>Position in a subject:</strong> the same, by subject total, among the students in the class who have that subject.
            </li>
            <li>
              <strong>Not ranked:</strong> a student with no scores at all gets no position and isn&apos;t counted in the class size or the class
              average. Their card says &quot;No scores were entered for this student.&quot;
            </li>
            <li>
              <strong>Class average:</strong> the average of the ranked students&apos; averages.
            </li>
            <li>
              <strong>Empty boxes</strong> count as nothing, not as zero: a student who missed the 2nd CA has a total of 1st CA plus Exam.
            </li>
          </ul>
          <h3>Comments written for you</h3>
          <p>When the Teacher Data tab has no comment for a student, the comments come from the average:</p>
          <div className="rg-table-wrap">
            <table className="rg-table rg-stack">
              <thead>
                <tr>
                  <th scope="col">Average</th>
                  <th scope="col">Class teacher</th>
                  <th scope="col">Principal</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td data-l="Average" className="rg-mono">70 and above</td>
                  <td data-l="Teacher">An excellent result. Keep up the hard work.</td>
                  <td data-l="Principal">Outstanding performance. Well done.</td>
                </tr>
                <tr>
                  <td data-l="Average" className="rg-mono">60 to 69</td>
                  <td data-l="Teacher">A very good result. Aim even higher next term.</td>
                  <td data-l="Principal">Satisfactory. Keep working steadily.</td>
                </tr>
                <tr>
                  <td data-l="Average" className="rg-mono">50 to 59</td>
                  <td data-l="Teacher">A good effort. More practice will lift these grades.</td>
                  <td data-l="Principal">Satisfactory. Keep working steadily.</td>
                </tr>
                <tr>
                  <td data-l="Average" className="rg-mono">40 to 49</td>
                  <td data-l="Teacher">A fair result. Needs more effort and regular revision.</td>
                  <td data-l="Principal">Can do better with more focus.</td>
                </tr>
                <tr>
                  <td data-l="Average" className="rg-mono">Below 40</td>
                  <td data-l="Teacher">Below expectations. Needs close support and steady study next term.</td>
                  <td data-l="Principal">Must work harder; parents are invited to discuss support.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="fix" title="Fixing a mistake, even after printing">
          <ol className="rg-steps">
            <li>The teacher corrects the mark in their Excel file and sends it back.</li>
            <li>
              In <B>Result batches</B>, open <strong>all</strong> the term&apos;s files again, with the corrected file in place of the old one.
            </li>
            <li>
              Choose the same term and session, click <B>Work out results</B>, then <B>Replace it</B>.
            </li>
            <li>
              Click <B>Make report cards</B> and reprint only the class that changed. Positions can move for the whole class, so reprint every card
              in it.
            </li>
            <li>The corrected scores go to ParaLearn by themselves and replace the old ones.</li>
          </ol>
        </Section>

        <Section id="offline" title="Working offline, and where your work is saved">
          <ul className="rg-list">
            <li>
              <strong>Saved on this laptop:</strong> the school profile, result batches and report cards. They stay when you sign out or close the
              browser.
            </li>
            <li>
              <strong>Not on other laptops:</strong> another computer won&apos;t see them, but it can open the same Excel files again and get the
              same results.
            </li>
            <li>
              <strong>Clearing the browser&apos;s history and site data</strong> deletes them from the laptop. Scores already sent to ParaLearn are
              safe; keep the teachers&apos; Excel files until the term is over.
            </li>
            <li>
              <strong>Without internet</strong> you can open sheets, work out results, make, print and download report cards. You need internet to
              sign in, to load students from ParaLearn and to send scores.
            </li>
            <li>
              <strong>The top bar</strong> shows when you&apos;re offline and how many batches are waiting to send.
            </li>
          </ul>
          <Note title="Before the first real term:">run one class through every step, including printing and sending, before doing the whole school.</Note>
        </Section>

        <Section id="problems" title="Problems and answers">
          <div className="rg-faq">
            {PROBLEMS.map((p) => (
              <details key={p.q}>
                <summary>{p.q}</summary>
                <p>{p.a}</p>
              </details>
            ))}
          </div>
        </Section>
      </article>
    </div>
  );

  if (signedIn) return <main className="rms-page rg-page">{body}</main>;

  return (
    <div className="rms-surface rms-landing rg-public">
      <header className="rl-nav">
        <div className="rl-wrap rl-nav-inner">
          <a
            href="#/"
            className="rl-brand-link"
            aria-label="ParaLearn Results home"
            onClick={(e) => {
              e.preventDefault();
              onHome();
            }}
          >
            <Brand />
          </a>
          <div className="rl-nav-actions">
            <button type="button" className="rms-button quiet" onClick={onHome}>
              <ArrowLeft size={16} aria-hidden />
              Home
            </button>
            {onSignIn && (
              <button type="button" className="rms-button primary" onClick={onSignIn}>
                <LogIn size={16} aria-hidden />
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="rl-wrap rg-page" id="rms-content">
        {body}
      </main>
    </div>
  );
}
