/**
 * The sample class behind the homepage story: 45 students, 12 subjects, three
 * scores each. Generated from a fixed seed so the server, the canvas and the
 * "try it" demo all agree, and every figure the copy quotes (Amina's position,
 * where one copying slip would put them) is computed here, never typed in.
 */

export const SUBJECTS: ReadonlyArray<readonly [name: string, short: string]> = [
  ["Mathematics", "MTH"],
  ["English Language", "ENG"],
  ["Basic Science", "BSC"],
  ["Basic Technology", "BTE"],
  ["Social Studies", "SOS"],
  ["Civic Education", "CVE"],
  ["Agricultural Science", "AGR"],
  ["Home Economics", "HEC"],
  ["Computer Studies", "CMP"],
  ["Business Studies", "BUS"],
  ["French", "FRE"],
  ["Religious Studies", "RLS"],
];

/** Class-list order: by surname, the way a register is kept. */
const NAMES = [
  "Zainab Abubakar", "Tunde Adebayo", "Kemi Adeyemi", "Daniel Akpan", "Ngozi Anyanwu",
  "Musa Balarabe", "Ibrahim Bello", "Tamuno Briggs", "Halima Danjuma", "Blessing Edet",
  "Osaze Ehigie", "Chidi Eze", "Yetunde Fashola", "Boma George", "Fatima Hassan",
  "Uche Ibe", "Nkem Igwe", "Efe Imoh", "Sadiq Jibril", "Precious John",
  "Umar Kabir", "Bisi Lawal", "Hauwa Mohammed", "Ifeanyi Nnaji", "Amaka Nwosu",
  "Kelechi Obi", "Segun Ogunleye", "Ada Okafor", "Emeka Okoro", "Grace Okon",
  "Tega Omojuwa", "Funke Oni", "Victor Osagie", "Chioma Owoh", "Peter Pepple",
  "Aisha Sani", "Dayo Shittu", "Ruth Tamuno", "Gideon Udo", "Esther Ugwu",
  "Bala Usman", "Joy Wilcox", "Samuel Williams", "Femi Yakubu", "Amina Yusuf",
];

export const STUDENTS = NAMES.length;
export const PARTS = 3;
export const MARKS = STUDENTS * SUBJECTS.length * PARTS;
export const TOTALS = STUDENTS * SUBJECTS.length;
export const AMINA = STUDENTS - 1;
/** What a tired hand writes when it copies 83. */
export const SLIP = 38;

export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Scores = [ca1: number, ca2: number, exam: number];

export interface Student {
  name: string;
  scores: Scores[];
  totals: number[];
  sum: number;
  /** 0-based row once the class is ranked */
  rank: number;
}

const add = (s: Scores) => s[0] + s[1] + s[2];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function buildClass(): Student[] {
  const rand = seeded(2026);
  const bell = () => rand() + rand() + rand() + rand() - 2;

  const students: Student[] = NAMES.map((name) => {
    const ability = 61 + bell() * 4;
    const scores = SUBJECTS.map((): Scores => {
      const level = clamp(ability + bell() * 12, 24, 96) / 100;
      return [
        clamp(Math.round(20 * level + bell() * 2.4), 3, 20),
        clamp(Math.round(20 * level + bell() * 2.4), 3, 20),
        clamp(Math.round(60 * level + bell() * 4), 8, 60),
      ];
    });
    return { name, scores, totals: [], sum: 0, rank: 0 };
  });

  // Amina's maths is fixed (14 + 17 + 52 = 83). Nudge the other exams until
  // the class puts them exactly third.
  const amina = students[AMINA];
  amina.scores[0] = [14, 17, 52];
  const sumOf = (s: Student) => s.scores.reduce((n, x) => n + add(x), 0);
  const others = students.filter((s) => s !== amina).map(sumOf).sort((a, b) => b - a);
  const target = Math.floor((others[1] + others[2]) / 2);
  for (let i = 0, guard = 0; sumOf(amina) !== target && guard < 2000; i++, guard++) {
    const exam = amina.scores[1 + (i % (SUBJECTS.length - 1))];
    exam[2] = clamp(exam[2] + Math.sign(target - sumOf(amina)), 20, 57);
  }

  for (const s of students) {
    s.totals = s.scores.map(add);
    s.sum = sumOf(s);
  }
  [...students].sort((a, b) => b.sum - a.sum).forEach((s, i) => (s.rank = i));
  return students;
}

export const CLASS: Student[] = buildClass();

/** Amina's position (1-based) if the maths total were `maths`. */
export function aminaPosition(maths: number): number {
  const amina = CLASS[AMINA];
  const sum = amina.sum - amina.totals[0] + maths;
  return 1 + CLASS.filter((s, i) => i !== AMINA && s.sum > sum).length;
}

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

export function gradeOf(total: number): string {
  if (total >= 70) return "A";
  if (total >= 60) return "B";
  if (total >= 50) return "C";
  if (total >= 45) return "D";
  if (total >= 40) return "E";
  return "F";
}

export const averageOf = (sum: number) => (sum / SUBJECTS.length).toFixed(1);
