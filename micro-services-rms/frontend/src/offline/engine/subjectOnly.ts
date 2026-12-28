import { subjectKey, type SheetRows } from "./parseWorkbook";
import type { ParsedClass } from "./types";

const TEACHER_SHEET = /^teacher('?s)?\s*data$/i;

/**
 * One subject's marks from a file that holds several (e.g. a class broadsheet), as plain
 * single-subject sheets in the layout parseWorkbookRows reads. Used when a teacher sends marks for
 * one subject, so the other subjects' columns in their file don't ride along unchecked.
 * Teacher Data tabs (comments, attendance) are kept as they were.
 */
export function subjectOnlySheets(classes: ParsedClass[], subjectName: string, original: SheetRows[]): SheetRows[] {
  const want = subjectKey(subjectName);
  const out: SheetRows[] = [];
  for (const cls of classes) {
    const subject = cls.subjects.find((s) => subjectKey(s.name) === want);
    if (!subject) continue;
    const rows: unknown[][] = [
      ["Class", cls.name, "Subject", subject.name],
      ["S/N", "Student Name", "Admission No", ...subject.components.map((c) => c.label)],
    ];
    cls.students.forEach((st, i) => {
      const marks = st.scores[subject.name] || {};
      rows.push([i + 1, st.name, st.admissionNo || "", ...subject.components.map((c) => marks[c.key] ?? "")]);
    });
    out.push({ name: cls.name, rows });
  }
  return [...out, ...original.filter((s) => TEACHER_SHEET.test(s.name.trim()))];
}
