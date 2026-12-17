import type {
  ParsedClass,
  ParsedStudent,
  ParsedWorkbook,
  ScoreComponent,
  SheetIssue,
  SubjectColumns,
  TeacherRecord,
} from "./types";
import { SUBJECT_MAX } from "./grading";
import { headingMax } from "./cardDesign";
import { expandFlatSheet } from "./flatSheet";

/**
 * Reads the ParaLearn result-sheet layout (the same one the K12 backend's
 * result_up/process-result-sheets endpoint accepts, so the file can be synced as-is):
 *
 *   row A:  <class title> | (blank) | Mathematics |        |      | English | ...
 *   row B:  S/N           | Name    | 1st CA      | 2nd CA | Exam | 1st CA  | ...
 *   row C+: 1             | Ada Obi | 15          | 18     | 55   | ...
 *
 * One tab per class (tab name = class name). Subject names may be merged across their
 * columns. Some schools put a title row first, so the subject row may be row 1 or 2.
 * Columns such as "Admission No" or "Gender" between the name and the first subject are
 * read as student details, not subjects.
 * A "Total" column, if present, is ignored and recalculated. An optional "Teacher Data"
 * tab carries behaviour ratings, comments and attendance.
 */

export interface SheetRows {
  name: string;
  rows: unknown[][];
  /** Line in the original file for each row, when rows were rearranged (CSV template) */
  rowNumbers?: number[];
  /** The file this tab came from, when several files are opened together */
  fileName?: string;
}

const TEACHER_SHEET = /^teacher('?s)?\s*data$/i;

const isBlank = (v: unknown) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");
const cellText = (v: unknown) => (isBlank(v) ? "" : String(v).trim());

export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Maps a score-column header to a stable key; "Total" columns return null (recalculated) */
export function componentKey(label: string): string | null {
  const l = label.trim().toUpperCase().replace(/\s+/g, " ");
  if (!l) return null;
  if (l.includes("TOTAL")) return null;
  if (l.includes("EXAM")) return "EXAM";
  if (/^(1ST|FIRST|CA ?1|1)\b/.test(l) || l === "CA1") return "CA1";
  if (/^(2ND|SECOND|CA ?2|2)\b/.test(l) || l === "CA2") return "CA2";
  if (/^(3RD|THIRD|CA ?3|3)\b/.test(l) || l === "CA3") return "CA3";
  return l.replace(/[^A-Z0-9]+/g, "_");
}

const ADMISSION_HEADER = /^(admission|adm\.?|reg(istration)?|matric|student ?id)\b/i;
const IDENTITY_HEADER = /^(admission|adm\.?|reg(istration)?|matric|student ?(id|name)|names?|gender|sex|class|arm|s\/?n|no\.?)\b/i;

function hasSubjectNames(row: unknown[] | undefined): boolean {
  return (row || []).slice(2).some((c) => typeof c === "string" && c.trim().length > 0 && !IDENTITY_HEADER.test(c.trim()));
}

function parseScore(raw: unknown): { value: number | null; invalid: boolean } {
  if (isBlank(raw)) return { value: null, invalid: false };
  if (typeof raw === "number") return { value: raw, invalid: !Number.isFinite(raw) };
  const text = String(raw).trim();
  // Common placeholders for "did not sit"
  if (/^(-|–|—|nil|n\/?a|abs|absent)$/i.test(text)) return { value: null, invalid: false };
  const n = Number(text.replace(/,/g, ""));
  return Number.isFinite(n) ? { value: n, invalid: false } : { value: null, invalid: true };
}

/**
 * The maximum a heading states ("Second Test (20)" -> 20), which marks above it are lowered to.
 * Numbers under 5 are ignored: "Test (1)" and "Test (2)" number the tests rather than mark them.
 */
const statedMax = (label: string): number | null => {
  const max = headingMax(label);
  return max !== null && max >= 5 ? max : null;
};

const cappedMessage = (name: string, v: number, subject: string, label: string, max: number) =>
  `${name}: ${v} in ${subject} ${label} is more than the ${max} it's out of, so it was counted as ${max}.`;

function parseClassSheet(sheet: SheetRows, issues: SheetIssue[]): ParsedClass | null {
  const rows = sheet.rows;
  const subjectRowIdx = !hasSubjectNames(rows[0]) && hasSubjectNames(rows[1]) ? 1 : 0;
  const metricRowIdx = subjectRowIdx + 1;
  const firstStudentIdx = metricRowIdx + 1;
  const subjectRow = rows[subjectRowIdx] || [];
  const metricRow = rows[metricRowIdx] || [];

  if (!hasSubjectNames(subjectRow)) {
    issues.push({
      level: "error",
      sheet: sheet.name,
      message: "No subject names found. Put subject names in row 1 (or row 2 under a title), starting from column C.",
    });
    return null;
  }

  // Student-detail columns sitting where subjects start (e.g. "Admission No")
  let admissionCol = -1;
  const identityCols = new Set<number>();
  for (let c = 2; c < subjectRow.length; c++) {
    const label = cellText(subjectRow[c]);
    if (!label || !IDENTITY_HEADER.test(label) || cellText(metricRow[c])) continue;
    identityCols.add(c);
    if (admissionCol < 0 && ADMISSION_HEADER.test(label)) admissionCol = c;
  }

  // Column index -> subject + component
  const columns = new Map<number, { subject: string; key: string; label: string; max: number | null }>();
  const subjects: SubjectColumns[] = [];
  let current: SubjectColumns | null = null;
  const width = Math.max(subjectRow.length, metricRow.length);
  for (let c = 2; c < width; c++) {
    if (identityCols.has(c)) {
      current = null;
      continue;
    }
    const subjectName = cellText(subjectRow[c]);
    if (subjectName) {
      current = subjects.find((s) => s.name.toLowerCase() === subjectName.toLowerCase()) || null;
      if (current) {
        issues.push({ level: "warning", sheet: sheet.name, message: `"${subjectName}" appears twice; its columns were combined.` });
      } else {
        current = { name: subjectName, components: [] };
        subjects.push(current);
      }
    }
    const label = cellText(metricRow[c]);
    if (!current || !label) continue;
    const key = componentKey(label);
    if (!key) continue;
    if (current.components.some((comp) => comp.key === key)) {
      issues.push({ level: "warning", sheet: sheet.name, message: `${current.name} has two "${label}" columns; only the first is used.` });
      continue;
    }
    current.components.push({ key, label } satisfies ScoreComponent);
    columns.set(c, { subject: current.name, key, label, max: statedMax(label) });
  }

  const scored = subjects.filter((s) => s.components.length > 0);
  for (const s of subjects) {
    if (!s.components.length) {
      issues.push({
        level: "warning",
        sheet: sheet.name,
        message: `${s.name} has no score columns (like 1st CA, 2nd CA, Exam) under it, so it was skipped.`,
      });
    }
  }
  if (!scored.length) {
    issues.push({
      level: "error",
      sheet: sheet.name,
      row: metricRowIdx + 1,
      message: "No score columns found. The row under the subject names should label each column (1st CA, 2nd CA, Exam).",
    });
    return null;
  }

  const students: ParsedStudent[] = [];
  const seenNames = new Map<string, number>();
  for (let r = firstStudentIdx; r < rows.length; r++) {
    const row = rows[r] || [];
    const name = cellText(row[1]).replace(/\s+/g, " ");
    const excelRow = sheet.rowNumbers?.[r] ?? r + 1;
    if (!name) {
      const hasScores = [...columns.keys()].some((c) => !isBlank(row[c]));
      if (hasScores) issues.push({ level: "warning", sheet: sheet.name, row: excelRow, message: "Scores without a student name; row skipped." });
      continue;
    }

    const normalized = normalizeName(name);
    if (seenNames.has(normalized)) {
      issues.push({
        level: "warning",
        sheet: sheet.name,
        row: excelRow,
        message: `${name} also appears in row ${seenNames.get(normalized)}. Both were kept; check this isn't a duplicate.`,
      });
    } else {
      seenNames.set(normalized, excelRow);
    }

    const scores: ParsedStudent["scores"] = {};
    for (const [c, { subject, key, label, max }] of columns) {
      const { value, invalid } = parseScore(row[c]);
      if (invalid) {
        issues.push({ level: "warning", sheet: sheet.name, row: excelRow, message: `${name}: "${cellText(row[c])}" in ${subject} isn't a number; treated as blank.` });
        continue;
      }
      if (value === null) continue;
      let v = value;
      if (v < 0) {
        issues.push({ level: "warning", sheet: sheet.name, row: excelRow, message: `${name}: negative score ${v} in ${subject}; treated as 0.` });
        v = 0;
      }
      if (max !== null && v > max) {
        issues.push({ level: "warning", sheet: sheet.name, row: excelRow, message: cappedMessage(name, v, subject, label, max) });
        v = max;
      }
      (scores[subject] ||= {})[key] = v;
    }

    for (const [subject, parts] of Object.entries(scores)) {
      const total = Object.values(parts).reduce((a, b) => a + b, 0);
      if (total > SUBJECT_MAX) {
        issues.push({
          level: "warning",
          sheet: sheet.name,
          row: excelRow,
          message: `${name}: ${subject} adds up to ${total}, over ${SUBJECT_MAX}. Check the scores.`,
        });
      }
    }

    const serialNum = Number(cellText(row[0]));
    students.push({
      row: excelRow,
      serial: Number.isFinite(serialNum) && cellText(row[0]) ? serialNum : null,
      name,
      admissionNo: admissionCol >= 0 ? cellText(row[admissionCol]) || null : null,
      scores,
    });
  }

  if (!students.length) {
    issues.push({ level: "warning", sheet: sheet.name, message: "No students found on this tab; it was skipped." });
    return null;
  }
  return { name: sheet.name.trim(), subjects: scored, students };
}

function parseTeacherSheet(sheet: SheetRows, issues: SheetIssue[]): TeacherRecord[] {
  const rows = sheet.rows;
  const headerIdx = rows.findIndex((r) => (r || []).some((c) => /name/i.test(cellText(c))));
  if (headerIdx < 0) {
    issues.push({ level: "warning", sheet: sheet.name, message: "No Name column found; behaviour ratings and comments were not read." });
    return [];
  }
  const header = (rows[headerIdx] || []).map(cellText);
  const find = (re: RegExp) => header.findIndex((h) => re.test(h));
  const nameCol = find(/name/i);
  const classCol = find(/^class$/i);
  const commentCol = find(/comment|remark/i);
  const presentCol = find(/present|attend/i);
  const openedCol = find(/opened|school days|days open|total days/i);
  const ageCol = find(/^age$/i);
  const sexCol = find(/^(sex|gender)$/i);
  const punctualCol = find(/(times|days) punctual/i);
  const skip = new Set([nameCol, classCol, commentCol, presentCol, openedCol, ageCol, sexCol, punctualCol, find(/^(s\/?n|no\.?|reg|admission)/i)]);

  const records: TeacherRecord[] = [];
  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r] || [];
    const name = cellText(row[nameCol]);
    if (!name) continue;
    const traits: Record<string, number> = {};
    const unrated: string[] = [];
    header.forEach((h, c) => {
      if (!h || skip.has(c)) return;
      if (isBlank(row[c])) unrated.push(h);
      const n = Number(cellText(row[c]));
      // Same rule as the K12 backend: a blank rating counts as 5
      traits[h] = isBlank(row[c]) || !Number.isFinite(n) ? 5 : Math.max(1, Math.min(5, n));
    });
    const num = (c: number) => {
      if (c < 0 || isBlank(row[c])) return null;
      const n = Number(cellText(row[c]));
      return Number.isFinite(n) ? n : null;
    };
    records.push({
      name,
      className: classCol >= 0 ? cellText(row[classCol]) || null : null,
      traits,
      comment: commentCol >= 0 ? cellText(row[commentCol]) || null : null,
      daysPresent: num(presentCol),
      daysOpened: num(openedCol),
      unrated,
      age: ageCol >= 0 ? cellText(row[ageCol]) || null : null,
      sex: sexCol >= 0 ? cellText(row[sexCol]) || null : null,
      timesPunctual: num(punctualCol),
    });
  }
  return records;
}

/**
 * Reads a teacher's single-subject score sheet tab:
 *   Row 1: Class | <ClassName> | Subject | <SubjectName>
 *   Row 2: S/N   | Student Name | Admission No | 1st CA | 2nd CA | Exam
 *   Row 3+: 1    | Ada Obi      | STU-001      | 15     | 18     | 55
 */
function parseSubjectSheet(sheet: SheetRows, issues: SheetIssue[]): ParsedClass | null {
  const rows = sheet.rows;
  if (rows.length < 2) return null;
  const meta = rows[0] || [];
  // Teachers sometimes type "Class:" or "Subject :"; the row still identifies a teacher score sheet
  if (!/^class\s*:?$/i.test(cellText(meta[0])) || !/^subject\s*:?$/i.test(cellText(meta[2]))) return null;
  const className = cellText(meta[1]).replace(/\s+/g, " ");
  const subjectName = cellText(meta[3]).replace(/\s+/g, " ");
  if (!className || !subjectName) return null;

  const header = (rows[1] || []).map(cellText);
  const nameCol = header.findIndex((h) => /^(student'?s?\s*)?(full\s*)?names?$/i.test(h));
  if (nameCol < 0) return null;
  const serialCol = header.findIndex((h) => /^(s\/?n|no\.?|serial|#)$/i.test(h));
  const admissionCol = header.findIndex((h) => ADMISSION_HEADER.test(h));

  const components: ScoreComponent[] = [];
  const scoreCols: Array<{ col: number; key: string }> = [];
  header.forEach((h, c) => {
    if (c === nameCol || c === serialCol || c === admissionCol || !h) return;
    const key = componentKey(h);
    if (!key) return;
    if (components.some((comp) => comp.key === key)) return;
    components.push({ key, label: h });
    scoreCols.push({ col: c, key });
  });
  if (!scoreCols.length) return null;

  // What each column is out of: from the header ("1st CA (20)", "Exam /60", "out of 60"), or, for the
  // app's own sheets with 1st CA, 2nd CA and Exam only, the template's 20 / 20 / 60. Marks are lowered
  // only to a maximum the header states; over an assumed one they are kept and pointed out, because
  // some schools split their marks differently under the same plain headings.
  const maxFor = new Map<string, number>();
  const defaults: Record<string, number> = { CA1: 20, CA2: 20, EXAM: 60 };
  // Only the template's standard set (1st CA, 2nd CA, Exam) implies 20/20/60; a 1st CA + Exam sheet is often 40/60
  const keys = scoreCols.map(({ key }) => key).sort().join(",");
  const useDefaults = keys === "CA1,CA2,EXAM";
  for (const { col, key } of scoreCols) {
    const stated = statedMax(header[col]);
    if (stated !== null) maxFor.set(key, stated);
    else if (useDefaults) maxFor.set(key, defaults[key]);
  }

  const label = `${className} (${subjectName})`;
  const students: ParsedStudent[] = [];
  for (let r = 2; r < rows.length; r++) {
    const row = rows[r] || [];
    const name = cellText(row[nameCol]).replace(/\s+/g, " ");
    const excelRow = sheet.rowNumbers?.[r] ?? r + 1;
    if (!name) {
      if (scoreCols.some(({ col }) => !isBlank(row[col]))) {
        issues.push({ level: "warning", sheet: label, row: excelRow, message: "Scores without a student name; row skipped." });
      }
      continue;
    }

    const parts: Record<string, number> = {};
    for (const { col, key } of scoreCols) {
      const { value, invalid } = parseScore(row[col]);
      if (invalid) {
        issues.push({ level: "warning", sheet: label, row: excelRow, message: `${name}: "${cellText(row[col])}" in ${subjectName} isn't a number; treated as blank.` });
        continue;
      }
      if (value === null) continue;
      let v = value;
      if (v < 0) {
        issues.push({ level: "warning", sheet: label, row: excelRow, message: `${name}: negative score ${v} in ${subjectName}; treated as 0.` });
        v = 0;
      }
      const max = maxFor.get(key);
      if (max !== undefined && v > max) {
        const colLabel = components.find((comp) => comp.key === key)?.label || key;
        if (statedMax(colLabel) !== null) {
          issues.push({ level: "warning", sheet: label, row: excelRow, message: cappedMessage(name, v, subjectName, colLabel, max) });
          v = max;
        } else {
          issues.push({ level: "warning", sheet: label, row: excelRow, message: `${name}: ${v} in ${subjectName} ${colLabel} is more than the ${max} it's out of. Check the score.` });
        }
      }
      parts[key] = v;
    }
    const total = Object.values(parts).reduce((a, b) => a + b, 0);
    if (total > SUBJECT_MAX) {
      issues.push({ level: "warning", sheet: label, row: excelRow, message: `${name}: ${subjectName} adds up to ${total}, over ${SUBJECT_MAX}. Check the scores.` });
    }

    const serialText = serialCol >= 0 ? cellText(row[serialCol]) : "";
    const serialNum = Number(serialText);
    students.push({
      row: excelRow,
      serial: Number.isFinite(serialNum) && serialText ? serialNum : null,
      name,
      admissionNo: admissionCol >= 0 ? cellText(row[admissionCol]) || null : null,
      scores: Object.keys(parts).length ? { [subjectName]: parts } : {},
    });
  }

  if (!students.length) return null;
  return { name: className, subjects: [{ name: subjectName, components }], students };
}

/** Class names that differ only by spaces, dashes or dots ("JSS1A", "JSS 1A", "JSS-1A") are one class */
const classMergeKey = (name: string) => name.trim().toLowerCase().replace(/[\s\-_.]+/g, "");

/** Admission numbers compared without spaces, case or the leading zeros Excel drops ("007" = "7") */
const admissionExact = (adm: string | null) => (adm ? adm.trim().toUpperCase().replace(/\s+/g, "") : "");
const admissionKey = (adm: string | null) => admissionExact(adm).replace(/^0+(?=\d)/, "");

/** Common short names teachers type for the same subject */
const SUBJECT_ALIASES: Record<string, string> = {
  maths: "mathematics",
  math: "mathematics",
  "general mathematics": "mathematics",
  "further maths": "further mathematics",
  english: "english language",
  eng: "english language",
  "english lang": "english language",
  agric: "agricultural science",
  "agric science": "agricultural science",
  crs: "christian religious studies",
  "c r s": "christian religious studies",
  crk: "christian religious studies",
  irs: "islamic religious studies",
  "i r s": "islamic religious studies",
  irk: "islamic religious studies",
  phe: "physical and health education",
  "p h e": "physical and health education",
  "basic tech": "basic technology",
  "basic sci": "basic science",
  cca: "cultural and creative arts",
  "c c a": "cultural and creative arts",
};
export const subjectKey = (name: string) => {
  const k = normalizeName(name);
  return SUBJECT_ALIASES[k] || k;
};

/** State shared while merging every sheet of every file: where each score came from, and conflicts */
interface MergeContext {
  issues: SheetIssue[];
  sources: WeakMap<ParsedStudent, Map<string, { value: number; source: string }>>;
  conflicts: Map<string, { cls: ParsedClass; subjectKey: string; first: string; second: string; names: string[] }>;
  /** Teacher subject sheets: which students each returned sheet listed, per class and subject */
  sheetRosters: Map<ParsedClass, Map<string, { source: string; students: Set<ParsedStudent> }>>;
  /** How often each spelling of a class or subject name was used, so the most common one is shown */
  classSpellings: Map<ParsedClass, Map<string, number>>;
  subjectSpellings: Map<ParsedClass, Map<string, Map<string, number>>>;
  /** The first file each spelling came from, to say where a combined spelling was found */
  spellingSource: Map<ParsedClass, Map<string, string>>;
}

const newMergeContext = (issues: SheetIssue[]): MergeContext => ({
  issues,
  sources: new WeakMap(),
  conflicts: new Map(),
  sheetRosters: new Map(),
  classSpellings: new Map(),
  subjectSpellings: new Map(),
  spellingSource: new Map(),
});

const vote = (map: Map<string, number>, spelling: string) => map.set(spelling, (map.get(spelling) || 0) + 1);
/** The most used spelling; on a tie, the full standard name ("English Language" over "English"), then the longer one */
const mostCommon = (map: Map<string, number>, standard?: string) =>
  [...map].sort(
    (a, b) =>
      b[1] - a[1] ||
      Number(standard !== undefined && normalizeName(b[0]) === standard) - Number(standard !== undefined && normalizeName(a[0]) === standard) ||
      b[0].length - a[0].length
  )[0]?.[0];

function voteSpellings(ctx: MergeContext, cls: ParsedClass, className: string, subjects: SubjectColumns[], source: string) {
  const c = ctx.classSpellings.get(cls) || new Map<string, number>();
  vote(c, className);
  ctx.classSpellings.set(cls, c);
  const where = ctx.spellingSource.get(cls) || new Map<string, string>();
  if (!where.has(`class|${className}`)) where.set(`class|${className}`, source);
  for (const sub of subjects) if (!where.has(`subject|${sub.name}`)) where.set(`subject|${sub.name}`, source);
  ctx.spellingSource.set(cls, where);
  const bySubject = ctx.subjectSpellings.get(cls) || new Map<string, Map<string, number>>();
  for (const sub of subjects) {
    const k = subjectKey(sub.name);
    const m = bySubject.get(k) || new Map<string, number>();
    vote(m, sub.name);
    bySubject.set(k, m);
  }
  ctx.subjectSpellings.set(cls, bySubject);
}

function noteSheetRoster(ctx: MergeContext, cls: ParsedClass, subject: string, source: string, student: ParsedStudent) {
  const bySubject = ctx.sheetRosters.get(cls) || new Map();
  const entry = bySubject.get(subject) || { source, students: new Set<ParsedStudent>() };
  entry.students.add(student);
  bySubject.set(subject, entry);
  ctx.sheetRosters.set(cls, bySubject);
}

function recordSources(ctx: MergeContext, student: ParsedStudent, source: string) {
  const map = ctx.sources.get(student) || new Map();
  for (const [subject, parts] of Object.entries(student.scores))
    for (const [comp, value] of Object.entries(parts)) map.set(`${subjectKey(subject)}|${comp}`, { value, source });
  ctx.sources.set(student, map);
}

/**
 * Combines sheets (or files) belonging to the same class into one ParsedClass, as when teachers
 * return one score sheet per subject. Students are matched by admission number when both sides
 * have one, otherwise by name; students who share a name are paired in order, with a warning.
 * A score given differently in two files is reported (the later file's score is used).
 */
function mergeIntoClasses(classes: ParsedClass[], incoming: ParsedClass, ctx: MergeContext, source: string, fromSubjectSheet = false) {
  const existing = classes.find((c) => classMergeKey(c.name) === classMergeKey(incoming.name));
  if (!existing) {
    classes.push(incoming);
    voteSpellings(ctx, incoming, incoming.name, incoming.subjects, source);
    for (const st of incoming.students) {
      recordSources(ctx, st, source);
      if (fromSubjectSheet) for (const sub of incoming.subjects) noteSheetRoster(ctx, incoming, sub.name, source, st);
    }
    return;
  }
  voteSpellings(ctx, existing, incoming.name, incoming.subjects, source);

  const subjectNameFor = new Map<string, string>();
  for (const sub of incoming.subjects) {
    const match = existing.subjects.find((s) => subjectKey(s.name) === subjectKey(sub.name));
    if (!match) {
      existing.subjects.push(sub);
      subjectNameFor.set(sub.name, sub.name);
      continue;
    }
    subjectNameFor.set(sub.name, match.name);
    for (const comp of sub.components) {
      if (!match.components.some((c) => c.key === comp.key)) match.components.push(comp);
    }

  }

  // Admission numbers: exact match first; ignoring leading zeros (Excel drops them) only as a fallback
  const byAdmissionExact = new Map<string, ParsedStudent>();
  const byAdmission = new Map<string, ParsedStudent>();
  const byName = new Map<string, ParsedStudent[]>();
  for (const st of existing.students) {
    const ax = admissionExact(st.admissionNo);
    if (ax && !byAdmissionExact.has(ax)) byAdmissionExact.set(ax, st);
    const ak = admissionKey(st.admissionNo);
    if (ak && !byAdmission.has(ak)) byAdmission.set(ak, st);
    const nk = normalizeName(st.name);
    byName.set(nk, [...(byName.get(nk) || []), st]);
  }
  const used = new Set<ParsedStudent>();
  const pairedByOrder = new Set<string>();
  const added: string[] = [];
  const renamed: string[] = [];

  for (const st of incoming.students) {
    const ak = admissionKey(st.admissionNo);
    const nk = normalizeName(st.name);
    const ax = admissionExact(st.admissionNo);
    let target = (ax && byAdmissionExact.get(ax)) || (ak ? byAdmission.get(ak) : undefined);
    // A pupil this sheet already matched can't be matched twice ("012" and "12" are different pupils)
    if (target && used.has(target)) target = undefined;
    if (target && normalizeName(target.name) !== nk) renamed.push(`${st.name} (as ${target.name})`);
    if (!target) {
      // Same name, and no admission number saying they're different people
      const sameName = byName.get(nk) || [];
      target = sameName.find((c) => !used.has(c) && (!ak || !c.admissionNo || admissionKey(c.admissionNo) === ak));
      if (target && sameName.length > 1 && !ak) pairedByOrder.add(st.name);
    }
    if (!target) {
      // Key their scores by the class's own subject names ("Maths" -> "Mathematics"), like matched pupils
      const rekeyed: ParsedStudent["scores"] = {};
      for (const [subName, parts] of Object.entries(st.scores)) {
        const canonical =
          subjectNameFor.get(subName) || existing.subjects.find((x) => subjectKey(x.name) === subjectKey(subName))?.name || subName;
        rekeyed[canonical] = { ...(rekeyed[canonical] || {}), ...parts };
      }
      st.scores = rekeyed;
      existing.students.push(st);
      recordSources(ctx, st, source);
      if (ax && !byAdmissionExact.has(ax)) byAdmissionExact.set(ax, st);
      if (ak && !byAdmission.has(ak)) byAdmission.set(ak, st);
      byName.set(nk, [...(byName.get(nk) || []), st]);
      used.add(st);
      if (fromSubjectSheet) {
        added.push(st.name);
        for (const sub of incoming.subjects) noteSheetRoster(ctx, existing, subjectNameFor.get(sub.name) || sub.name, source, st);
      }
      continue;
    }
    used.add(target);
    if (fromSubjectSheet) for (const sub of incoming.subjects) noteSheetRoster(ctx, existing, subjectNameFor.get(sub.name) || sub.name, source, target);
    if (!target.admissionNo && st.admissionNo) target.admissionNo = st.admissionNo;
    const known = ctx.sources.get(target) || new Map<string, { value: number; source: string }>();
    for (const [subName, parts] of Object.entries(st.scores)) {
      const canonical =
        subjectNameFor.get(subName) || existing.subjects.find((s) => subjectKey(s.name) === subjectKey(subName))?.name || subName;
      const merged = { ...(target.scores[canonical] || {}) };
      for (const [comp, value] of Object.entries(parts)) {
        const sk = `${subjectKey(canonical)}|${comp}`;
        const prev = known.get(sk);
        if (prev && prev.value !== value) {
          const key = `${existing.name}|${canonical}|${prev.source}|${source}`;
          const entry = ctx.conflicts.get(key) || { cls: existing, subjectKey: subjectKey(canonical), first: prev.source, second: source, names: [] };
          if (!entry.names.includes(target.name)) entry.names.push(target.name);
          ctx.conflicts.set(key, entry);
        }
        merged[comp] = value;
        known.set(sk, { value, source });
      }
      target.scores[canonical] = merged;
    }
    ctx.sources.set(target, known);
  }

  if (added.length) {
    ctx.issues.push({
      level: "warning",
      sheet: source,
      message: `${added.slice(0, 4).join(", ")}${added.length > 4 ? ` and ${added.length - 4} more` : ""} ${added.length === 1 ? "isn't" : "aren't"} on the other ${existing.name} sheets, so ${added.length === 1 ? "was" : "were"} added as new. If it's a spelling difference, correct the name (or add the admission number) and open the sheets again.`,
    });
  }
  if (renamed.length) {
    ctx.issues.push({
      level: "warning",
      sheet: source,
      message: `Matched by admission number although the name is spelt differently: ${renamed.slice(0, 4).join(", ")}${renamed.length > 4 ? ` and ${renamed.length - 4} more` : ""}.`,
    });
  }
  if (pairedByOrder.size) {
    const names = [...pairedByOrder];
    ctx.issues.push({
      level: "warning",
      sheet: source,
      message: `${existing.name} has more than one student called ${names.join(", ")}. Their scores were matched in the order they appear; add admission numbers to the sheets to be sure.`,
    });
  }
}

/** A class's level, for comparing arms: "JSS 1A" -> "jss 1", "SS 2 Science" -> "ss 2" */
const levelKey = (name: string) => {
  // Only arms that differ by a final letter ("JSS 1A", "JSS 1 B") are compared: streams such as
  // "SS 2 Science" and "SS 2 Arts" take different subjects on purpose
  const m = /^(.*?\d+)\s*[a-z]$/.exec(name.trim().toLowerCase().replace(/\s+/g, " "));
  return m ? m[1].trim() : "";
};

/** After every file is merged: students missing from a returned sheet, and subjects missing for a class */
function reportGaps(ctx: MergeContext, classes: ParsedClass[]) {
  if (!ctx.sheetRosters.size) return; // only teacher subject sheets are checked; class sheets list everyone already
  for (const [cls, bySubject] of ctx.sheetRosters) {
    for (const [subject, { source, students }] of bySubject) {
      // A returned sheet whose tab has names but no scores: that subject hasn't been filled in yet
      if (!cls.students.some((st) => Object.keys(st.scores[subject] || {}).length)) {
        ctx.issues.push({
          level: "warning",
          sheet: source,
          message: `${cls.name} ${subject}: no scores yet. Its cards will print without ${subject} until a filled ${subject} sheet is added.`,
        });
        continue;
      }
      const missing = cls.students.filter((st) => !students.has(st)).map((st) => st.name);
      if (!missing.length) continue;
      ctx.issues.push({
        level: "warning",
        sheet: source,
        message: `${cls.name} ${subject}: ${missing.slice(0, 4).join(", ")}${missing.length > 4 ? ` and ${missing.length - 4} more` : ""} ${
          missing.length === 1 ? "isn't" : "aren't"
        } on this sheet, so ${missing.length === 1 ? "has" : "have"} no ${subject} score.`,
      });
    }
  }
  // A subject other arms of the same level returned, but this class didn't (a sheet not sent yet)
  const byLevel = new Map<string, ParsedClass[]>();
  for (const cls of classes) {
    const lk = levelKey(cls.name);
    if (lk) byLevel.set(lk, [...(byLevel.get(lk) || []), cls]);
  }
  for (const group of byLevel.values()) {
    if (group.length < 2) continue;
    // Only subjects with at least one score count: a blank tab means the sheet hasn't come back
    const scored = (cls: ParsedClass) =>
      cls.subjects.filter((sub) => cls.students.some((st) => Object.keys(st.scores[sub.name] || {}).length));
    const all = new Map<string, string>();
    for (const cls of group) for (const sub of scored(cls)) if (!all.has(subjectKey(sub.name))) all.set(subjectKey(sub.name), sub.name);
    for (const cls of group) {
      const have = new Set(scored(cls).map((sub) => subjectKey(sub.name)));
      const lacking = [...all].filter(([k]) => !have.has(k)).map(([, name]) => name);
      if (!lacking.length) continue;
      ctx.issues.push({
        level: "warning",
        sheet: cls.name,
        message: `${cls.name} has no ${lacking.join(", ")} scores, which other classes at its level have. Its cards will print without ${
          lacking.length === 1 ? "it" : "them"
        } until that sheet is added.`,
      });
    }
  }
}

/**
 * Gives each combined class and subject its most common spelling ("JSS 1A" over a stray "JSS1A",
 * "Mathematics" over "Maths"), then says which spellings were combined, in their final words.
 */
function settleNames(ctx: MergeContext) {
  for (const [cls, spellings] of ctx.classSpellings) {
    const best = mostCommon(spellings);
    if (best) cls.name = best;
  }
  for (const [cls, bySubject] of ctx.subjectSpellings) {
    for (const [key, spellings] of bySubject) {
      const best = mostCommon(spellings, key);
      const sub = cls.subjects.find((x) => subjectKey(x.name) === key);
      if (!best || !sub) continue;
      // Every spelling of this subject in a student's scores ends up under the final name
      for (const st of cls.students) {
        for (const k of Object.keys(st.scores)) {
          if (k === best || subjectKey(k) !== key) continue;
          st.scores[best] = { ...(st.scores[best] || {}), ...st.scores[k] };
          delete st.scores[k];
        }
      }
      if (sub.name === best) continue;
      const roster = ctx.sheetRosters.get(cls);
      if (roster?.has(sub.name)) {
        roster.set(best, roster.get(sub.name)!);
        roster.delete(sub.name);
      }
      sub.name = best;
    }
  }
  // Every spelling that lost the vote, said once, with the file it came from
  for (const [cls, spellings] of ctx.classSpellings) {
    for (const spelling of spellings.keys()) {
      if (spelling === cls.name) continue;
      ctx.issues.push({
        level: "warning",
        sheet: ctx.spellingSource.get(cls)?.get(`class|${spelling}`) || cls.name,
        message: `"${spelling}" was taken as ${cls.name}, the same class.`,
      });
    }
  }
  for (const [cls, bySubject] of ctx.subjectSpellings) {
    for (const [key, spellings] of bySubject) {
      const final = cls.subjects.find((x) => subjectKey(x.name) === key)?.name;
      for (const spelling of spellings.keys()) {
        if (!final || spelling === final) continue;
        ctx.issues.push({
          level: "warning",
          sheet: ctx.spellingSource.get(cls)?.get(`subject|${spelling}`) || cls.name,
          message: `"${spelling}" in ${cls.name} was taken as ${final}, the same subject.`,
        });
      }
    }
  }
}

/** One warning per class, subject and pair of files whose scores disagree */
function reportConflicts(ctx: MergeContext) {
  for (const c of ctx.conflicts.values()) {
    const sample = c.names.slice(0, 3).join(", ") + (c.names.length > 3 ? ` and ${c.names.length - 3} more` : "");
    // Names as they read after the spelling vote
    const subject = c.cls.subjects.find((x) => subjectKey(x.name) === c.subjectKey)?.name || c.subjectKey;
    ctx.issues.push({
      level: "warning",
      sheet: c.second,
      message: `${c.cls.name} ${subject}: ${c.names.length === 1 ? "a score differs" : `${c.names.length} students' scores differ`} between ${c.first} and ${c.second} (${sample}). The scores from ${c.second} were used. If that's wrong, open the sheets again without the outdated file.`,
    });
  }
}

export function parseWorkbookRows(sheets: SheetRows[]): ParsedWorkbook {
  const issues: SheetIssue[] = [];
  const classes: ParsedClass[] = [];
  let teacherRecords: TeacherRecord[] = [];
  const ctx = newMergeContext(issues);
  // With several files open, every problem names its file, so the admin knows whose sheet to fix
  const manyFiles = new Set(sheets.map((sh) => sh.fileName).filter(Boolean)).size > 1;

  for (const sheet of sheets) {
    const before = issues.length;
    processSheet(sheet);
    if (manyFiles && sheet.fileName) {
      for (const issue of issues.slice(before)) {
        if (!issue.sheet.includes(sheet.fileName)) issue.sheet = `${sheet.fileName} · ${issue.sheet}`;
      }
    }
  }

  function processSheet(sheet: SheetRows) {
    if (TEACHER_SHEET.test(sheet.name.trim())) {
      teacherRecords = teacherRecords.concat(parseTeacherSheet(sheet, issues));
      return;
    }
    if (!sheet.rows.some((r) => (r || []).some((c) => !isBlank(c)))) return; // empty tab
    // Where a score came from, for messages: the file (and tab, when the file has several)
    const source = sheet.fileName && sheet.fileName !== sheet.name ? `${sheet.fileName} (${sheet.name})` : sheet.fileName || sheet.name;
    // Teacher subject score sheet (Row 1: Class | <Class> | Subject | <Subject>)
    const subjectSheet = parseSubjectSheet(sheet, issues);
    if (subjectSheet) {
      mergeIntoClasses(classes, subjectSheet, ctx, source, true);
      return;
    }
    // The CSV template (one table, Class column) becomes one class sheet per class
    const flat = expandFlatSheet(sheet);
    if (flat) {
      issues.push(...flat.issues);
      teacherRecords = teacherRecords.concat(flat.teacherRecords);
      for (const classSheet of flat.sheets) {
        const parsed = parseClassSheet(classSheet, issues);
        if (parsed) mergeIntoClasses(classes, parsed, ctx, source);
      }
      return;
    }
    const parsed = parseClassSheet(sheet, issues);
    if (parsed) mergeIntoClasses(classes, parsed, ctx, source);
  }

  settleNames(ctx);
  reportConflicts(ctx);
  reportGaps(ctx, classes);
  if (!classes.length && !issues.some((i) => i.level === "error")) {
    issues.push({ level: "error", sheet: "Workbook", message: "No class tabs with students were found in this file." });
  }
  return { classes, teacherRecords, issues };
}
