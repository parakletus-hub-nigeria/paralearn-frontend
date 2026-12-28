"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { parseWorkbookRows, subjectKey, type SheetRows } from "../engine/parseWorkbook";
import { subjectOnlySheets } from "../engine/subjectOnly";
import { computeResults } from "../engine/computeResults";
import type { ClassResult } from "../engine/types";
import { buildReportCardsPdf, type CardContext } from "../pdf/reportCardPdf";
import { k12Request, K12Error } from "../storage/k12";
import type { SchoolProfile } from "../storage/db";
import {
  REVIEW_WORDS,
  SUBMISSION_WORDS,
  acceptSubmission,
  fetchStampBytes,
  getClassBoard,
  getClassReview,
  getMyWork,
  getQueue,
  getSubmission,
  getWorkflowSettings,
  moveReview,
  removeStamp,
  returnSubmission,
  saveComputed,
  sendSubmission,
  setExamsOfficers,
  uploadStamp,
  type ClassBoard,
  type MyWork,
  type Queue,
  type ReviewAction,
  type ReviewStatus,
  type SubmissionStatus,
  type WorkflowSettings,
} from "../storage/workflow";

type Go = (hash: string) => void;

const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");
const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    load()
      .then(setData)
      .catch((e) => setError(errText(e)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(reload, [reload]);
  return { data, error, loading, reload };
}

const reviewTone = (s?: ReviewStatus | null) => (s === "approved" ? "ok" : s === "returned" ? "bad" : s ? "warn" : "");
const sheetTone = (s?: SubmissionStatus | null) => (s === "accepted" ? "ok" : s === "returned" ? "bad" : s ? "warn" : "");

function Loading() {
  return (
    <main className="rms-page" aria-busy>
      {[0, 1].map((i) => (
        <div key={i} className="rms-skeleton" />
      ))}
    </main>
  );
}

function Failed({ error, retry }: { error: string; retry: () => void }) {
  return (
    <main className="rms-page">
      <p role="alert" className="rms-error">{error}</p>
      <button className="rms-button" onClick={retry}>Try again</button>
    </main>
  );
}

function Row({ title, detail, tone, status, action }: { title: string; detail?: string; tone?: string; status?: string; action?: React.ReactNode }) {
  return (
    <li className="rms-work-row">
      <div className="rms-work-main">
        <strong>{title}</strong>
        {status && <span className={`rms-status ${tone || ""}`}>{status}</span>}
        {detail && <span className="rms-work-detail">{detail}</span>}
      </div>
      {action}
    </li>
  );
}

// ── My work: what this person has to do ─────────────────────────────────────

const ACTIVITY_WORDS: Record<string, string> = {
  send_marks: "sent subject marks",
  accept_sheet: "accepted a subject sheet",
  return_sheet: "sent a subject sheet back",
  compute: "computed the results",
  submit: "sent the results to Exams & Records",
  qa_pass: "passed the quality check",
  qa_return: "sent the results back",
  approve: "approved and stamped the results",
  approval_return: "sent the results back",
  reopen: "reopened the approved results",
};

function capacityWords(capacity: string | null | undefined): string {
  if (capacity === "unassigned teacher") return "not assigned to this class";
  if (capacity === "leader") return "school leader";
  return capacity ?? "";
}

export function MyWorkPage({ go }: { go: Go }) {
  const work = useLoad<MyWork>(() => getMyWork(), []);
  const leader = !!work.data && (work.data.isApprover || work.data.isExamsOfficer);
  const queue = useLoad<Queue | null>(() => (leader ? getQueue() : Promise.resolve(null)), [leader]);
  if (work.loading && !work.data) return <Loading />;
  if (work.error || !work.data) return <Failed error={work.error || "Could not load your work"} retry={work.reload} />;
  const w = work.data;

  const toCheck = (queue.data?.classes ?? []).filter((c) => c.review?.status === "awaiting_qa");
  const toApprove = (queue.data?.classes ?? []).filter((c) => c.review?.status === "awaiting_approval");

  return (
    <main className="rms-page">
      <div className="rms-page-heading">
        <div>
          <span className="rms-eyebrow">{w.term} · {w.session}</span>
          <h1>Your results work</h1>
        </div>
        {w.isApprover && (
          <button className="rms-button quiet" onClick={() => go("#/results/settings")}>Stamp and Exams &amp; Records</button>
        )}
      </div>

      {w.isApprover && !w.hasStamp && (
        <p className="rms-status warn rms-work-banner">
          Upload the school stamp before approving results.{" "}
          <a className="rms-link" href="#/results/settings" onClick={(e) => { e.preventDefault(); go("#/results/settings"); }}>Upload it now</a>
        </p>
      )}

      {w.isExamsOfficer && (
        <section className="rms-work-section">
          <h2>Classes to check</h2>
          <p className="rms-section-sub">Look at each class&apos;s results. Pass them, or send them back to the form teacher with a note.</p>
          {toCheck.length ? (
            <ul className="rms-work-list">
              {toCheck.map((c) => (
                <Row key={c.classId} title={c.className} status={REVIEW_WORDS.awaiting_qa} tone="warn"
                  action={<button className="rms-button primary" onClick={() => go(`#/results/class/${c.classId}`)}>Check</button>} />
              ))}
            </ul>
          ) : <p className="rms-work-empty">Nothing to check right now.</p>}
        </section>
      )}

      {w.isApprover && (
        <section className="rms-work-section">
          <h2>Classes to approve</h2>
          <p className="rms-section-sub">These passed Exams &amp; Records. Approving adds the school stamp to every card.</p>
          {toApprove.length ? (
            <ul className="rms-work-list">
              {toApprove.map((c) => (
                <Row key={c.classId} title={c.className} status={REVIEW_WORDS.awaiting_approval} tone="warn"
                  action={<button className="rms-button primary" onClick={() => go(`#/results/class/${c.classId}`)}>Approve</button>} />
              ))}
            </ul>
          ) : <p className="rms-work-empty">Nothing waiting for approval.</p>}
        </section>
      )}

      {w.formClasses.length > 0 && (
        <section className="rms-work-section">
          <h2>Your form class{w.formClasses.length > 1 ? "es" : ""}</h2>
          <p className="rms-section-sub">Accept each subject&apos;s marks, compute the results, then send them to Exams &amp; Records.</p>
          <ul className="rms-work-list">
            {w.formClasses.map((c) => (
              <Row key={c.classId} title={c.className}
                status={c.review ? REVIEW_WORDS[c.review.status] : "Collecting subject marks"} tone={reviewTone(c.review?.status)}
                detail={c.review?.status === "returned" && c.review.returnNote ? `Note: ${c.review.returnNote}` : undefined}
                action={<button className="rms-button primary" onClick={() => go(`#/results/class/${c.classId}`)}>Open</button>} />
            ))}
          </ul>
        </section>
      )}

      {w.subjectClasses.length > 0 && (
        <section className="rms-work-section">
          <h2>Subjects you teach</h2>
          <p className="rms-section-sub">Send the marks for each class. You can send again until the form teacher passes the class on.</p>
          <ul className="rms-work-list">
            {w.subjectClasses.map((s) => (
              <Row key={`${s.classId}:${s.subjectId}`} title={`${s.subjectName} · ${s.className}`}
                status={s.submission ? SUBMISSION_WORDS[s.submission.status] : "Not sent yet"} tone={sheetTone(s.submission?.status)}
                detail={s.locked ? "The class is being checked; marks are locked." : s.submission?.status === "returned" && s.submission.note ? `Fix: ${s.submission.note}` : undefined}
                action={
                  <button className={`rms-button ${!s.submission || s.submission.status === "returned" ? "primary" : ""}`} disabled={s.locked}
                    onClick={() => go(`#/results/send/${s.classId}/${s.subjectId}`)}>
                    {s.submission ? "Send again" : "Send marks"}
                  </button>
                } />
            ))}
          </ul>
        </section>
      )}

      {w.canDoTeacherWork && !!w.allClasses?.length && (
        <section className="rms-work-section">
          <h2>All classes</h2>
          <p className="rms-section-sub">
            Any teacher can send marks, accept or send back sheets, compute and send results on for any class.
            Everything you do is recorded with your name, and whether the class is yours.
          </p>
          <ul className="rms-work-list">
            {w.allClasses.map((c) => (
              <Row key={c.classId} title={`${c.className}${c.assigned ? " · yours" : ""}`}
                status={c.review ? REVIEW_WORDS[c.review.status] : "Collecting subject marks"} tone={reviewTone(c.review?.status)}
                action={<button className="rms-button" onClick={() => go(`#/results/class/${c.classId}`)}>Open</button>} />
            ))}
          </ul>
        </section>
      )}

      {!w.subjectClasses.length && !w.formClasses.length && !w.allClasses?.length && !w.isApprover && !w.isExamsOfficer && (
        <p className="rms-work-empty">
          You have no classes or subjects for {w.term}. Ask the school admin to give you your classes and subjects on ParaLearn.
        </p>
      )}
    </main>
  );
}

// ── Send marks for one class and subject ────────────────────────────────────

function readFile(buffer: ArrayBuffer, fileName: string): SheetRows[] {
  const wb = /\.csv$/i.test(fileName)
    ? XLSX.read(new TextDecoder().decode(buffer).replace(/^﻿/, ""), { type: "string", raw: true })
    : XLSX.read(new Uint8Array(buffer), { type: "array", cellDates: false });
  return wb.SheetNames.map((name) => ({
    name,
    fileName,
    rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, blankrows: true, defval: null }) as unknown[][],
  }));
}

export function SendMarksPage({ classId, subjectId, go }: { classId: string; subjectId: string; go: Go }) {
  const board = useLoad<ClassBoard>(() => getClassBoard(classId), [classId]);
  const [picked, setPicked] = useState<{ fileName: string; sheets: SheetRows[]; students: number; scored: number; components: string[]; warnings: string[]; errors: string[] } | null>(null);
  const [sending, setSending] = useState(false);
  const subject = board.data?.subjects.find((s) => s.subjectId === subjectId);

  if (board.loading && !board.data) return <Loading />;
  if (board.error || !board.data || !subject) return <Failed error={board.error || "This subject is not in that class"} retry={board.reload} />;
  const b = board.data;

  const onFile = async (file: File) => {
    try {
      const sheets = readFile(await file.arrayBuffer(), file.name);
      const parsed = parseWorkbookRows(sheets);
      const want = subjectKey(subject.subjectName);
      const errors = parsed.issues.filter((i) => i.level === "error").map((i) => i.message);
      const classes = parsed.classes.filter((c) => c.subjects.some((s) => subjectKey(s.name) === want));
      const other = parsed.classes.flatMap((c) => c.subjects.map((s) => s.name)).find((n) => subjectKey(n) !== want);
      if (!classes.length) errors.push(other ? `This looks like a ${other} sheet, not ${subject.subjectName}.` : `No ${subject.subjectName} marks were found in this file.`);
      // A broadsheet (several subjects in one file): send only this subject's marks
      const otherSubjects = classes.some((c) => c.subjects.some((s) => subjectKey(s.name) !== want));
      const toSend = otherSubjects && !errors.length ? subjectOnlySheets(classes, subject.subjectName, sheets) : sheets;
      const students = classes.flatMap((c) => c.students);
      const scored = students.filter((s) => Object.keys(s.scores[classes[0]?.subjects.find((x) => subjectKey(x.name) === want)?.name ?? ""] ?? {}).length).length;
      setPicked({
        fileName: file.name,
        sheets: toSend,
        students: students.length,
        scored,
        components: classes[0]?.subjects.find((x) => subjectKey(x.name) === want)?.components.map((c) => c.label) ?? [],
        warnings: [
          ...(otherSubjects ? [`This file has other subjects too. Only the ${subject.subjectName} marks will be sent.`] : []),
          ...parsed.issues.filter((i) => i.level === "warning").map((i) => `${i.sheet}${i.row ? `, row ${i.row}` : ""}: ${i.message}`),
        ],
        errors,
      });
    } catch {
      toast.error("Could not read that file. Use the Excel sheet for this subject.");
    }
  };

  const send = async () => {
    if (!picked) return;
    setSending(true);
    try {
      await sendSubmission({
        classId,
        subjectId,
        session: b.session,
        term: b.term,
        sheets: picked.sheets,
        source: "excel",
        fileName: picked.fileName,
        summary: { students: picked.students, scored: picked.scored, components: picked.components, warnings: picked.warnings.slice(0, 20) },
      });
      toast.success(`${subject.subjectName} marks sent to the form teacher.`);
      go("#/results");
    } catch (e) {
      toast.error(errText(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="rms-page">
      <button className="rms-back" onClick={() => go("#/results")}>← Back to your work</button>
      <div className="rms-page-heading">
        <div>
          <span className="rms-eyebrow">{b.term} · {b.session}</span>
          <h1>{subject.subjectName} · {b.class.name}</h1>
        </div>
      </div>
      {subject.submission?.status === "returned" && subject.submission.note && (
        <p className="rms-status bad rms-work-banner">The form teacher sent this back: {subject.submission.note}</p>
      )}
      <section className="rms-work-section">
        <h2>1. Choose the filled sheet</h2>
        <p className="rms-section-sub">
          Use the Excel sheet for this class and subject. No sheet yet?{" "}
          <button type="button" className="rms-link" onClick={() => go("#/template")}>Download it here</button>.
          The marks are checked before anything is sent.
        </p>
        <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
      </section>
      {picked && (
        <section className="rms-work-section">
          <h2>2. Check and send</h2>
          {picked.errors.length ? (
            <ul className="rms-work-issues bad">{picked.errors.map((m, i) => <li key={i}>{m}</li>)}</ul>
          ) : (
            <p>
              <strong>{picked.students}</strong> students, <strong>{picked.scored}</strong> with marks
              {picked.components.length ? ` (${picked.components.join(", ")})` : ""}.
            </p>
          )}
          {picked.warnings.length > 0 && (
            <details>
              <summary>{picked.warnings.length} thing{picked.warnings.length === 1 ? "" : "s"} to look at</summary>
              <ul className="rms-work-issues">{picked.warnings.map((m, i) => <li key={i}>{m}</li>)}</ul>
            </details>
          )}
          <button className="rms-button primary" disabled={!!picked.errors.length || sending} onClick={send}>
            {sending ? "Sending…" : "Send to the form teacher"}
          </button>
        </section>
      )}
    </main>
  );
}

// ── A class: accept sheets, compute, check, approve ─────────────────────────

async function cardContext(profile: SchoolProfile, board: ClassBoard, approval: CardContext["approval"]): Promise<CardContext> {
  return {
    term: board.term,
    session: board.session,
    branding: { schoolName: profile.schoolName, motto: profile.motto, address: profile.address, phone: profile.phone, email: profile.email, color: profile.color, logo: profile.logo, nextTermBegins: profile.nextTermBegins },
    approval,
    designs: profile.cardDesigns ?? [],
  };
}

function openPdf(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function ClassResultsPage({ classId, profile, go }: { classId: string; profile: SchoolProfile; go: Go }) {
  const board = useLoad<ClassBoard>(() => getClassBoard(classId), [classId]);
  const [busy, setBusy] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<{ kind: "sheet"; id: string; name: string } | { kind: "review"; action: ReviewAction } | null>(null);
  const [note, setNote] = useState("");

  const run = async (label: string, fn: () => Promise<unknown>, done?: string) => {
    setBusy(label);
    try {
      await fn();
      if (done) toast.success(done);
      board.reload();
    } catch (e) {
      toast.error(errText(e));
    } finally {
      setBusy(null);
    }
  };

  const compute = (b: ClassBoard) =>
    run("compute", async () => {
      const accepted = b.subjects.filter((s) => s.submission?.status === "accepted");
      const sheets = (await Promise.all(accepted.map((s) => getSubmission(s.submission!.id)))).flatMap((s) => s.sheets);
      const computed = computeResults(parseWorkbookRows(sheets));
      const cls: ClassResult | undefined =
        computed.classes.find((c) => subjectKey(c.name) === subjectKey(b.class.name)) ??
        [...computed.classes].sort((x, y) => y.students.length - x.students.length)[0];
      if (!cls) throw new Error("No marks could be read from the accepted sheets.");
      await saveComputed(classId, { session: b.session, term: b.term, results: { ...cls, name: b.class.name } });
    }, "Results computed. Look at the cards, then send them to Exams & Records.");

  const cards = (b: ClassBoard, stamped: boolean) =>
    run("cards", async () => {
      const review = await getClassReview(classId, { session: b.session, term: b.term });
      const approval =
        stamped && review.status === "approved" && review.stampUrl
          ? {
              stamp: await fetchStampBytes(review.stampUrl),
              approvedBy: review.approvedBy || "the school",
              approvedOn: new Date(review.approvedAt || Date.now()).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
            }
          : null;
      const pdf = await buildReportCardsPdf(review.results.students, review.results, await cardContext(profile, b, approval));
      openPdf(pdf, `${b.class.name} ${b.term} ${approval ? "stamped " : ""}report cards.pdf`.replace(/[/\\]/g, "-"));
    });

  if (board.loading && !board.data) return <Loading />;
  if (board.error || !board.data) return <Failed error={board.error || "Could not load the class"} retry={board.reload} />;
  const b = board.data;
  const p = b.permissions;
  const r = b.review;
  const status = r?.status ?? null;
  const open = !status || status === "draft" || status === "returned";
  const waiting = b.subjects.filter((s) => s.submission?.status === "submitted").length;
  const accepted = b.subjects.filter((s) => s.submission?.status === "accepted").length;
  const missing = b.subjects.filter((s) => !s.submission).length;

  const confirmNote = async () => {
    if (!noteFor || !note.trim()) return;
    const n = note.trim();
    const target = noteFor;
    setNoteFor(null);
    setNote("");
    if (target.kind === "sheet") await run("sheet", () => returnSubmission(target.id, n), `${target.name} sent back to the subject teacher.`);
    else await run("move", () => moveReview(classId, target.action, { session: b.session, term: b.term, note: n }), "Sent back to the form teacher.");
  };

  return (
    <main className="rms-page">
      <button className="rms-back" onClick={() => go("#/results")}>← Back to your work</button>
      <div className="rms-page-heading">
        <div>
          <span className="rms-eyebrow">{b.term} · {b.session}</span>
          <h1>{b.class.name}</h1>
        </div>
        {status && <span className={`rms-status ${reviewTone(status)}`}>{REVIEW_WORDS[status]}</span>}
      </div>

      {status === "returned" && r?.returnNote && (
        <p className="rms-status bad rms-work-banner">Sent back by {r.returnedBy || "a reviewer"}: {r.returnNote}</p>
      )}

      {/* Step 1: subject sheets */}
      <section className="rms-work-section">
        <h2>1. Subject marks</h2>
        <p className="rms-section-sub">
          {accepted} of {b.subjects.length} accepted{waiting ? `, ${waiting} waiting for you` : ""}{missing ? `, ${missing} not sent yet` : ""}.
        </p>
        <ul className="rms-work-list">
          {b.subjects.map((s) => {
            const sub = s.submission;
            return (
              <Row key={s.subjectId} title={s.subjectName}
                status={sub ? SUBMISSION_WORDS[sub.status] : "Not sent yet"} tone={sheetTone(sub?.status)}
                detail={sub ? `${sub.summary ? `${sub.summary.scored} of ${sub.summary.students} students have marks · ` : ""}from ${sub.submittedBy || "a teacher"}, ${when(sub.submittedAt)}${sub.status === "returned" && sub.note ? ` · Fix: ${sub.note}` : ""}` : undefined}
                action={
                  <span className="rms-work-actions">
                    {p.uploadSubjectIds.includes(s.subjectId) && open && (
                      <button className="rms-button small quiet" onClick={() => go(`#/results/send/${classId}/${s.subjectId}`)}>{sub ? "Replace" : "Send marks"}</button>
                    )}
                    {p.canManage && open && sub && sub.status !== "accepted" && (
                      <button className="rms-button small primary" disabled={!!busy} onClick={() => run("sheet", () => acceptSubmission(sub.id), `${s.subjectName} accepted.`)}>Accept</button>
                    )}
                    {p.canManage && open && sub && sub.status !== "returned" && (
                      <button className="rms-button small" disabled={!!busy} onClick={() => setNoteFor({ kind: "sheet", id: sub.id, name: s.subjectName })}>Send back</button>
                    )}
                  </span>
                } />
            );
          })}
        </ul>
      </section>

      {/* Step 2: compute */}
      {p.canManage && (
        <section className="rms-work-section">
          <h2>2. Compute the results</h2>
          <p className="rms-section-sub">
            Works out totals, averages, grades and positions from the accepted subjects.
            {r?.isStale ? " A subject changed since the last compute: compute again." : ""}
          </p>
          <span className="rms-work-actions">
            <button className="rms-button primary" disabled={!open || !accepted || !!waiting || !!busy} onClick={() => compute(b)}>
              {busy === "compute" ? "Computing…" : r?.computedAt ? "Compute again" : "Compute results"}
            </button>
            {r?.computedAt && (
              <button className="rms-button" disabled={!!busy} onClick={() => cards(b, false)}>Look at the cards</button>
            )}
          </span>
          {waiting > 0 && <p className="rms-work-detail">Accept or send back the {waiting} waiting subject{waiting === 1 ? "" : "s"} first.</p>}
          {r?.computedAt && <p className="rms-work-detail">Computed by {r.computedBy || "the form teacher"}, {when(r.computedAt)}.</p>}
        </section>
      )}

      {/* Step 3: pass it on / check / approve */}
      <section className="rms-work-section">
        <h2>3. Checks</h2>
        <ol className="rms-work-steps">
          <li className={status && status !== "draft" && status !== "returned" ? "done" : ""}>Form teacher sends the results to Exams &amp; Records</li>
          <li className={status === "awaiting_approval" || status === "approved" ? "done" : ""}>Exams &amp; Records checks them{r?.qaBy ? ` (${r.qaBy})` : ""}</li>
          <li className={status === "approved" ? "done" : ""}>Admin, principal or VP approves and stamps{r?.approvedBy ? ` (${r.approvedBy}, ${when(r.approvedAt)})` : ""}</li>
        </ol>
        <span className="rms-work-actions">
          {p.canManage && status === "draft" && (
            <button className="rms-button primary" disabled={!!busy || r!.isStale} onClick={() => run("move", () => moveReview(classId, "submit", { session: b.session, term: b.term }), "Sent to Exams & Records.")}>
              Send to Exams &amp; Records
            </button>
          )}
          {p.canQualityCheck && status === "awaiting_qa" && (
            <>
              <button className="rms-button" disabled={!!busy} onClick={() => cards(b, false)}>Look at the cards</button>
              <button className="rms-button primary" disabled={!!busy} onClick={() => run("move", () => moveReview(classId, "qa_pass", { session: b.session, term: b.term }), "Passed. It now waits for approval.")}>Pass the check</button>
              <button className="rms-button" disabled={!!busy} onClick={() => setNoteFor({ kind: "review", action: "qa_return" })}>Send back</button>
            </>
          )}
          {p.canApprove && status === "awaiting_approval" && (
            <>
              <button className="rms-button" disabled={!!busy} onClick={() => cards(b, false)}>Look at the cards</button>
              <button className="rms-button primary" disabled={!!busy || !b.hasStamp} onClick={() => run("move", () => moveReview(classId, "approve", { session: b.session, term: b.term }), "Approved. The cards now carry the school stamp.")}>
                Approve and stamp
              </button>
              <button className="rms-button" disabled={!!busy} onClick={() => setNoteFor({ kind: "review", action: "approval_return" })}>Send back</button>
            </>
          )}
          {status === "approved" && (
            <>
              <button className="rms-button primary" disabled={!!busy} onClick={() => cards(b, true)}>{busy === "cards" ? "Making cards…" : "Download stamped cards"}</button>
              {p.canApprove && <button className="rms-button quiet" disabled={!!busy} onClick={() => setNoteFor({ kind: "review", action: "reopen" })}>Reopen to fix a mistake</button>}
            </>
          )}
        </span>
        {p.canApprove && status === "awaiting_approval" && !b.hasStamp && (
          <p className="rms-work-detail">Upload the school stamp first: <a className="rms-link" href="#/results/settings" onClick={(e) => { e.preventDefault(); go("#/results/settings"); }}>Stamp and Exams &amp; Records</a>.</p>
        )}
        {b.activity?.length ? (
          <details>
            <summary>Who did what (audit)</summary>
            <ul className="rms-work-history">
              {b.activity.map((a, i) => {
                const subject = a.subjectId ? b.subjects.find((x) => x.subjectId === a.subjectId)?.subjectName : null;
                return (
                  <li key={i}>
                    {when(a.at)}: {a.by} {ACTIVITY_WORDS[a.action] ?? a.action}{subject ? ` (${subject})` : ""}
                    {a.note ? ` “${a.note}”` : ""}{" "}
                    {a.capacity === "unassigned teacher" ? <span className="rms-status warn">{capacityWords(a.capacity)}</span> : a.capacity ? `· ${capacityWords(a.capacity)}` : null}
                  </li>
                );
              })}
            </ul>
          </details>
        ) : r?.history?.length ? (
          <details>
            <summary>What happened so far</summary>
            <ul className="rms-work-history">
              {[...r.history].reverse().map((h, i) => (
                <li key={i}>{when(h.at)}: {h.by} {h.action}{h.note ? ` (“${h.note}”)` : ""}{h.capacity ? ` · ${capacityWords(h.capacity)}` : ""}</li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      {noteFor && (
        <div className="rms-work-note" role="dialog" aria-label="Write a note">
          <label>
            <strong>{noteFor.kind === "sheet" ? `What should the ${noteFor.name} teacher fix?` : "What needs fixing?"}</strong>
            <textarea className="rms-textarea" rows={3} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
          </label>
          <span className="rms-work-actions">
            <button className="rms-button quiet" onClick={() => { setNoteFor(null); setNote(""); }}>Cancel</button>
            <button className="rms-button primary" disabled={!note.trim()} onClick={confirmNote}>Send back</button>
          </span>
        </div>
      )}
    </main>
  );
}

// ── Settings: the stamp and who does Exams & Records ────────────────────────

export function ApprovalSettingsPage({ go }: { go: Go }) {
  const settings = useLoad<WorkflowSettings>(() => getWorkflowSettings(), []);
  const staff = useLoad<Array<{ id: string; name: string }>>(async () => {
    const body: any = await k12Request("/users?role=teacher&limit=500");
    const list: any[] = Array.isArray(body) ? body : body?.data ?? body?.items ?? body?.users ?? [];
    return list
      .map((u) => ({ id: u.id, name: `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || u.email || "Unnamed" }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, []);
  const [chosen, setChosen] = useState<Set<string> | null>(null);
  const [busy, setBusy] = useState(false);
  const officers = useMemo(() => chosen ?? new Set((settings.data?.examsOfficers ?? []).map((o) => o.id)), [chosen, settings.data]);

  if (settings.loading && !settings.data) return <Loading />;
  if (settings.error || !settings.data) return <Failed error={settings.error || "Could not load the settings"} retry={settings.reload} />;
  const s = settings.data;

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(done);
      setChosen(null);
      settings.reload();
    } catch (e) {
      toast.error(e instanceof K12Error || e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="rms-page">
      <button className="rms-back" onClick={() => go("#/results")}>← Back to your work</button>
      <div className="rms-page-heading">
        <div>
          <span className="rms-eyebrow">Approving results</span>
          <h1>Stamp and Exams &amp; Records</h1>
        </div>
      </div>

      <section className="rms-work-section">
        <h2>School stamp</h2>
        <p className="rms-section-sub">A clear picture of the stamp, as a PNG or JPG under 2 MB. It is printed on every card once a class is approved. A PNG with a see-through background looks best.</p>
        {s.stampUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.stampUrl} alt="School stamp" className="rms-work-stamp" />
        ) : (
          <p className="rms-status warn">No stamp yet. Results cannot be approved until there is one.</p>
        )}
        <span className="rms-work-actions">
          <label className="rms-button primary">
            {s.stampUrl ? "Change the stamp" : "Upload the stamp"}
            <input type="file" accept="image/png,image/jpeg" hidden disabled={busy}
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) act(() => uploadStamp(f), "Stamp saved."); }} />
          </label>
          {s.stampUrl && <button className="rms-button quiet" disabled={busy} onClick={() => act(removeStamp, "Stamp removed.")}>Remove</button>}
        </span>
      </section>

      <section className="rms-work-section">
        <h2>Exams &amp; Records</h2>
        <p className="rms-section-sub">
          Tick the staff who check results after the form teacher. While nobody is ticked, the admin, principal and VP do the check.
        </p>
        {staff.loading ? <p className="rms-work-detail">Loading staff…</p> : staff.error ? <p className="rms-error">{staff.error}</p> : (
          <ul className="rms-work-picks">
            {(staff.data ?? []).map((u) => (
              <li key={u.id}>
                <label>
                  <input type="checkbox" checked={officers.has(u.id)} onChange={() => {
                    const next = new Set(officers);
                    if (next.has(u.id)) next.delete(u.id); else next.add(u.id);
                    setChosen(next);
                  }} />
                  {u.name}
                </label>
              </li>
            ))}
          </ul>
        )}
        <button className="rms-button primary" disabled={busy || !chosen} onClick={() => act(() => setExamsOfficers([...officers]), "Exams & Records staff saved.")}>Save</button>
      </section>
    </main>
  );
}
