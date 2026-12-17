import { designForClass, type CardDesign } from "./cardDesign";
import type { ClassResult } from "./types";

/**
 * Builds the rows of a clean result sheet for the K12 backend's
 * result_up/process-result-sheets endpoint, from results already validated here.
 *
 * The K12 parser expects, per class tab: subject names on row 1 from column C, score labels
 * on row 2, students from row 3. It records only 1st CA, 2nd CA and Exam, so any other score
 * column (e.g. a 3rd CA) is left out and reported back to the caller.
 */
const K12_COMPONENTS: Array<{ key: string; label: string }> = [
  { key: "CA1", label: "1st" },
  { key: "CA2", label: "2nd" },
  { key: "EXAM", label: "Exam" },
];

const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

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
  return (key) => {
    const own = used ? cols!.find((c) => c.key === key) : undefined;
    return own ? own.sendAs : K12_COMPONENTS.find((k) => k.key === key)?.key;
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
    const subjects = cls.subjects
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
