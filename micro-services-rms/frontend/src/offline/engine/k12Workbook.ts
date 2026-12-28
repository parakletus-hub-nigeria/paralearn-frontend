import { designForClass, headingMax, type CardDesign, type SheetColumn } from "./cardDesign";
import type { ClassResult } from "./types";

/**
 * Builds the rows of a clean result sheet for the K12 backend's
 * result_up/process-result-sheets endpoint, from results already validated here.
 *
 * The K12 parser expects, per class tab: subject names on row 1 from column C, score labels
 * on row 2, students from row 3. It records only 1st CA, 2nd CA and Exam, so any other score
 * column (e.g. a 3rd CA) is left out and reported back to the caller.
 */
const K12_COMPONENTS: Array<{ key: "CA1" | "CA2" | "EXAM"; label: string; max: number }> = [
  { key: "CA1", label: "1st", max: 20 },
  { key: "CA2", label: "2nd", max: 20 },
  { key: "EXAM", label: "Exam", max: 60 },
];

const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

type Target = (typeof K12_COMPONENTS)[number]["key"];

/**
 * Where each of the design's columns goes, given what the sheet says they're out of. The design's
 * own choice is used when it fits ParaLearn's 20 / 20 / 60, which cuts anything higher. A class
 * marked differently (10, 20, 10, 20, 40) gets the arrangement that fits and moves the fewest
 * columns, so every subject's total stays exact. Null when nothing fits.
 */
function fitTargets(cols: SheetColumn[], maxes: Map<string, number>): Map<string, Target> | null {
  const sendable = cols.filter((c) => c.sendAs && maxes.has(c.key));
  let best: { moved: number; map: Map<string, Target> } | null = null;
  const place = (i: number, room: Record<Target, number>, moved: number, map: Map<string, Target>) => {
    if (best && moved >= best.moved) return;
    if (i === sendable.length) {
      best = { moved, map: new Map(map) };
      return;
    }
    const { key, sendAs } = sendable[i];
    const max = maxes.get(key)!;
    // The exam always stays in the exam column; the design's own choice is tried first
    const options = key === "EXAM" ? [sendAs!] : [sendAs!, ...K12_COMPONENTS.map((k) => k.key).filter((k) => k !== sendAs)];
    for (const t of options) {
      if (room[t] < max) continue;
      place(i + 1, { ...room, [t]: room[t] - max }, moved + (t === sendAs ? 0 : 1), map.set(key, t));
      map.delete(key);
    }
  };
  place(0, { CA1: 20, CA2: 20, EXAM: 60 }, 0, new Map());
  return (best as { map: Map<string, Target> } | null)?.map ?? null;
}

/**
 * Which ParaLearn column each score goes to. Usually its own; a card design with its own headings
 * says where its columns go (First Test + Second Test -> 1st CA), and those are added together.
 * The design applies only when the sheet used its headings, so a plain 1st CA / 2nd CA sheet for
 * the same class is still sent as it is.
 */
function targetFor(cls: ClassResult, designs: CardDesign[]): (key: string) => string | undefined {
  const cols = designForClass(designs, cls.name)?.table.sheetColumns;
  const used = !!cols && cls.subjects.some((s) =>
    s.components.some((comp) => comp.key !== "EXAM" && cols.some((c) => c.key === comp.key && letters(c.label) === letters(comp.label)))
  );
  // What the sheet says each column is out of, or the design's heading when the sheet doesn't say
  const maxes = new Map<string, number>();
  if (used) {
    for (const c of cols!) {
      const labels = cls.subjects.flatMap((s) => s.components.filter((comp) => comp.key === c.key).map((comp) => comp.label));
      const max = Math.max(...labels.map((l) => headingMax(l) ?? 0)) || headingMax(c.label);
      if (labels.length && max) maxes.set(c.key, max);
    }
  }
  const fitted = used ? fitTargets(cols!, maxes) : null;
  return (key) => {
    const own = used ? cols!.find((c) => c.key === key) : undefined;
    if (!own) return K12_COMPONENTS.find((k) => k.key === key)?.key;
    // Nothing fits: leave the column out and say so, rather than let ParaLearn cut the marks
    if (!own.sendAs || (maxes.has(key) && !fitted)) return undefined;
    return fitted?.get(key) ?? own.sendAs;
  };
}

/**
 * The score columns in these results that print on the cards but that ParaLearn doesn't store,
 * by label and without repeats (e.g. ["3rd CA"]), so the app can say so before and after sending.
 */
export function columnsParaLearnSkips(classes: ClassResult[], designs: CardDesign[] = []): string[] {
  const labels = new Set<string>();
  for (const cls of classes) {
    const target = targetFor(cls, designs);
    for (const s of cls.subjects) {
      for (const comp of s.components) {
        if (!target(comp.key)) labels.add(comp.label);
      }
    }
  }
  return [...labels];
}

export interface K12Sheet {
  name: string;
  rows: (string | number)[][];
}

export interface K12WorkbookPlan {
  /** One per class; classes with nothing ParaLearn can store are left out */
  sheets: K12Sheet[];
  /** Score columns K12 can't store, as "Class: Subject (label)" */
  droppedColumns: string[];
}

// Excel tab names: max 31 chars, none of : \ / ? * [ ]
const tabName = (name: string, used: Set<string>) => {
  const base = name.replace(/[:\\/?*[\]]/g, " ").trim().slice(0, 31) || "Class";
  let candidate = base;
  for (let i = 2; used.has(candidate.toLowerCase()); i++) candidate = `${base.slice(0, 28)} ${i}`;
  used.add(candidate.toLowerCase());
  return candidate;
};

export function buildK12Workbook(classes: ClassResult[], designs: CardDesign[] = []): K12WorkbookPlan {
  const used = new Set<string>();
  const droppedColumns: string[] = [];

  const sheets = classes.flatMap((cls): K12Sheet[] => {
    const target = targetFor(cls, designs);
    // A subject no one has a score in isn't sent, or ParaLearn would add it to the class empty
    const scored = cls.subjects.filter((s) =>
      cls.students.some((st) => Object.values(st.subjects.find((r) => r.subject === s.name)?.scores ?? {}).some((v) => typeof v === "number"))
    );
    const subjects = (scored.length ? scored : cls.subjects)
      .map((s) => ({ name: s.name, keys: K12_COMPONENTS.filter((k) => s.components.some((c) => target(c.key) === k.key)) }))
      .filter((s) => s.keys.length > 0);

    for (const s of cls.subjects) {
      for (const comp of s.components) {
        if (!target(comp.key)) droppedColumns.push(`${cls.name}: ${s.name} (${comp.label})`);
      }
    }

    if (cls.subjects.length && !subjects.length) return [];

    const subjectRow: (string | number)[] = [cls.name, ""];
    const labelRow: (string | number)[] = ["S/N", "Name"];
    for (const s of subjects) {
      s.keys.forEach((k, i) => {
        subjectRow.push(i === 0 ? s.name : "");
        labelRow.push(k.label);
      });
    }

    const studentRows = cls.students.map((student, idx) => {
      const row: (string | number)[] = [student.serial ?? idx + 1, student.name];
      for (const s of subjects) {
        const result = student.subjects.find((r) => r.subject === s.name);
        for (const k of s.keys) {
          const parts = Object.entries(result?.scores ?? {}).filter(([key, v]) => target(key) === k.key && typeof v === "number");
          // Added in hundredths so 7.1 + 8.2 stays 15.3
          row.push(parts.length ? Math.round(parts.reduce((sum, [, v]) => sum + v, 0) * 100) / 100 : "");
        }
      }
      return row;
    });

    return [{ name: tabName(cls.name, used), rows: [subjectRow, labelRow, ...studentRows] }];
  });

  return { sheets, droppedColumns };
}
