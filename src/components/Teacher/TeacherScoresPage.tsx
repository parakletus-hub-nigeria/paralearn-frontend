"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/reduxToolKit/store";
import {
  fetchTeacherClasses,
  fetchAssessmentsByClassSubject,
  fetchScoresByAssessmentTeacher,
  uploadOfflineScores,
  fetchClassStudents,
  fetchClassSubjects,
  publishAssessment,
} from "@/reduxToolKit/teacher/teacherThunks";
import { useSessionsAndTerms } from "@/hooks/useSessionsAndTerms";
import { TeacherHeader } from "./TeacherHeader";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeft, Check, CheckCircle2, ChevronRight, Download, Eye, EyeOff, Loader2, Monitor, Upload } from "lucide-react";
import { toast } from "sonner";
import apiClient from "@/lib/api";
import * as XLSX from "xlsx";
import { ProductTour } from "@/components/common/ProductTour";

const tourSteps = [
  { target: ".scores-choose", content: "Tap your class, then the subject, then the term.", disableBeacon: true },
  { target: ".scores-tests", content: "Then tap the test or exam you want to enter marks for." },
];

type View = "choose" | "enter";
type Saved = Map<string, Map<string, number>>; // assessmentId -> studentId -> mark

const isOnline = (a: any) => a.assessmentType === "online" || a.isOnline === true;
const maxOf = (a: any) => Number(a?.totalMarks) || 100;
const errorText = (e: any, fallback: string) => (typeof e === "string" ? e : e?.data?.message || e?.message || fallback);

/** A typed mark: blank, a valid number, or a problem to show in words. */
function readMark(raw: string, max: number): { value: number | null; problem: string | null } {
  const t = raw.trim();
  if (!t) return { value: null, problem: null };
  const n = Number(t);
  if (!Number.isFinite(n)) return { value: null, problem: "Type a number" };
  if (n < 0) return { value: null, problem: "Cannot be below 0" };
  if (n > max) return { value: null, problem: `Too high. The most is ${max}` };
  return { value: n, problem: null };
}

function ChoiceButton({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className="min-h-12 px-4 text-base font-medium text-left inline-flex items-center gap-2"
      style={{
        borderRadius: "var(--radius-lg)",
        border: `2px solid ${selected ? "var(--violet-ink)" : "var(--border-fine)"}`,
        background: selected ? "var(--violet-tint)" : "transparent",
        color: selected ? "var(--violet-ink)" : "var(--foreground)",
      }}
    >
      {selected && <Check className="w-4 h-4 shrink-0" />}
      {children}
    </button>
  );
}

function Question({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <p className="text-base font-semibold mb-3" style={{ color: "var(--foreground)" }}>{title}</p>
      {children}
      {hint && <p className="text-sm mt-2" style={{ color: "var(--foreground-muted)" }}>{hint}</p>}
    </div>
  );
}

export function TeacherScoresPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { teacherClasses, assessmentsByClassSubject, loading } = useSelector((s: RootState) => s.teacher);
  const { user } = useSelector((s: RootState) => s.user);
  const { currentSession, currentTerm, getTermsForSession, allTermOptions } = useSessionsAndTerms();

  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [term, setTerm] = useState("");
  const [view, setView] = useState<View>("choose");
  const [assessmentId, setAssessmentId] = useState("");

  useEffect(() => {
    if (!term && currentTerm) setTerm(currentTerm);
  }, [currentTerm, term]);
  const termOptions = useMemo(
    () => (currentSession ? getTermsForSession(currentSession) : allTermOptions),
    [currentSession, getTermsForSession, allTermOptions],
  );

  // ── Classes, subjects, students ───────────────────────────────────────────
  useEffect(() => {
    const teacherId = (user as any)?.id || (user as any)?.teacherId;
    if (teacherId) dispatch(fetchTeacherClasses({ teacherId }));
  }, [dispatch, user]);

  const classes = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    (teacherClasses || []).forEach((item: any) => {
      const id = item.class?.id || item.classId || item.id;
      const name = item.class?.name || item.className || item.name;
      if (id && name && !map.has(id)) map.set(id, { id, name });
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  }, [teacherClasses]);
  useEffect(() => {
    if (!classId && classes.length === 1) setClassId(classes[0].id);
  }, [classes, classId]);

  const [subjects, setSubjects] = useState<any[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  useEffect(() => {
    setSubjects([]);
    if (!classId) return;
    setLoadingSubjects(true);
    dispatch(fetchClassSubjects(classId))
      .unwrap()
      .then((data) => setSubjects(data || []))
      .catch(() => setSubjects([]))
      .finally(() => setLoadingSubjects(false));
  }, [dispatch, classId]);
  useEffect(() => {
    if (!subjectId && subjects.length === 1) setSubjectId(subjects[0].id);
  }, [subjects, subjectId]);

  const [students, setStudents] = useState<any[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  useEffect(() => {
    setStudents([]);
    if (!classId) return;
    setLoadingStudents(true);
    dispatch(fetchClassStudents(classId))
      .unwrap()
      .then(async (data) => {
        if (!data?.length) return setStudents([]);
        try {
          // Enrolment rows carry no roles; keep only real student accounts.
          const res = await apiClient.get("/api/proxy/users?role=student");
          const users: any[] = res.data?.data || res.data || [];
          const byId = new Map(users.map((u: any) => [u.id, u]));
          setStudents(data.filter((s: any) => byId.has(s.id)).map((s: any) => ({ ...s, ...byId.get(s.id) })));
        } catch {
          setStudents(data.filter((s: any) => !!s.studentId));
        }
      })
      .catch(() => setStudents([]))
      .finally(() => setLoadingStudents(false));
  }, [dispatch, classId]);
  const sortedStudents = useMemo(
    () => [...students].sort((a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`)),
    [students],
  );

  // ── Tests and exams for this class, subject and term ──────────────────────
  const [loadingTests, setLoadingTests] = useState(false);
  useEffect(() => {
    if (!classId || !subjectId) return;
    setLoadingTests(true);
    dispatch(fetchAssessmentsByClassSubject({ classId, subjectId }))
      .unwrap()
      .catch(() => toast.error("Could not load the tests for this subject"))
      .finally(() => setLoadingTests(false));
  }, [dispatch, classId, subjectId]);

  const tests = useMemo(
    () =>
      (classId && subjectId ? assessmentsByClassSubject || [] : []).filter(
        (a: any) => (!a.term || !term || a.term === term) && (!a.session || !currentSession || a.session === currentSession),
      ),
    [assessmentsByClassSubject, classId, subjectId, term, currentSession],
  );

  // ── Saved marks ───────────────────────────────────────────────────────────
  const [saved, setSaved] = useState<Saved>(new Map());
  const [loadingMarks, setLoadingMarks] = useState(false);

  const loadMarks = useCallback(
    async (a: any): Promise<Map<string, number>> => {
      const marks = new Map<string, number>();
      if (isOnline(a)) {
        // Computer-based tests: the latest submission per student.
        const res = await apiClient.get(`/api/proxy/assessments/${a.id}/submissions`);
        const subs: any[] = res.data?.data || res.data || [];
        const latest = new Map<string, any>();
        subs.forEach((s) => {
          if (!s.studentId) return;
          const prev = latest.get(s.studentId);
          if (!prev || new Date(s.createdAt) > new Date(prev.createdAt)) latest.set(s.studentId, s);
        });
        latest.forEach((s, id) => s.score != null && marks.set(id, Number(s.score)));
      } else {
        const rows: any[] = (await dispatch(fetchScoresByAssessmentTeacher(a.id)).unwrap()) || [];
        rows.forEach((r) => {
          const id = r.studentId || r.student?.id;
          const v = r.marksAwarded ?? r.score;
          if (id && v != null) marks.set(id, Number(v));
        });
      }
      return marks;
    },
    [dispatch],
  );

  useEffect(() => {
    if (!tests.length) return setSaved(new Map());
    let cancelled = false;
    setLoadingMarks(true);
    Promise.all(tests.map((a: any) => loadMarks(a).catch(() => new Map<string, number>()).then((m) => [a.id, m] as const)))
      .then((pairs) => !cancelled && setSaved(new Map(pairs)))
      .finally(() => !cancelled && setLoadingMarks(false));
    return () => {
      cancelled = true;
    };
  }, [tests, loadMarks]);

  // ── Entering marks for one test ───────────────────────────────────────────
  const test: any = tests.find((a: any) => a.id === assessmentId);
  const max = maxOf(test);
  const savedHere = saved.get(assessmentId) ?? new Map<string, number>();
  const [drafts, setDrafts] = useState<Map<string, string>>(new Map());

  const openTest = (id: string) => {
    setAssessmentId(id);
    setDrafts(new Map());
    setView("enter");
  };

  const changes = useMemo(() => {
    const out: Array<{ studentId: string; marksAwarded: number; maxMarks: number }> = [];
    let problems = 0;
    drafts.forEach((raw, studentId) => {
      const { value, problem } = readMark(raw, max);
      if (problem) problems++;
      else if (value !== null && value !== savedHere.get(studentId)) out.push({ studentId, marksAwarded: value, maxMarks: max });
    });
    return { out, problems };
  }, [drafts, max, savedHere]);
  const unsaved = changes.out.length;

  // Warn before closing the tab with marks not saved.
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const [saving, setSaving] = useState(false);
  const save = async (): Promise<boolean> => {
    if (!test || !unsaved) return true;
    if (changes.problems) {
      toast.error("Some marks have a problem. Fix the boxes marked in red first.");
      return false;
    }
    setSaving(true);
    try {
      await dispatch(uploadOfflineScores({ assessmentId: test.id, scores: changes.out })).unwrap();
      const fresh = await loadMarks(test).catch(() => null);
      setSaved((prev) => {
        const next = new Map(prev);
        if (fresh) next.set(test.id, fresh);
        else {
          const m = new Map(prev.get(test.id) ?? []);
          changes.out.forEach((c) => m.set(c.studentId, c.marksAwarded));
          next.set(test.id, m);
        }
        return next;
      });
      setDrafts(new Map());
      toast.success(`${unsaved} mark${unsaved === 1 ? "" : "s"} saved`);
      return true;
    } catch (e: any) {
      toast.error(errorText(e, "Could not save the marks. Check your internet and try again."));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const [leaveAsk, setLeaveAsk] = useState(false);
  const goBack = () => (unsaved ? setLeaveAsk(true) : setView("choose"));

  const inputs = useRef<Map<string, HTMLInputElement>>(new Map());
  const focusNext = (index: number) => {
    const next = sortedStudents[index + 1];
    if (next) inputs.current.get(next.id)?.focus();
    else (document.querySelector(".scores-save") as HTMLButtonElement | null)?.focus();
  };

  const [visibilityBusy, setVisibilityBusy] = useState(false);
  // The store updates a different list, so remember the change here.
  const [visibility, setVisibility] = useState<Map<string, boolean>>(new Map());
  const isVisible = (a: any) => visibility.get(a.id) ?? !!a.isPublished;
  const toggleVisibility = async () => {
    if (!test) return;
    setVisibilityBusy(true);
    try {
      const show = !isVisible(test);
      await dispatch(publishAssessment({ assessmentId: test.id, publish: show })).unwrap();
      setVisibility((prev) => new Map(prev).set(test.id, show));
      toast.success(!show ? "Students can no longer see these marks" : "Students can now see these marks");
    } catch (e: any) {
      toast.error(errorText(e, "Could not change this"));
    } finally {
      setVisibilityBusy(false);
    }
  };

  // ── Excel: fill the boxes from a filled-in template ───────────────────────
  const fileRef = useRef<HTMLInputElement>(null);
  const downloadTemplate = () => {
    if (!test || !sortedStudents.length) return;
    const rows = sortedStudents.map((s) => ({
      studentId: s.studentId || s.id,
      studentName: `${s.firstName || ""} ${s.lastName || ""}`.trim(),
      marksAwarded: savedHere.get(s.id) ?? "",
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [{ wch: 20 }, { wch: 30 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, ws, "Marks");
    XLSX.writeFile(wb, `marks_${(test.title || "test").replace(/\s+/g, "_")}.xlsx`);
  };
  const readFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !test) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target?.result, { type: "binary" });
        const rows = XLSX.utils.sheet_to_json<any>(wb.Sheets[wb.SheetNames[0]]);
        let filled = 0;
        const next = new Map(drafts);
        rows.forEach((row) => {
          const id = String(row.studentId ?? row["Student ID"] ?? "").trim().toLowerCase();
          const mark = row.marksAwarded ?? row.Marks ?? row["Marks Awarded"] ?? row.Score ?? row.score;
          if (!id || mark === undefined || mark === "") return;
          const s = sortedStudents.find((x) => [x.id, x.studentId, x.admissionNo].some((v) => v && String(v).toLowerCase() === id));
          if (!s) return;
          next.set(s.id, String(mark));
          filled++;
        });
        setDrafts(next);
        if (filled) toast.success(`${filled} marks filled in from the file. Check them, then tap Save marks.`);
        else toast.error("No student in the file matched this class. Use the file you downloaded here.");
      } catch {
        toast.error("Could not read that file. Use an Excel file.");
      } finally {
        if (fileRef.current) fileRef.current.value = "";
      }
    };
    reader.readAsBinaryString(file);
  };

  const subjectName = subjects.find((s: any) => s.id === subjectId)?.name ?? "";
  const className = classes.find((c) => c.id === classId)?.name ?? "";
  const busyLoading = loadingStudents || loadingTests || loadingMarks;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="w-full max-w-4xl">
      <TeacherHeader />
      <ProductTour tourKey="teacher_scores_v2" steps={tourSteps} />

      {view === "choose" ? (
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold" style={{ color: "var(--foreground)", fontFamily: "var(--font-manrope)" }}>Enter marks</h1>
            <p className="mt-1 text-base" style={{ color: "var(--foreground-muted)" }}>Choose the class, subject and term, then the test or exam.</p>
          </div>

          <Card className="scores-choose p-5 space-y-6">
            <Question title="1. Which class?">
              {loading && !classes.length ? (
                <p className="flex items-center gap-2 text-sm" style={{ color: "var(--foreground-muted)" }}><Loader2 className="w-4 h-4 animate-spin" /> Loading your classes…</p>
              ) : !classes.length ? (
                <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>You have no classes yet. Ask the school admin to add you to a class.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {classes.map((c) => (
                    <ChoiceButton key={c.id} selected={classId === c.id} onClick={() => { setClassId(c.id); setSubjectId(""); }}>{c.name}</ChoiceButton>
                  ))}
                </div>
              )}
            </Question>

            {classId && (
              <Question title="2. Which subject?">
                {loadingSubjects ? (
                  <p className="flex items-center gap-2 text-sm" style={{ color: "var(--foreground-muted)" }}><Loader2 className="w-4 h-4 animate-spin" /> Loading subjects…</p>
                ) : !subjects.length ? (
                  <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>This class has no subjects yet. Ask the school admin to add them.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {subjects.map((s: any) => (
                      <ChoiceButton key={s.id} selected={subjectId === s.id} onClick={() => setSubjectId(s.id)}>{s.name}</ChoiceButton>
                    ))}
                  </div>
                )}
              </Question>
            )}

            {classId && subjectId && (
              <Question title="3. Which term?" hint={currentSession ? `School year ${currentSession}` : undefined}>
                <div className="flex flex-wrap gap-2">
                  {termOptions.map((o: any) => (
                    <ChoiceButton key={o.id || o.value} selected={term === o.value} onClick={() => setTerm(o.value)}>{o.label}</ChoiceButton>
                  ))}
                </div>
              </Question>
            )}
          </Card>

          {classId && subjectId && term && (
            <Card className="scores-tests p-5 space-y-3">
              <h2 className="text-xl font-bold" style={{ color: "var(--foreground)" }}>4. Which test or exam?</h2>
              <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{subjectName}, {className}, {term}. Tap one to enter its marks.</p>
              {busyLoading ? (
                <div className="flex justify-center py-8"><Loader2 className="w-7 h-7 animate-spin" style={{ color: "var(--violet-ink)" }} /></div>
              ) : !tests.length ? (
                <p className="text-base py-4" style={{ color: "var(--foreground-muted)" }}>
                  There are no tests or exams for {subjectName} in {term} yet. Create one on the Assessments page first.
                </p>
              ) : (
                <ul className="space-y-2">
                  {tests.map((a: any) => {
                    const marked = [...(saved.get(a.id)?.keys() ?? [])].filter((id) => students.some((s) => s.id === id)).length;
                    const all = students.length > 0 && marked >= students.length;
                    return (
                      <li key={a.id}>
                        <button
                          type="button"
                          onClick={() => openTest(a.id)}
                          className="w-full text-left p-4 flex items-center gap-4 transition-colors hover:bg-[var(--violet-tint)]"
                          style={{ border: "1px solid var(--border-fine)", borderRadius: "var(--radius-lg)" }}
                        >
                          <span
                            className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center"
                            style={{ background: all ? "var(--emerald-signal)" : "var(--surface-muted)", color: all ? "white" : "var(--foreground-muted)" }}
                            aria-hidden
                          >
                            {all ? <Check className="w-5 h-5" /> : isOnline(a) ? <Monitor className="w-5 h-5" /> : <span className="text-sm font-bold">{marked}</span>}
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block text-lg font-semibold" style={{ color: "var(--foreground)" }}>{a.title}</span>
                            <span className="block text-sm" style={{ color: "var(--foreground-muted)" }}>
                              Out of {maxOf(a)} · {isOnline(a) ? "Marked by the computer test" : all ? "Everyone has a mark" : `${marked} of ${students.length} students have a mark`}
                              {isVisible(a) ? " · Students can see marks" : ""}
                            </span>
                          </span>
                          <ChevronRight className="w-6 h-6 shrink-0" style={{ color: "var(--violet-ink)" }} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          )}
        </div>
      ) : test ? (
        <div className="space-y-4 pb-28">
          <button type="button" onClick={goBack} className="inline-flex items-center gap-2 min-h-11 text-base font-medium" style={{ color: "var(--violet-ink)" }}>
            <ArrowLeft className="w-5 h-5" /> Back to the list of tests
          </button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold" style={{ color: "var(--foreground)", fontFamily: "var(--font-manrope)" }}>{test.title}</h1>
            <p className="mt-1 text-base" style={{ color: "var(--foreground-muted)" }}>
              {subjectName}, {className}, {term}. Marks are <strong>out of {max}</strong>.
            </p>
          </div>

          {isOnline(test) ? (
            <p className="p-4 text-base" style={{ borderRadius: "var(--radius-lg)", background: "var(--cobalt-tint)", color: "var(--cobalt-signal)" }}>
              This test was taken on the computer, so the marks come from it. You cannot change them here.
            </p>
          ) : (
            <p className="text-base" style={{ color: "var(--foreground-muted)" }}>
              Type each student&apos;s mark. Press <strong>Enter</strong> to go to the next student. Leave the box empty if the student did not write it.
            </p>
          )}

          <Card className="p-2 sm:p-3">
            {!sortedStudents.length ? (
              <p className="p-6 text-center" style={{ color: "var(--foreground-muted)" }}>No students in this class.</p>
            ) : (
              <ol>
                {sortedStudents.map((s, i) => {
                  const savedMark = savedHere.get(s.id);
                  const raw = drafts.has(s.id) ? drafts.get(s.id)! : savedMark != null ? String(savedMark) : "";
                  const { value, problem } = readMark(raw, max);
                  const changed = drafts.has(s.id) && !problem && value !== null && value !== savedMark;
                  const blankedSaved = drafts.has(s.id) && !raw.trim() && savedMark != null;
                  return (
                    <li key={s.id} className="flex items-center gap-3 px-2 py-2.5" style={{ borderBottom: i < sortedStudents.length - 1 ? "1px solid var(--border-fine)" : undefined }}>
                      <span className="w-7 text-right text-sm shrink-0" style={{ color: "var(--foreground-muted)" }}>{i + 1}</span>
                      <label htmlFor={`mark-${s.id}`} className="flex-1 min-w-0">
                        <span className="block text-base font-medium truncate" style={{ color: "var(--foreground)" }}>{`${s.lastName || ""} ${s.firstName || ""}`.trim()}</span>
                        {problem ? (
                          <span className="block text-sm" style={{ color: "var(--crimson-signal)" }}>{problem}</span>
                        ) : blankedSaved ? (
                          <span className="block text-sm" style={{ color: "var(--amber-signal)" }}>Empty boxes are not saved. The saved mark ({savedMark}) stays.</span>
                        ) : changed ? (
                          <span className="block text-sm" style={{ color: "var(--amber-signal)" }}>Not saved yet</span>
                        ) : null}
                      </label>
                      <Input
                        id={`mark-${s.id}`}
                        ref={(el) => {
                          if (el) inputs.current.set(s.id, el);
                          else inputs.current.delete(s.id);
                        }}
                        inputMode="decimal"
                        enterKeyHint="next"
                        autoComplete="off"
                        value={raw}
                        readOnly={isOnline(test)}
                        onChange={(e) => setDrafts((prev) => new Map(prev).set(s.id, e.target.value))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            focusNext(i);
                          }
                        }}
                        placeholder="—"
                        aria-invalid={!!problem}
                        className="w-24 h-12 text-xl md:text-xl text-center font-semibold shrink-0"
                        style={{
                          borderRadius: "var(--radius-md)",
                          borderWidth: 2,
                          borderColor: problem ? "var(--crimson-signal)" : changed ? "var(--amber-signal)" : "var(--border-fine)",
                          background: isOnline(test) ? "var(--surface-muted)" : undefined,
                        }}
                      />
                      <span className="hidden sm:block w-12 text-sm shrink-0" style={{ color: "var(--foreground-muted)" }}>/ {max}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>

          <details className="text-base">
            <summary className="cursor-pointer min-h-11 flex items-center" style={{ color: "var(--violet-ink)" }}>More options</summary>
            <div className="mt-2 space-y-4 p-4" style={{ border: "1px solid var(--border-fine)", borderRadius: "var(--radius-lg)" }}>
              <div className="space-y-2">
                <p className="font-medium">{isVisible(test) ? "Students can see these marks." : "Students cannot see these marks yet."}</p>
                <Button variant="outline" className="h-11 gap-2" disabled={visibilityBusy} onClick={toggleVisibility}>
                  {visibilityBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : isVisible(test) ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  {isVisible(test) ? "Hide these marks from students" : "Let students see these marks"}
                </Button>
              </div>
              {!isOnline(test) && (
                <div className="space-y-2">
                  <p className="font-medium">Fill in the marks from an Excel file</p>
                  <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                    Download the file, type the marks in the marksAwarded column, then choose the file here. The marks appear in the boxes for you to check and save.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" className="h-11 gap-2" onClick={downloadTemplate}><Download className="w-4 h-4" /> Download the file</Button>
                    <Button variant="outline" className="h-11 gap-2" onClick={() => fileRef.current?.click()}><Upload className="w-4 h-4" /> Choose the filled file</Button>
                    <input ref={fileRef} type="file" className="hidden" accept=".xlsx,.xls,.csv" onChange={readFile} />
                  </div>
                </div>
              )}
            </div>
          </details>

          {!isOnline(test) && (
            <div
              className="fixed bottom-0 inset-x-0 z-30 p-3 sm:p-4"
              style={{ background: "var(--background, white)", borderTop: "1px solid var(--border-fine)", boxShadow: "0 -4px 16px rgba(0,0,0,0.06)" }}
            >
              <div className="flex items-center justify-end gap-4 sm:pr-4">
                <p className="text-base text-right" role="status" style={{ color: changes.problems ? "var(--crimson-signal)" : unsaved ? "var(--amber-signal)" : "var(--emerald-signal)" }}>
                  {changes.problems
                    ? `${changes.problems} mark${changes.problems === 1 ? " has" : "s have"} a problem`
                    : unsaved
                      ? `${unsaved} mark${unsaved === 1 ? "" : "s"} not saved yet`
                      : (
                        <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-5 h-5" /> All marks saved</span>
                      )}
                </p>
                <Button
                  className="scores-save h-12 px-6 text-base gap-2 text-white"
                  style={{ background: "var(--violet-ink)" }}
                  disabled={!unsaved || saving}
                  onClick={save}
                >
                  {saving && <Loader2 className="w-5 h-5 animate-spin" />} Save marks
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <Card className="p-8 text-center">
          <p className="mb-4">This test is no longer available.</p>
          <Button onClick={() => setView("choose")}>Back to the list of tests</Button>
        </Card>
      )}

      <Dialog open={leaveAsk} onOpenChange={setLeaveAsk}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save your marks first?</DialogTitle>
          </DialogHeader>
          <p className="text-base" style={{ color: "var(--foreground-muted)" }}>
            {unsaved} mark{unsaved === 1 ? " is" : "s are"} not saved. If you go back without saving, {unsaved === 1 ? "it" : "they"} will be lost.
          </p>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" className="h-11" onClick={() => { setLeaveAsk(false); setDrafts(new Map()); setView("choose"); }}>
              Go back without saving
            </Button>
            <Button
              className="h-11 text-white"
              style={{ background: "var(--violet-ink)" }}
              disabled={saving}
              onClick={async () => {
                if (await save()) {
                  setLeaveAsk(false);
                  setView("choose");
                } else setLeaveAsk(false);
              }}
            >
              Save and go back
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
