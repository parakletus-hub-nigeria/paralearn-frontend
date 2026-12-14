/**
 * A school's report card design, as configuration rather than code. Most Nigerian report cards
 * share one skeleton (header, student details, subject table, trait tables, key, remarks, stamp),
 * so a design only describes what goes in each part. One renderer (pdf/designedCardPdf.ts) draws
 * every design, offline in the browser and, later, on the server.
 *
 * Designs belong to a school and are assigned to classes by name (`levels`). The server keeps the
 * version number: a changed design gets the next version, and each card records the version it
 * was made with, so last term's cards reprint the same.
 */

import { GRADE_BANDS, type GradeBand } from "./grading";

/** Facts that can appear in the student details block */
export type DetailField =
  | "name"
  | "admissionNo"
  | "sex"
  | "className"
  | "session"
  | "term"
  | "onRoll"
  | "nextTermBegins"
  | "average"
  | "position"
  | "totalScore"
  | "grade"
  | "attendance";

export const DETAIL_FIELDS: Array<{ field: DetailField; label: string }> = [
  { field: "name", label: "Name" },
  { field: "admissionNo", label: "Admission No" },
  { field: "sex", label: "Sex" },
  { field: "className", label: "Class" },
  { field: "session", label: "Session" },
  { field: "term", label: "Term" },
  { field: "onRoll", label: "No on roll" },
  { field: "nextTermBegins", label: "Next term begins" },
  { field: "average", label: "Average" },
  { field: "position", label: "Position in class" },
  { field: "totalScore", label: "Total score" },
  { field: "grade", label: "Overall grade" },
  { field: "attendance", label: "Attendance" },
];

/** Columns of the subject table after the subject name */
export type ColumnKind =
  | "scores" // one column per score in the sheet (Test 1, Test 2, Exam …), labelled by `scoreLabels`
  | "total"
  | "grade"
  | "remark"
  | "classAverage"
  | "position"
  | "highest"
  | "lowest"
  | "signature";

export const COLUMN_KINDS: Array<{ kind: ColumnKind; label: string }> = [
  { kind: "scores", label: "Scores (one column each)" },
  { kind: "total", label: "Total" },
  { kind: "grade", label: "Grade" },
  { kind: "remark", label: "Remark" },
  { kind: "classAverage", label: "Subject average" },
  { kind: "position", label: "Subject position" },
  { kind: "highest", label: "Highest in class" },
  { kind: "lowest", label: "Lowest in class" },
  { kind: "signature", label: "Teacher's signature" },
];

export interface DesignColumn {
  kind: ColumnKind;
  /** Heading, e.g. "Total" */
  label: string;
  /** Second heading line, e.g. "100 Marks" */
  sub?: string;
}

/** Heading for each score column, in sheet order: the first score gets the first label */
export interface ScoreLabel {
  label: string;
  sub?: string;
}

export interface TraitSection {
  title: string;
  traits: string[];
}

export interface CardDesign {
  id: string;
  name: string;
  /** Set by the server; 0 means not saved yet */
  version: number;
  updatedAt?: string;
  /**
   * Classes this design is for, matched on the class name ignoring case and spaces.
   * "*" matches anything: "GRADE *" covers GRADE 1 to GRADE 5, "JSS*" covers JSS 1A.
   */
  levels: string[];
  header: {
    /** Lines under the school name and address, e.g. "CONTINUOUS ASSESSMENT REPORT BOOK/DOSSIER" */
    lines: string[];
    /** Boxed title, e.g. "FOR PRIMARY SCHOOLS" */
    banner: string;
  };
  details: Array<{ field: DetailField; label: string }>;
  table: {
    subjectLabel: string;
    numbered: boolean;
    scoreLabels: ScoreLabel[];
    columns: DesignColumn[];
  };
  traits: {
    /** Below the subject table, or in a column beside it */
    placement: "below" | "side";
    /** Rating columns, best first, e.g. [4, 3, 2, 1]. Ratings above the top are counted as the top */
    scale: number[];
    sections: TraitSection[];
    keyTitle: string;
    key: string[];
  };
  remarks: {
    teacherLabel: string;
    headLabel: string;
    /** Print the automatic comment when the sheet has none; otherwise leave a line to write on */
    autoTeacher: boolean;
    autoHead: boolean;
  };
  footer: {
    stampLabel: string;
    dateLabel: string;
  };
  /** The school's grade bands for these classes; empty means the default bands */
  grading: GradeBand[];
}

// ── Starter designs ───────────────────────────────────────────────────────────

const RATING_KEY_4 = [
  "4. Maintains an excellent degree of observable traits",
  "3. Maintains a high level of observable traits",
  "2. Acceptable level of observable traits",
  "1. Shows minimal regard for observable traits",
];

const PSYCHOMOTOR = [
  "Legibility",
  "Dexterity",
  "Handling of tools",
  "Accuracy",
  "Sport & Games",
  "Physical Activity",
  "Musical Skills",
  "Drawing/Painting",
];

/**
 * Diocesan Educational Centre, primary: Test 1 (20), Test 2 (30), Exam (50); 15 affective and
 * 8 psychomotor traits below the table; Head Teacher's remarks.
 */
export const DIOCESAN_PRIMARY: CardDesign = {
  id: "primary",
  name: "Primary",
  version: 0,
  levels: ["TRANSITION", "NURSERY*", "KG*", "GRADE*", "PRIMARY*", "BASIC*"],
  header: { lines: ["CONTINUOUS ASSESSMENT REPORT BOOK/DOSSIER"], banner: "FOR PRIMARY SCHOOLS" },
  details: [
    { field: "name", label: "Name" },
    { field: "sex", label: "Sex" },
    { field: "className", label: "Class" },
    { field: "session", label: "Year" },
    { field: "onRoll", label: "No on roll" },
    { field: "nextTermBegins", label: "Next term begins" },
    { field: "average", label: "Average" },
    { field: "position", label: "Position in class" },
  ],
  table: {
    subjectLabel: "Subjects",
    numbered: true,
    scoreLabels: [
      { label: "Test 1", sub: "20 Marks" },
      { label: "Test 2", sub: "30 Marks" },
      { label: "Exam", sub: "50 Marks" },
    ],
    columns: [
      { kind: "scores", label: "" },
      { kind: "total", label: "Total", sub: "100 Marks" },
      { kind: "grade", label: "Grade" },
      { kind: "signature", label: "Teacher's", sub: "Signature" },
    ],
  },
  traits: {
    placement: "below",
    scale: [4, 3, 2, 1],
    sections: [
      {
        title: "Part B: Affective traits",
        traits: [
          "Punctuality",
          "Perseverance",
          "Responsibility",
          "Diligence",
          "Self Control",
          "Neatness",
          "Honesty",
          "Reliability",
          "Attendance",
          "Initiative",
          "Organization Ability",
          "Attentiveness",
          "Co-Operativeness",
          "Curiosity",
          "Creativity",
        ],
      },
      { title: "Part C: Psychomotor traits", traits: PSYCHOMOTOR },
    ],
    keyTitle: "Key to ratings",
    key: RATING_KEY_4,
  },
  remarks: { teacherLabel: "Form Teacher's remarks", headLabel: "Head Teacher's remarks", autoTeacher: false, autoHead: true },
  footer: { stampLabel: "School stamp", dateLabel: "Date" },
  grading: [
    { grade: "A", min: 80, remark: "Excellent" },
    { grade: "B", min: 70, remark: "Very Good" },
    { grade: "C", min: 50, remark: "Good" },
    { grade: "D", min: 45, remark: "Fair" },
    { grade: "E", min: 40, remark: "Pass" },
    { grade: "F", min: 0, remark: "Fail" },
  ],
};

/**
 * Diocesan Educational Centre, secondary: CA 1 (20%), CA 2 (20%), Exam (60%), Total, subject
 * average and position; 14 affective traits beside the table, psychomotor below; Principal's remark.
 */
export const DIOCESAN_SECONDARY: CardDesign = {
  id: "secondary",
  name: "Secondary",
  version: 0,
  levels: ["JSS*", "JS*", "SSS*", "SS*"],
  header: { lines: ["CONTINUOUS ASSESSMENT REPORT BOOK/DOSSIER"], banner: "FOR SECONDARY SCHOOL" },
  details: DIOCESAN_PRIMARY.details,
  table: {
    subjectLabel: "Part A: Cognitive",
    numbered: false,
    scoreLabels: [
      { label: "CA 1", sub: "20%" },
      { label: "CA 2", sub: "20%" },
      { label: "Exam", sub: "60%" },
    ],
    columns: [
      { kind: "scores", label: "" },
      { kind: "total", label: "Total", sub: "100%" },
      { kind: "classAverage", label: "Subject", sub: "average" },
      { kind: "position", label: "Subject", sub: "position" },
      { kind: "grade", label: "Grade" },
    ],
  },
  traits: {
    placement: "side",
    scale: [4, 3, 2, 1],
    sections: [
      {
        title: "Part B: Affective traits",
        traits: [
          "Punctuality",
          "Attendance at Class",
          "Reliability",
          "Neatness",
          "Politeness",
          "Handling of tools",
          "Relationship with Staff",
          "Honesty",
          "Relationship with other Students",
          "Self Control",
          "Co-Operation",
          "Sense of Responsibility",
          "Attentiveness",
          "Organizational Ability",
          "Perseverance",
        ],
      },
      { title: "Part C: Psychomotor", traits: PSYCHOMOTOR },
    ],
    keyTitle: "Key to ratings",
    key: RATING_KEY_4,
  },
  remarks: { teacherLabel: "Form Teacher's remark", headLabel: "Principal's remark", autoTeacher: false, autoHead: true },
  footer: { stampLabel: "Principal's stamp", dateLabel: "Date" },
  grading: [
    { grade: "A", min: 80, remark: "Excellent" },
    { grade: "B", min: 60, remark: "Very Good" },
    { grade: "C", min: 50, remark: "Good" },
    { grade: "D", min: 45, remark: "Fair" },
    { grade: "E", min: 40, remark: "Pass" },
    { grade: "F", min: 0, remark: "Fail" },
  ],
};

/** A plain starting point for any school: three scores, total, grade, remark, the usual traits */
export const CLASSIC: CardDesign = {
  id: "classic",
  name: "Classic",
  version: 0,
  levels: [],
  header: { lines: [], banner: "STUDENT REPORT CARD" },
  details: [
    { field: "name", label: "Name" },
    { field: "admissionNo", label: "Admission No" },
    { field: "className", label: "Class" },
    { field: "session", label: "Session" },
    { field: "term", label: "Term" },
    { field: "onRoll", label: "No on roll" },
    { field: "average", label: "Average" },
    { field: "position", label: "Position" },
    { field: "attendance", label: "Attendance" },
    { field: "nextTermBegins", label: "Next term begins" },
  ],
  table: {
    subjectLabel: "Subjects",
    numbered: true,
    scoreLabels: [],
    columns: [
      { kind: "scores", label: "" },
      { kind: "total", label: "Total" },
      { kind: "grade", label: "Grade" },
      { kind: "position", label: "Position" },
      { kind: "remark", label: "Remark" },
    ],
  },
  traits: {
    placement: "below",
    scale: [5, 4, 3, 2, 1],
    sections: [
      { title: "Affective traits", traits: ["Punctuality", "Neatness", "Politeness", "Honesty", "Self Control", "Relationship with others"] },
      { title: "Psychomotor skills", traits: ["Handwriting", "Sports & Games", "Drawing & Painting", "Musical Skills"] },
    ],
    keyTitle: "Key to ratings",
    key: ["5. Excellent", "4. Very good", "3. Good", "2. Fair", "1. Poor"],
  },
  remarks: { teacherLabel: "Class teacher's comment", headLabel: "Principal's comment", autoTeacher: true, autoHead: true },
  footer: { stampLabel: "School stamp", dateLabel: "Date" },
  grading: [],
};

export const STARTER_DESIGNS: CardDesign[] = [DIOCESAN_PRIMARY, DIOCESAN_SECONDARY, CLASSIC];

// ── Matching classes ──────────────────────────────────────────────────────────

const squash = (s: string) => s.toUpperCase().replace(/\s+/g, "");

/** Whether a class name matches one level pattern ("GRADE *" matches "Grade 4", "JSS*" matches "JSS 1A") */
export function levelMatches(pattern: string, className: string): boolean {
  const p = squash(pattern);
  if (!p) return false;
  const re = new RegExp(`^${p.split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);
  return re.test(squash(className));
}

/**
 * The design for a class: the first design with a matching level. An exact name beats a
 * wildcard, so "SSS 3" can have its own design next to "SSS*". Null means the ParaLearn card.
 */
export function designForClass(designs: CardDesign[], className: string): CardDesign | null {
  let best: { design: CardDesign; score: number } | null = null;
  for (const design of designs) {
    for (const level of design.levels) {
      if (!levelMatches(level, className)) continue;
      // More fixed characters means a more specific pattern
      const score = squash(level).replace(/\*/g, "").length + (level.includes("*") ? 0 : 1000);
      if (!best || score > best.score) best = { design, score };
    }
  }
  return best?.design ?? null;
}

/** The grade bands a design uses */
export function designBands(design: CardDesign | null): GradeBand[] {
  return design?.grading?.length ? design.grading : GRADE_BANDS;
}

export function gradeIn(bands: GradeBand[], score: number): GradeBand {
  const s = Math.round(score * 100) / 100;
  const sorted = [...bands].sort((a, b) => b.min - a.min);
  return sorted.find((b) => s >= b.min) || sorted[sorted.length - 1];
}

// ── Reading designs from storage or the server ────────────────────────────────

const str = (v: unknown, max: number, fallback = ""): string => (typeof v === "string" ? v.slice(0, max) : fallback);
const strList = (v: unknown, maxItems: number, maxLen: number): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, maxItems).map((x) => x.slice(0, maxLen)) : [];
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

const FIELD_SET = new Set<string>(DETAIL_FIELDS.map((d) => d.field));
const KIND_SET = new Set<string>(COLUMN_KINDS.map((c) => c.kind));

/**
 * A design from untrusted JSON (the server, an old copy in this browser), with every part
 * present and of the right type. Returns null when it has no id.
 */
export function readDesign(raw: unknown): CardDesign | null {
  const d = obj(raw);
  const id = str(d.id, 64).replace(/[^A-Za-z0-9_-]/g, "");
  if (!id) return null;
  const header = obj(d.header);
  const table = obj(d.table);
  const traits = obj(d.traits);
  const remarks = obj(d.remarks);
  const footer = obj(d.footer);
  const details = (Array.isArray(d.details) ? d.details : [])
    .map(obj)
    .filter((x) => FIELD_SET.has(String(x.field)))
    .map((x) => ({ field: x.field as DetailField, label: str(x.label, 60) }))
    .slice(0, 20);
  const columns = (Array.isArray(table.columns) ? table.columns : [])
    .map(obj)
    .filter((x) => KIND_SET.has(String(x.kind)))
    .map((x) => ({ kind: x.kind as ColumnKind, label: str(x.label, 40), sub: str(x.sub, 40) || undefined }))
    .slice(0, 12);
  const scale = (Array.isArray(traits.scale) ? traits.scale : [])
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 10)
    .slice(0, 6);
  const grading = (Array.isArray(d.grading) ? d.grading : [])
    .map(obj)
    .map((b) => ({ grade: str(b.grade, 4), min: Number(b.min), remark: str(b.remark, 30) }))
    .filter((b) => b.grade && Number.isFinite(b.min) && b.min >= 0 && b.min <= 100)
    .slice(0, 12);
  return {
    id,
    name: str(d.name, 100) || id,
    version: Number.isInteger(d.version) && (d.version as number) > 0 ? (d.version as number) : 0,
    updatedAt: str(d.updatedAt, 40) || undefined,
    levels: strList(d.levels, 50, 60).map((l) => l.trim()).filter(Boolean),
    header: { lines: strList(header.lines, 4, 120), banner: str(header.banner, 80) },
    details,
    table: {
      subjectLabel: str(table.subjectLabel, 40) || "Subjects",
      numbered: table.numbered !== false,
      scoreLabels: (Array.isArray(table.scoreLabels) ? table.scoreLabels : [])
        .map(obj)
        .map((x) => ({ label: str(x.label, 30), sub: str(x.sub, 30) || undefined }))
        .slice(0, 8),
      columns: columns.length ? columns : CLASSIC.table.columns,
    },
    traits: {
      placement: traits.placement === "side" ? "side" : "below",
      scale: scale.length ? scale : [5, 4, 3, 2, 1],
      sections: (Array.isArray(traits.sections) ? traits.sections : [])
        .map(obj)
        .map((s) => ({ title: str(s.title, 60), traits: strList(s.traits, 30, 60).filter((t) => t.trim()) }))
        .filter((s) => s.title || s.traits.length)
        .slice(0, 4),
      keyTitle: str(traits.keyTitle, 40),
      key: strList(traits.key, 8, 120),
    },
    remarks: {
      teacherLabel: str(remarks.teacherLabel, 60) || "Class teacher's comment",
      headLabel: str(remarks.headLabel, 60) || "Principal's comment",
      autoTeacher: remarks.autoTeacher !== false,
      autoHead: remarks.autoHead !== false,
    },
    footer: { stampLabel: str(footer.stampLabel, 40), dateLabel: str(footer.dateLabel, 40) },
    grading,
  };
}

/** A copy of a starter (or any design) under a new id */
export function copyDesign(design: CardDesign, id: string, name?: string): CardDesign {
  return { ...(JSON.parse(JSON.stringify(design)) as CardDesign), id, name: name ?? design.name, version: 0, updatedAt: undefined };
}

/** Short id for a new design */
export function newDesignId(existing: CardDesign[], base: string): string {
  const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "design";
  const taken = new Set(existing.map((d) => d.id));
  if (!taken.has(slug)) return slug;
  for (let n = 2; ; n++) if (!taken.has(`${slug}-${n}`)) return `${slug}-${n}`;
}

/** The rating to tick for a trait, matched on the name ignoring case, spaces and punctuation */
export function ratingFor(traits: Record<string, number>, trait: string, scale: number[]): number | null {
  const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const want = key(trait);
  const hit = Object.entries(traits).find(([name]) => key(name) === want);
  if (!hit || !Number.isFinite(hit[1])) return null;
  const top = Math.max(...scale);
  const bottom = Math.min(...scale);
  return Math.max(bottom, Math.min(top, Math.round(hit[1])));
}
