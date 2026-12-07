"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AppDispatch, RootState } from "@/reduxToolKit/store";
import { onboardingSetup, clearError, clearWizardData } from "@/reduxToolKit/setUp/setUpSlice";
import { routespath } from "@/lib/routepath";
import { schoolNeedsSetup } from "@/lib/schoolSetup";
import AuthHeader from "@/components/auth/authHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Loader2, Plus, X } from "lucide-react";
import { Step5ReportCardTemplates } from "./step5-report-card-templates";

// ── Presets: what most Nigerian schools use, all changeable ─────────────────
type SectionKey = "nursery" | "primary" | "jss" | "sss";
const SECTIONS: Array<{ key: SectionKey; label: string; classes: string[]; subjects: string[]; core: number }> = [
  {
    key: "nursery",
    label: "Nursery",
    classes: ["Playgroup", "Nursery 1", "Nursery 2", "Nursery 3"],
    subjects: ["Letter Work", "Number Work", "Rhymes", "Health Habits", "Social Habits", "Creative Arts", "Christian Religious Studies", "Islamic Religious Studies"],
    core: 6,
  },
  {
    key: "primary",
    label: "Primary",
    classes: ["Primary 1", "Primary 2", "Primary 3", "Primary 4", "Primary 5", "Primary 6"],
    subjects: [
      "English Language", "Mathematics", "Basic Science and Technology", "Social Studies", "Civic Education",
      "Cultural and Creative Arts", "Computer Studies", "Physical and Health Education", "Verbal Reasoning",
      "Quantitative Reasoning", "Agricultural Science", "Home Economics", "Christian Religious Studies",
      "Islamic Religious Studies", "Yoruba", "Igbo", "Hausa", "French",
    ],
    core: 8,
  },
  {
    key: "jss",
    label: "Junior Secondary (JSS)",
    classes: ["JSS 1", "JSS 2", "JSS 3"],
    subjects: [
      "English Language", "Mathematics", "Basic Science", "Basic Technology", "Social Studies", "Civic Education",
      "Business Studies", "Computer Studies", "Cultural and Creative Arts", "Physical and Health Education",
      "Agricultural Science", "Home Economics", "History", "Christian Religious Studies", "Islamic Religious Studies",
      "French", "Yoruba", "Igbo", "Hausa",
    ],
    core: 10,
  },
  {
    key: "sss",
    label: "Senior Secondary (SSS)",
    classes: ["SSS 1", "SSS 2", "SSS 3"],
    subjects: [
      "English Language", "Mathematics", "Civic Education", "Biology", "Chemistry", "Physics", "Further Mathematics",
      "Agricultural Science", "Economics", "Government", "Literature in English", "Geography", "Commerce",
      "Financial Accounting", "Computer Studies", "Data Processing", "Technical Drawing", "Christian Religious Studies",
      "Islamic Religious Studies", "Yoruba", "Igbo", "Hausa", "French",
    ],
    core: 4,
  },
];

const TERM_NAMES = ["First Term", "Second Term", "Third Term"];

interface Band { grade: string; min: number; max: number; description: string }
const SCALES: Array<{ key: string; label: string; bands: Band[] }> = [
  {
    key: "a80",
    label: "A is 80 and above",
    bands: [
      { grade: "A", min: 80, max: 100, description: "Excellent" },
      { grade: "B", min: 70, max: 79, description: "Very Good" },
      { grade: "C", min: 60, max: 69, description: "Good" },
      { grade: "D", min: 50, max: 59, description: "Pass" },
      { grade: "E", min: 40, max: 49, description: "Needs Improvement" },
      { grade: "F", min: 0, max: 39, description: "Fail" },
    ],
  },
  {
    key: "a70",
    label: "A is 70 and above",
    bands: [
      { grade: "A", min: 70, max: 100, description: "Excellent" },
      { grade: "B", min: 60, max: 69, description: "Very Good" },
      { grade: "C", min: 50, max: 59, description: "Good" },
      { grade: "D", min: 45, max: 49, description: "Fair" },
      { grade: "E", min: 40, max: 44, description: "Pass" },
      { grade: "F", min: 0, max: 39, description: "Fail" },
    ],
  },
];

// The school year that is running now: from August it is this year's.
function defaultStartYear(today = new Date()) {
  return today.getMonth() >= 7 ? today.getFullYear() : today.getFullYear() - 1;
}
function termDates(startYear: number) {
  const y = startYear;
  return [
    { start: `${y}-09-08`, end: `${y}-12-12` },
    { start: `${y + 1}-01-05`, end: `${y + 1}-04-02` },
    { start: `${y + 1}-04-20`, end: `${y + 1}-07-24` },
  ];
}
function termNow(dates: Array<{ start: string; end: string }>, today = new Date()) {
  const t = today.toISOString().slice(0, 10);
  const inside = dates.findIndex((d) => d.start <= t && t <= d.end);
  if (inside >= 0) return inside;
  const next = dates.findIndex((d) => t < d.start);
  return next >= 0 ? next : dates.length - 1;
}

// ── Saved draft, so a refresh or a lost connection loses nothing ────────────
interface Draft {
  step: number;
  startYear: number;
  dates: Array<{ start: string; end: string }>;
  currentTerm: number;
  classes: Array<{ id: string; name: string; section: SectionKey }>;
  subjects: Array<{ name: string; section: SectionKey }>;
  scale: string;
  bands: Band[];
  templateIds: string[];
}
const DRAFT_KEY = "school_setup_draft_v2";
function freshDraft(): Draft {
  const startYear = defaultStartYear();
  const dates = termDates(startYear);
  return { step: 1, startYear, dates, currentTerm: termNow(dates), classes: [], subjects: [], scale: "a80", bands: SCALES[0].bands, templateIds: [] };
}

// ── Small building blocks ────────────────────────────────────────────────────
function Choice({ selected, onClick, children, wide }: { selected: boolean; onClick: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`min-h-12 px-4 py-2 text-base font-medium text-left inline-flex items-center gap-2 transition-colors ${wide ? "w-full" : ""}`}
      style={{
        borderRadius: "var(--radius-lg, 12px)",
        border: `2px solid ${selected ? "#641BC4" : "#e2e8f0"}`,
        background: selected ? "#f3ebfc" : "white",
        color: selected ? "#641BC4" : "#0f172a",
      }}
    >
      <span
        className="w-5 h-5 shrink-0 rounded flex items-center justify-center"
        style={{ border: `2px solid ${selected ? "#641BC4" : "#cbd5e1"}`, background: selected ? "#641BC4" : "white" }}
        aria-hidden
      >
        {selected && <Check className="w-3.5 h-3.5 text-white" />}
      </span>
      {children}
    </button>
  );
}

function AddOwn({ placeholder, onAdd }: { placeholder: string; onAdd: (name: string) => void }) {
  const [value, setValue] = useState("");
  const add = () => {
    const name = value.trim().replace(/\s+/g, " ");
    if (!name) return;
    onAdd(name);
    setValue("");
  };
  return (
    <div className="flex gap-2 mt-3">
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())}
        placeholder={placeholder}
        className="h-12 text-base bg-white"
      />
      <Button type="button" variant="outline" className="h-12 gap-1.5 shrink-0" onClick={add} disabled={!value.trim()}>
        <Plus className="w-4 h-4" /> Add
      </Button>
    </div>
  );
}

const STEPS = ["School year", "Classes", "Subjects", "Grades", "Check and finish"];

export function SchoolSetupWizard() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const { loading } = useSelector((s: RootState) => s.setUp);
  const { user } = useSelector((s: RootState) => s.user);
  const roles: string[] = ((user as any)?.roles || []).map((r: any) => String(r).toLowerCase());
  const canSetUp = !roles.length || roles.some((r) => ["admin", "vp", "superadmin", "super-admin"].includes(r));

  // ── Is setup needed at all? ───────────────────────────────────────────────
  const [gate, setGate] = useState<"checking" | "needed" | "done" | "unknown">("checking");
  const check = useCallback(async () => {
    setGate("checking");
    const needs = await schoolNeedsSetup();
    setGate(needs === true ? "needed" : needs === false ? "done" : "unknown");
  }, []);
  useEffect(() => {
    check();
  }, [check]);
  useEffect(() => {
    if (gate === "done") router.replace(routespath.DASHBOARD);
  }, [gate, router]);

  // ── Answers ───────────────────────────────────────────────────────────────
  const [d, setD] = useState<Draft>(freshDraft);
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      if (saved?.dates?.length === 3) setD({ ...freshDraft(), ...saved });
    } catch {}
    setRestored(true);
  }, []);
  useEffect(() => {
    if (restored) localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  }, [d, restored]);
  const set = (patch: Partial<Draft>) => setD((prev) => ({ ...prev, ...patch }));
  const go = (step: number) => {
    set({ step });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const sessionName = `${d.startYear}/${d.startYear + 1}`;
  const sectionsInUse = SECTIONS.filter((s) => d.classes.some((c) => c.section === s.key));

  // Classes
  const hasClass = (name: string) => d.classes.some((c) => c.name.toLowerCase() === name.toLowerCase());
  const toggleClass = (name: string, section: SectionKey) =>
    set({
      classes: hasClass(name)
        ? d.classes.filter((c) => c.name.toLowerCase() !== name.toLowerCase())
        : [...d.classes, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name, section }],
    });
  const toggleSection = (s: (typeof SECTIONS)[number]) => {
    const all = s.classes.every(hasClass);
    if (all) set({ classes: d.classes.filter((c) => c.section !== s.key) });
    else {
      const add = s.classes.filter((n) => !hasClass(n)).map((name, i) => ({ id: `${Date.now()}-${s.key}-${i}`, name, section: s.key }));
      set({ classes: [...d.classes, ...add] });
    }
  };
  const orderedClasses = useMemo(() => {
    const sectionIndex = (k: SectionKey) => SECTIONS.findIndex((s) => s.key === k);
    return [...d.classes].sort(
      (a, b) => sectionIndex(a.section) - sectionIndex(b.section) || a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
  }, [d.classes]);

  // Subjects: picked per section, so each goes to that section's classes.
  const hasSubject = (name: string, section: SectionKey) => d.subjects.some((s) => s.section === section && s.name.toLowerCase() === name.toLowerCase());
  const toggleSubject = (name: string, section: SectionKey) =>
    set({
      subjects: hasSubject(name, section)
        ? d.subjects.filter((s) => !(s.section === section && s.name.toLowerCase() === name.toLowerCase()))
        : [...d.subjects, { name, section }],
    });
  // Entering the subjects step for the first time: tick the usual core subjects.
  const enterSubjects = () => {
    const missing = sectionsInUse.filter((s) => !d.subjects.some((x) => x.section === s.key));
    if (missing.length) set({ subjects: [...d.subjects, ...missing.flatMap((s) => s.subjects.slice(0, s.core).map((name) => ({ name, section: s.key })))] });
    go(3);
  };

  // ── Checks, in plain words ────────────────────────────────────────────────
  const problems = (step: number): string | null => {
    if (step === 1) {
      for (let i = 0; i < 3; i++) {
        const t = d.dates[i];
        if (!t.start || !t.end) return `Fill in both dates for ${TERM_NAMES[i]}.`;
        if (t.start >= t.end) return `${TERM_NAMES[i]} must end after it starts.`;
        if (i > 0 && t.start <= d.dates[i - 1].end) return `${TERM_NAMES[i]} must start after ${TERM_NAMES[i - 1]} ends.`;
      }
    }
    if (step === 2 && !d.classes.length) return "Choose at least one class.";
    if (step === 3) {
      const empty = sectionsInUse.find((s) => !d.subjects.some((x) => x.section === s.key));
      if (empty) return `Choose at least one subject for ${empty.label}.`;
    }
    if (step === 4) {
      const bad = d.bands.find((b) => !b.grade.trim() || b.min < 0 || b.min > 100);
      if (bad) return "Each grade needs a letter and a lowest mark between 0 and 100.";
    }
    return null;
  };
  const next = () => {
    const p = problems(d.step);
    if (p) return toast.error(p);
    if (d.step === 2) return enterSubjects();
    go(d.step + 1);
  };

  // ── Finish ────────────────────────────────────────────────────────────────
  const [finished, setFinished] = useState(false);
  const finish = async () => {
    for (const s of [1, 2, 3, 4]) {
      const p = problems(s);
      if (p) {
        go(s);
        return toast.error(p);
      }
    }
    // Highest band first; each band's top is the next band's bottom minus one.
    const bands = [...d.bands].sort((a, b) => b.min - a.min).map((b, i, all) => ({ ...b, max: i === 0 ? 100 : all[i - 1].min - 1 }));
    const subjectMap = new Map<string, { name: string; classIds: string[] }>();
    d.subjects.forEach((s) => {
      const key = s.name.toLowerCase();
      const ids = d.classes.filter((c) => c.section === s.section).map((c) => c.id);
      const entry = subjectMap.get(key) ?? { name: s.name, classIds: [] };
      entry.classIds.push(...ids.filter((id) => !entry.classIds.includes(id)));
      subjectMap.set(key, entry);
    });
    const payload = {
      currentSession: sessionName,
      currentTerm: TERM_NAMES[d.currentTerm],
      session: {
        session: sessionName,
        startsAt: `${d.dates[0].start}T00:00:00.000Z`,
        endsAt: `${d.dates[2].end}T23:59:59.000Z`,
        terms: d.dates.map((t, i) => ({ term: TERM_NAMES[i], startsAt: `${t.start}T00:00:00.000Z`, endsAt: `${t.end}T23:59:59.000Z` })),
      },
      classes: orderedClasses.map((c, i) => ({ localId: c.id, name: c.name, level: i + 1, capacity: 40 })),
      subjects: [...subjectMap.values()].filter((s) => s.classIds.length),
      gradingSystem: "letter_grade",
      gradeBoundaries: bands,
      settings: { timezone: "Africa/Lagos", currency: "NGN", enableParentPortal: true, enableEmailNotifications: true },
      selectedReportCardTemplateIds: d.templateIds,
    };
    try {
      await dispatch(onboardingSetup(payload as any)).unwrap();
      dispatch(clearError());
      dispatch(clearWizardData());
      localStorage.removeItem(DRAFT_KEY);
      setFinished(true);
      window.scrollTo({ top: 0 });
    } catch (e: any) {
      dispatch(clearError());
      toast.error(
        (typeof e === "string" ? e : e?.message) || "Setup did not finish. Your answers are kept; check your internet and tap Finish again.",
      );
    }
  };

  // ── Screens ───────────────────────────────────────────────────────────────
  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-slate-50">
      <AuthHeader />
      <main className="mx-auto max-w-3xl px-4 sm:px-6 py-6 sm:py-10">{children}</main>
    </div>
  );
  const panel = "bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-8";

  if (gate === "checking" || gate === "done") {
    return shell(
      <div className={`${panel} flex items-center gap-3 text-base text-slate-600`}>
        <Loader2 className="w-5 h-5 animate-spin text-[#641BC4]" />
        {gate === "done" ? "Your school is already set up. Opening your dashboard…" : "Checking your school…"}
      </div>,
    );
  }
  if (gate === "unknown") {
    return shell(
      <div className={`${panel} space-y-4`}>
        <h1 className="text-2xl font-bold text-slate-900">We could not check your school</h1>
        <p className="text-base text-slate-600">This is usually the internet connection. If your school is already set up, go to your dashboard.</p>
        <div className="flex flex-col sm:flex-row gap-3">
          <Button className="h-12 text-base bg-[#641BC4] hover:bg-[#5a2ba8] text-white" onClick={check}>Try again</Button>
          <Button variant="outline" className="h-12 text-base" onClick={() => router.push(routespath.DASHBOARD)}>Go to my dashboard</Button>
        </div>
      </div>,
    );
  }
  if (!canSetUp) {
    return shell(
      <div className={`${panel} space-y-4`}>
        <h1 className="text-2xl font-bold text-slate-900">Your school is not set up yet</h1>
        <p className="text-base text-slate-600">Only the school admin can do the first setup. Ask them to sign in and finish it.</p>
        <Button variant="outline" className="h-12 text-base" onClick={() => router.push(routespath.DASHBOARD)}>Go to my dashboard</Button>
      </div>,
    );
  }
  if (finished) {
    return shell(
      <div className={`${panel} space-y-6 text-center`}>
        <CheckCircle2 className="w-16 h-16 mx-auto text-emerald-500" />
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Your school is ready</h1>
          <p className="mt-2 text-base text-slate-600">
            {sessionName}, {TERM_NAMES[d.currentTerm]}. {d.classes.length} classes and {new Set(d.subjects.map((s) => s.name.toLowerCase())).size} subjects are in place.
          </p>
        </div>
        <div className="text-left space-y-2">
          <p className="font-semibold text-slate-900">What to do next</p>
          <ol className="list-decimal pl-5 space-y-1 text-base text-slate-700">
            <li>Add your teachers and students. The easiest way is to upload them from an Excel file.</li>
            <li>Put each student in their class, and give each teacher their classes and subjects.</li>
            <li>Teachers can then enter marks, and you can make report cards.</li>
          </ol>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button className="h-12 px-6 text-base bg-[#641BC4] hover:bg-[#5a2ba8] text-white" onClick={() => router.push(routespath.BULK_UPLOAD)}>
            Add teachers and students
          </Button>
          <Button variant="outline" className="h-12 px-6 text-base" onClick={() => router.push(routespath.DASHBOARD)}>
            Go to my dashboard
          </Button>
        </div>
      </div>,
    );
  }

  const stepTitle = [
    "",
    "Which school year are you in?",
    "Which classes does your school have?",
    "Which subjects do you teach?",
    "How do you grade?",
    "Check your answers",
  ][d.step];

  return shell(
    <div className="space-y-5">
      <div>
        <p className="text-sm font-semibold text-[#641BC4]">Set up your school · Step {d.step} of 5</p>
        <div className="mt-2 flex gap-1.5" aria-hidden>
          {STEPS.map((_, i) => (
            <div key={i} className="h-2 flex-1 rounded-full" style={{ background: i < d.step ? "#641BC4" : "#e2e8f0" }} />
          ))}
        </div>
        <h1 className="mt-4 text-2xl sm:text-3xl font-bold text-slate-900">{stepTitle}</h1>
        {d.step === 1 && <p className="mt-1 text-base text-slate-600">This takes about 5 minutes. You can change everything later in Settings.</p>}
      </div>

      {d.step === 1 && (
        <div className={`${panel} space-y-6`}>
          <div>
            <p className="text-base font-semibold text-slate-900 mb-3">School year</p>
            <div className="flex flex-wrap gap-2">
              {[...new Set([defaultStartYear(), defaultStartYear() + 1, d.startYear])].sort().map((y) => (
                <Choice
                  key={y}
                  selected={d.startYear === y}
                  onClick={() => {
                    const dates = termDates(y);
                    set({ startYear: y, dates, currentTerm: termNow(dates) });
                  }}
                >
                  {y}/{y + 1}
                </Choice>
              ))}
            </div>
          </div>
          <div>
            <p className="text-base font-semibold text-slate-900 mb-3">Which term is it now?</p>
            <div className="flex flex-wrap gap-2">
              {TERM_NAMES.map((t, i) => (
                <Choice key={t} selected={d.currentTerm === i} onClick={() => set({ currentTerm: i })}>{t}</Choice>
              ))}
            </div>
          </div>
          <details className="text-base">
            <summary className="cursor-pointer min-h-11 flex items-center text-[#641BC4]">Change the term dates</summary>
            <div className="mt-3 space-y-4">
              {TERM_NAMES.map((t, i) => (
                <div key={t} className="grid grid-cols-1 sm:grid-cols-[140px_1fr_1fr] gap-2 sm:items-center">
                  <span className="font-medium text-slate-800">{t}</span>
                  <label className="text-sm text-slate-600">
                    Starts
                    <Input type="date" className="h-11 mt-1" value={d.dates[i].start} onChange={(e) => set({ dates: d.dates.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)) })} />
                  </label>
                  <label className="text-sm text-slate-600">
                    Ends
                    <Input type="date" className="h-11 mt-1" value={d.dates[i].end} onChange={(e) => set({ dates: d.dates.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)) })} />
                  </label>
                </div>
              ))}
            </div>
          </details>
        </div>
      )}

      {d.step === 2 && (
        <div className="space-y-4">
          <p className="text-base text-slate-600">Tap a section to add all its classes, then tap any class you do not have to remove it.</p>
          {SECTIONS.map((s) => {
            const all = s.classes.every(hasClass);
            const own = d.classes.filter((c) => c.section === s.key && !s.classes.some((n) => n.toLowerCase() === c.name.toLowerCase()));
            return (
              <div key={s.key} className={`${panel} space-y-3`}>
                <Choice selected={all} onClick={() => toggleSection(s)} wide>
                  <span className="text-lg">{s.label}</span>
                </Choice>
                {(all || d.classes.some((c) => c.section === s.key)) && (
                  <>
                    <div className="flex flex-wrap gap-2 pl-1">
                      {s.classes.map((n) => (
                        <Choice key={n} selected={hasClass(n)} onClick={() => toggleClass(n, s.key)}>{n}</Choice>
                      ))}
                      {own.map((c) => (
                        <Choice key={c.id} selected onClick={() => toggleClass(c.name, s.key)}>{c.name}</Choice>
                      ))}
                    </div>
                    <AddOwn placeholder={`Another ${s.label.split(" ")[0]} class, e.g. ${s.classes[0]}B`} onAdd={(n) => !hasClass(n) && toggleClass(n, s.key)} />
                  </>
                )}
              </div>
            );
          })}
          <p className="text-base font-medium text-slate-800">{d.classes.length ? `${d.classes.length} classes chosen.` : "No classes chosen yet."}</p>
        </div>
      )}

      {d.step === 3 && (
        <div className="space-y-4">
          <p className="text-base text-slate-600">We ticked the usual subjects. Tap to add or remove. Each subject goes to every class in that section.</p>
          {sectionsInUse.map((s) => {
            const own = d.subjects.filter((x) => x.section === s.key && !s.subjects.some((n) => n.toLowerCase() === x.name.toLowerCase()));
            const count = d.subjects.filter((x) => x.section === s.key).length;
            return (
              <div key={s.key} className={`${panel} space-y-3`}>
                <p className="text-lg font-semibold text-slate-900">
                  {s.label} <span className="text-sm font-normal text-slate-500">· {count} subjects</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {s.subjects.map((n) => (
                    <Choice key={n} selected={hasSubject(n, s.key)} onClick={() => toggleSubject(n, s.key)}>{n}</Choice>
                  ))}
                  {own.map((x) => (
                    <Choice key={x.name} selected onClick={() => toggleSubject(x.name, s.key)}>{x.name}</Choice>
                  ))}
                </div>
                <AddOwn placeholder="Another subject, e.g. Phonics" onAdd={(n) => !hasSubject(n, s.key) && toggleSubject(n, s.key)} />
              </div>
            );
          })}
        </div>
      )}

      {d.step === 4 && (
        <div className={`${panel} space-y-5`}>
          <p className="text-base text-slate-600">Choose the grading your school uses on report cards.</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {SCALES.map((sc) => (
              <button
                key={sc.key}
                type="button"
                onClick={() => set({ scale: sc.key, bands: sc.bands })}
                aria-pressed={d.scale === sc.key}
                className="text-left p-4 rounded-xl"
                style={{ border: `2px solid ${d.scale === sc.key ? "#641BC4" : "#e2e8f0"}`, background: d.scale === sc.key ? "#f3ebfc" : "white" }}
              >
                <p className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  {d.scale === sc.key && <Check className="w-4 h-4 text-[#641BC4]" />} {sc.label}
                </p>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  {sc.bands.map((b) => `${b.grade} ${b.min}${b.min === 0 ? `–${b.max}` : "+"}`).join(" · ")}
                </p>
              </button>
            ))}
          </div>
          <details className="text-base">
            <summary className="cursor-pointer min-h-11 flex items-center text-[#641BC4]">Change the grades</summary>
            <div className="mt-3 space-y-2">
              <p className="text-sm text-slate-600">For each grade, type the lowest mark (out of 100) that gets it.</p>
              {d.bands.map((b, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input aria-label="Grade" className="h-11 w-20 text-center" value={b.grade} onChange={(e) => set({ scale: "custom", bands: d.bands.map((x, j) => (j === i ? { ...x, grade: e.target.value } : x)) })} />
                  <span className="text-sm text-slate-600 shrink-0">from</span>
                  <Input aria-label="Lowest mark" inputMode="numeric" className="h-11 w-20 text-center" value={String(b.min)} onChange={(e) => set({ scale: "custom", bands: d.bands.map((x, j) => (j === i ? { ...x, min: Number(e.target.value) || 0 } : x)) })} />
                  <Input aria-label="Meaning" className="h-11 flex-1" value={b.description} onChange={(e) => set({ scale: "custom", bands: d.bands.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)) })} />
                  <Button type="button" variant="ghost" className="h-11 px-2" aria-label="Remove grade" disabled={d.bands.length <= 2} onClick={() => set({ scale: "custom", bands: d.bands.filter((_, j) => j !== i) })}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
              <Button type="button" variant="outline" className="h-11 gap-1.5" onClick={() => set({ scale: "custom", bands: [...d.bands, { grade: "", min: 0, max: 0, description: "" }] })}>
                <Plus className="w-4 h-4" /> Add a grade
              </Button>
            </div>
          </details>
        </div>
      )}

      {d.step === 5 && (
        <div className="space-y-4">
          {[
            { step: 1, title: "School year", text: `${sessionName}. It is now ${TERM_NAMES[d.currentTerm]}.` },
            { step: 2, title: "Classes", text: `${d.classes.length}: ${orderedClasses.map((c) => c.name).join(", ")}` },
            {
              step: 3,
              title: "Subjects",
              text: sectionsInUse.map((s) => `${s.label}: ${d.subjects.filter((x) => x.section === s.key).length}`).join(" · "),
            },
            { step: 4, title: "Grades", text: [...d.bands].sort((a, b) => b.min - a.min).map((b) => `${b.grade} from ${b.min}`).join(", ") },
          ].map((row) => (
            <div key={row.step} className={`${panel} flex items-start gap-4`}>
              <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-base font-semibold text-slate-900">{row.title}</p>
                <p className="text-base text-slate-600 break-words">{row.text}</p>
              </div>
              <Button type="button" variant="outline" className="h-11 shrink-0" onClick={() => go(row.step)}>Change</Button>
            </div>
          ))}
          <details className={panel}>
            <summary className="cursor-pointer text-base font-semibold text-slate-900">Report card design (you can skip this)</summary>
            <div className="mt-4">
              <Step5ReportCardTemplates
                selectedTemplateIds={d.templateIds}
                onToggle={(id) => set({ templateIds: d.templateIds.includes(id) ? d.templateIds.filter((x) => x !== id) : [...d.templateIds, id] })}
              />
            </div>
          </details>
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3 pt-2">
        <Button variant="outline" className="h-12 text-base gap-2" disabled={d.step === 1} onClick={() => go(d.step - 1)}>
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
        {d.step < 5 ? (
          <Button className="h-12 px-8 text-base gap-2 bg-[#641BC4] hover:bg-[#5a2ba8] text-white" onClick={next}>
            Next <ArrowRight className="w-4 h-4" />
          </Button>
        ) : (
          <Button className="h-12 px-8 text-base gap-2 bg-emerald-600 hover:bg-emerald-700 text-white" disabled={loading} onClick={finish}>
            {loading && <Loader2 className="w-5 h-5 animate-spin" />} Finish setup
          </Button>
        )}
      </div>
      <p className="text-sm text-slate-500 text-center">Your answers are saved on this device as you go.</p>
    </div>,
  );
}
