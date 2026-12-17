import type { PDFImage, PDFPage } from "pdf-lib";
import type { ClassResult, StudentResult, SubjectResult } from "../engine/types";
import { designBands, headingMax, gradeIn, ratingFor, type CardDesign, type DesignColumn, type DetailField, type LabelledField } from "../engine/cardDesign";
import { SUBJECT_MAX, principalCommentFor, teacherCommentFor } from "../engine/grading";
import type { GradeBand } from "../engine/grading";
import { cardColours } from "./schoolColour";
import {
  A4,
  FAIL,
  INK,
  LINE,
  MUTED,
  box,
  fit,
  fitSize,
  hexToRgb,
  needsUnicodeFont,
  ordinal,
  text,
  wrap,
  type CardContext,
  type Fonts,
} from "./reportCardPdf";

/**
 * Draws one A4 report card from a school's design (engine/cardDesign.ts). The layout follows the
 * skeleton most Nigerian cards share, in print-friendly black on white with the school colour
 * only on the name and table headings:
 *
 *   header (logo, school, address, lines, banner) · student details · "<TERM> REPORT (<CLASS>)"
 *   subject table [traits beside it, when placed at the side] · trait tables and key · remarks
 *   stamp and date
 *
 * Anything the sheet doesn't give (sex, a trait rating, the form teacher's remark) is left as a
 * blank line or box to fill in by hand, since these cards are printed.
 */

const PAD = 28; // page margin; a little tighter than the ParaLearn card, as these cards are denser

const two = (n: number) => n.toFixed(2);
const isFail = (bands: GradeBand[], score: number) => gradeIn(bands, score).min === Math.min(...bands.map((b) => b.min));
const nameKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const whole = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Every piece of fixed text on the design, to decide whether Noto Sans is needed */
export function designNeedsUnicode(design: CardDesign): boolean {
  return [
    ...design.header.lines,
    design.header.banner,
    ...design.details.map((d) => d.label),
    design.table.subjectLabel,
    ...design.table.scoreLabels.flatMap((l) => [l.label, l.sub]),
    ...design.table.columns.flatMap((c) => [c.label, c.sub]),
    ...design.traits.sections.flatMap((s) => [s.title, ...s.traits]),
    design.traits.keyTitle,
    ...design.traits.key,
    design.remarks.teacherLabel,
    design.remarks.headLabel,
    design.footer.stampLabel,
    design.footer.dateLabel,
    ...(design.footer.signatures ?? []),
    design.attendance?.title,
    ...(design.attendance?.items ?? []).map((i) => i.label),
    design.summary?.title,
    ...(design.summary?.items ?? []).map((i) => i.label),
  ].some((t) => needsUnicodeFont(t));
}

interface Col {
  w: number;
  head: string;
  sub?: string;
  align: "left" | "center";
  value: (s: SubjectResult, i: number) => { text: string; fail?: boolean };
}

function detailValue(field: DetailField, s: StudentResult, ctx: CardContext, bands: GradeBand[]): string {
  switch (field) {
    case "name":
      return s.name;
    case "admissionNo":
      return s.admissionNo || "";
    case "sex":
      return s.sex || "";
    case "age":
      return s.age || "";
    case "date":
      return ctx.approval?.approvedOn || "";
    case "className":
      return s.className;
    case "session":
      return ctx.session;
    case "term":
      return ctx.term;
    case "onRoll":
      return String(s.classSize);
    case "nextTermBegins":
      return ctx.branding.nextTermBegins || "";
    case "average":
      return s.subjects.length ? two(s.average) : "";
    case "position":
      return s.subjects.length ? ordinal(s.position) : "";
    case "totalScore":
      return s.subjects.length ? `${whole(s.totalScore)} of ${s.totalObtainable}` : "";
    case "grade":
      return s.subjects.length ? gradeIn(bands, s.average).grade : "";
    case "attendance":
      if (s.daysPresent === null) return "";
      return s.daysOpened ? `${s.daysPresent} of ${s.daysOpened} days` : `${s.daysPresent} days`;
    case "timesOpened":
      return s.daysOpened === null ? "" : String(s.daysOpened);
    case "timesPresent":
      return s.daysPresent === null ? "" : String(s.daysPresent);
    case "timesPunctual":
      return s.timesPunctual == null ? "" : String(s.timesPunctual);
    case "timesAbsent":
      return s.daysOpened === null || s.daysPresent === null ? "" : String(Math.max(0, s.daysOpened - s.daysPresent));
    case "subjectsPassed":
      return s.subjects.length ? `${s.subjects.filter((x) => !isFail(bands, x.total)).length} of ${s.subjects.length}` : "";
    case "passFail":
      return s.subjects.length ? (isFail(bands, s.average) ? "Fail" : "Pass") : "";
    case "blank":
      return "";
  }
}

/** Width share of a detail in a row of three: names get two */
const detailSpan = (field: DetailField) => (field === "name" || field === "nextTermBegins" ? 2 : 1);

export function drawDesignedCard(
  page: PDFPage,
  fonts: Fonts,
  logo: PDFImage | null,
  student: StudentResult,
  cls: ClassResult,
  ctx: CardContext,
  design: CardDesign,
  stampImage: PDFImage | null = null
) {
  const colours = cardColours(ctx.branding.color);
  const accentText = hexToRgb(colours.text);
  const headFill = hexToRgb(colours.soft);
  const W = A4.w - 2 * PAD;
  const bands = designBands(design);
  // Subjects in the card's order; any the design doesn't list follow in sheet order
  const order = new Map((design.table.subjects ?? []).map((s, i) => [nameKey(s), i]));
  const rank = (s: SubjectResult) => order.get(nameKey(s.subject)) ?? order.size;
  const subjects = [...student.subjects].sort((a, b) => rank(a) - rank(b));
  let y = A4.h - PAD;

  const drawFooter = () => {
    const version = design.version ? ` v${design.version}` : "";
    text(page, `${design.name}${version}  |  Made with ParaLearn Results`, PAD, PAD - 10, 6.5, fonts.regular, MUTED);
    text(page, `${student.className}  |  Row ${student.row}`, PAD, PAD - 10, 6.5, fonts.regular, MUTED, "right", W);
  };

  // ── Header ───────────────────────────────────────────────────────────────
  const logoSize = 58;
  if (logo) {
    const scale = Math.min(logoSize / logo.width, logoSize / logo.height);
    page.drawImage(logo, { x: PAD, y: y - logoSize + (logoSize - logo.height * scale) / 2, width: logo.width * scale, height: logo.height * scale });
  }
  const nameSize = fitSize(fonts.bold, ctx.branding.schoolName.toUpperCase(), 17, 10, W - 2 * (logoSize + 8)) ?? 10;
  text(page, fit(fonts.bold, ctx.branding.schoolName.toUpperCase(), nameSize, W - 2 * (logoSize + 8)), PAD, y - 15, nameSize, fonts.bold, accentText, "center", W);
  let hy = y - 28;
  const contact = [ctx.branding.address, [ctx.branding.phone, ctx.branding.email].filter(Boolean).join("  |  ")].filter(Boolean) as string[];
  for (const line of contact) {
    text(page, fit(fonts.regular, line, 8.5, W - 2 * (logoSize + 8)), PAD, hy, 8.5, fonts.regular, INK, "center", W);
    hy -= 11;
  }
  if (ctx.branding.motto) {
    text(page, fit(fonts.italic, ctx.branding.motto, 8, W - 2 * (logoSize + 8)), PAD, hy, 8, fonts.italic, MUTED, "center", W);
    hy -= 11;
  }
  for (const line of design.header.lines) {
    text(page, fit(fonts.bold, line, 9.5, W), PAD, hy - 2, 9.5, fonts.bold, INK, "center", W);
    hy -= 13;
  }
  y = Math.min(hy, y - logoSize) - 4;
  if (design.header.banner) {
    const bw = Math.min(W, fonts.bold.widthOfTextAtSize(fit(fonts.bold, design.header.banner, 10, W - 24), 10) + 28);
    box(page, PAD + (W - bw) / 2, y, bw, 17, { border: INK });
    text(page, fit(fonts.bold, design.header.banner, 10, W - 24), PAD, y - 12, 10, fonts.bold, INK, "center", W);
    y -= 25;
  }

  // ── Student details: label and value on a rule, three units per row ─────────
  const unit = W / 3;
  let used = 0;
  y -= 4;
  for (const d of design.details) {
    const span = Math.min(3, detailSpan(d.field));
    if (used + span > 3) {
      used = 0;
      y -= 17;
    }
    const x = PAD + used * unit;
    const w = span * unit - 10;
    const label = `${d.label.toUpperCase()}:`;
    const lw = Math.min(fonts.bold.widthOfTextAtSize(fit(fonts.bold, label, 7.5, w * 0.6), 7.5) + 5, w * 0.6);
    text(page, fit(fonts.bold, label, 7.5, w * 0.6), x, y, 7.5, fonts.bold, INK);
    const value = detailValue(d.field, student, ctx, bands);
    const vs = fitSize(fonts.regular, value, 9.5, 7, w - lw) ?? 7;
    text(page, fit(fonts.regular, value, vs, w - lw), x + lw, y, vs, fonts.regular, INK);
    page.drawLine({ start: { x: x + lw - 2, y: y - 3 }, end: { x: x + w, y: y - 3 }, thickness: 0.4, color: MUTED });
    used += span;
  }
  y -= 20;

  text(page, `${ctx.term.toUpperCase()} REPORT   (${student.className.toUpperCase()})`, PAD, y, 10, fonts.bold, INK, "center", W);
  y -= 8;

  // ── Layout of the lower part, so the table can take the space left ───────────
  const side = design.traits.placement === "side" && design.traits.sections.length > 0;
  const sideSection = side ? design.traits.sections[0] : null;
  const lowerSections = side ? design.traits.sections.slice(1) : design.traits.sections;
  const scale = design.traits.scale;
  const traitRowH = 10.5;
  const traitHeadH = 14;
  const sectionH = (n: number) => traitHeadH + n * traitRowH;
  const keyLines = design.traits.key.length;
  const keyH = keyLines ? 14 + keyLines * 10 : 0;
  const keyAt = design.traits.keyAt ?? "column";
  const keySide = keyAt === "side" && side;
  const keyWide = keyAt === "wide";
  const attendance = design.attendance;
  const attendanceH = attendance ? traitHeadH + attendance.items.length * traitRowH : 0;
  // The summary's items, two to a row unless marked wide
  const summaryRows: LabelledField[][] = [];
  for (const item of design.summary?.items ?? []) {
    const last = summaryRows[summaryRows.length - 1];
    if (!item.wide && last?.length === 1 && !last[0].wide) last.push(item);
    else summaryRows.push([item]);
  }
  const summaryRowH = 16;
  const summaryH = summaryRows.length ? (design.summary?.title ? 13 : 0) + summaryRows.length * summaryRowH + 4 : 0;

  // Below the table: two columns. Left takes the first section; right takes the rest and the key
  const leftBlocks = [attendanceH, ...lowerSections.slice(0, 1).map((s) => sectionH(s.traits.length))].filter((h) => h > 0);
  const rightBlocks = [...lowerSections.slice(1).map((s) => sectionH(s.traits.length)), keyWide || keySide ? 0 : keyH].filter((h) => h > 0);
  const stack = (hs: number[]) => hs.reduce((a, h) => a + h, 0) + Math.max(0, hs.length - 1) * 8;
  const lowerH = Math.max(stack(leftBlocks), stack(rightBlocks));
  const remarkCount = design.remarks.hideTeacher ? 1 : 2;
  const remarksH = remarkCount * 30 + 32; // the remarks, then stamp and date
  const footerH = 14;
  const tableTop = y - 4;
  const tableBottomLimit = PAD + footerH + remarksH + (lowerH ? lowerH + 12 : 0) + (keyWide ? keyH + 6 : 0) + summaryH;

  // ── Subject table ──────────────────────────────────────────────────────────
  const sideW = side ? Math.min(178, W * 0.33) : 0;
  const tableW = W - (side ? sideW + 8 : 0);
  const comps = cls.subjects.reduce((best, s) => (s.components.length > best.length ? s.components : best), [] as ClassResult["subjects"][number]["components"]);
  const cols: Col[] = [];
  if (design.table.numbered) cols.push({ w: 16, head: "", align: "center", value: (_s, i) => ({ text: String(i + 1) }) });
  const numW = 34;
  // Tests and the exam come from the design's own sheet headings, so a column nobody filled still prints
  const sheetCols = design.table.sheetColumns ?? comps.map((comp) => ({ key: comp.key, label: comp.label }));
  // The sheet's own "(20)" wins over the design's, so the heading matches how this class was marked
  const sheetMax = (key: string): number | null =>
    design.table.sheetColumns ? headingMax(comps.find((comp) => comp.key === key)?.label ?? "") : null;
  const outOf = (key: string, sub?: string) => (sub && /^\d+$/.test(sub.trim()) ? String(sheetMax(key) ?? sub) : sub);
  const testMaxes = sheetCols.filter((sc) => sc.key !== "EXAM").map((sc) => sheetMax(sc.key));
  const testsOutOf = (sub?: string) =>
    sub && /^\d+$/.test(sub.trim()) && testMaxes.length && testMaxes.every((m) => m !== null)
      ? String(testMaxes.reduce<number>((a, m) => a + m!, 0))
      : sub;
  // Wide enough to print headings like "Second Test" at full size
  const headW = (label: string) => Math.max(numW, Math.min(62, fonts.bold.widthOfTextAtSize(label, 7.5) + 8));
  const scoreCol = (key: string, label: string, sub?: string) =>
    cols.push({
      w: headW(label),
      head: label,
      sub,
      align: "center",
      value: (s) => ({ text: s.scores[key] === undefined ? "" : whole(s.scores[key]) }),
    });
  const addCol = (c: DesignColumn) => {
    switch (c.kind) {
      case "tests":
        sheetCols.forEach((sc, i) => {
          if (sc.key !== "EXAM") scoreCol(sc.key, design.table.scoreLabels[i]?.label || sc.label, outOf(sc.key, design.table.scoreLabels[i]?.sub));
        });
        break;
      case "testsTotal":
        cols.push({ w: headW(c.label), head: c.label, sub: testsOutOf(c.sub), align: "center", value: (s) => {
          const tests = Object.entries(s.scores).filter(([key]) => key !== "EXAM");
          return { text: tests.length ? whole(Math.round(tests.reduce((a, [, v]) => a + v, 0) * 100) / 100) : "" };
        } });
        break;
      case "exam":
        scoreCol("EXAM", c.label || "Exam", outOf("EXAM", c.sub));
        break;
      case "maxMarks":
        cols.push({ w: 50, head: c.label, sub: c.sub, align: "center", value: () => ({ text: String(SUBJECT_MAX) }) });
        break;
      case "scores":
        comps.forEach((comp, ci) => {
          const l = design.table.scoreLabels[ci];
          cols.push({
            w: numW,
            head: l?.label || comp.label,
            sub: l?.sub,
            align: "center",
            value: (s) => {
              const v = s.scores[comp.key];
              return { text: v === undefined ? "" : whole(v) };
            },
          });
        });
        break;
      case "total":
        cols.push({ w: numW, head: c.label, sub: c.sub, align: "center", value: (s) => ({ text: whole(s.total), fail: gradeIn(bands, s.total).min === Math.min(...bands.map((b) => b.min)) }) });
        break;
      case "grade":
        cols.push({ w: 34, head: c.label, sub: c.sub, align: "center", value: (s) => {
          const band = gradeIn(bands, s.total);
          return { text: band.grade, fail: band.min === Math.min(...bands.map((b) => b.min)) };
        } });
        break;
      case "remark":
        cols.push({ w: 56, head: c.label, sub: c.sub, align: "left", value: (s) => ({ text: gradeIn(bands, s.total).remark }) });
        break;
      case "classAverage":
        cols.push({ w: 38, head: c.label, sub: c.sub, align: "center", value: (s) => ({ text: two(s.classAverage) }) });
        break;
      case "position":
        cols.push({ w: 34, head: c.label, sub: c.sub, align: "center", value: (s) => ({ text: ordinal(s.position) }) });
        break;
      case "highest":
        cols.push({ w: numW, head: c.label, sub: c.sub, align: "center", value: (s) => ({ text: whole(s.highest) }) });
        break;
      case "lowest":
        cols.push({ w: numW, head: c.label, sub: c.sub, align: "center", value: (s) => ({ text: whole(s.lowest) }) });
        break;
      case "signature":
        cols.push({ w: 58, head: c.label, sub: c.sub, align: "center", value: () => ({ text: "" }) });
        break;
    }
  };
  design.table.columns.forEach(addCol);
  // The subject name takes what's left, at least 90pt; numeric columns shrink if the table is crowded
  const fixed = cols.reduce((a, c) => a + c.w, 0);
  const minSubject = 90;
  if (fixed + minSubject > tableW) {
    const k = (tableW - minSubject) / fixed;
    cols.forEach((c) => (c.w *= k));
  }
  const subjectW = tableW - cols.reduce((a, c) => a + c.w, 0);
  const subjectAt = design.table.numbered ? 1 : 0;
  cols.splice(subjectAt, 0, { w: subjectW, head: design.table.subjectLabel, align: "left", value: (s) => ({ text: s.subject.toUpperCase() }) });

  const headH = 24;
  const totalRow = !!design.table.totalRow && subjects.length > 0;
  const rows = Math.max(subjects.length, 1) + (totalRow ? 1 : 0);
  const sideKeyH = keySide && keyH ? keyH + 8 : 0;
  const sideNeed = sideSection ? sideKeyH + sectionH(sideSection.traits.length) : 0;
  const room = tableTop - tableBottomLimit - headH;
  const rowH = Math.max(9, Math.min(19, room / rows));
  const tableH = headH + rows * rowH;

  // Head
  box(page, PAD, tableTop, tableW, headH, { fill: headFill, border: INK });
  let x = PAD;
  for (const c of cols) {
    const tw = c.w - 4;
    const align = c.align === "left" ? "left" : "center";
    const shrink = (font: typeof fonts.bold, v: string, max: number) => {
      const sz = fitSize(font, v, max, 5, tw) ?? 5;
      return { sz, t: fit(font, v, sz, tw) };
    };
    if (c.sub) {
      const h = shrink(fonts.bold, c.head, 6.8);
      const sb = shrink(fonts.regular, c.sub, 6.5);
      text(page, h.t, x + 2, tableTop - 10, h.sz, fonts.bold, INK, align, tw);
      text(page, sb.t, x + 2, tableTop - 19, sb.sz, fonts.regular, INK, align, tw);
    } else {
      const h = shrink(fonts.bold, c.head.toUpperCase(), 7);
      text(page, h.t, x + 2, tableTop - 15, h.sz, fonts.bold, INK, align, tw);
    }
    x += c.w;
  }
  // Body
  let ry = tableTop - headH;
  const size = Math.min(8.5, rowH - 2.5);
  if (!student.subjects.length) {
    box(page, PAD, ry, tableW, rowH, { border: INK });
    text(page, "No scores were entered for this student.", PAD + 6, ry - rowH + (rowH - size) / 2 + 1, size, fonts.italic, MUTED);
  }
  subjects.forEach((s, i) => {
    let cx = PAD;
    for (const c of cols) {
      const v = c.value(s, i);
      const cs = fitSize(fonts.regular, v.text, size, Math.min(size, 6.5), c.w - 6) ?? Math.min(size, 6.5);
      const t = fit(fonts.regular, v.text, cs, c.w - 6);
      text(page, t, cx + 3, ry - rowH + (rowH - cs) / 2 + 1.5, cs, fonts.regular, v.fail ? FAIL : INK, c.align === "left" ? "left" : "center", c.w - 6);
      cx += c.w;
    }
    ry -= rowH;
  });
  if (totalRow) {
    let cx = PAD;
    cols.forEach((c, ci) => {
      const kind = ci > subjectAt ? design.table.columns[ci - subjectAt - 1]?.kind : undefined;
      const t = ci === subjectAt ? "TOTAL" : kind === "maxMarks" ? String(student.totalObtainable) : kind === "total" ? whole(student.totalScore) : "";
      if (t) text(page, t, cx + 3, ry - rowH + (rowH - size) / 2 + 1.5, size, fonts.bold, INK, ci === subjectAt ? "right" : "center", c.w - 6);
      cx += c.w;
    });
    ry -= rowH;
  }
  // Grid
  page.drawRectangle({ x: PAD, y: tableTop - tableH, width: tableW, height: tableH, borderColor: INK, borderWidth: 0.7 });
  for (let r = 1; r <= rows; r++) {
    const ly = tableTop - headH - r * rowH;
    if (r < rows) page.drawLine({ start: { x: PAD, y: ly }, end: { x: PAD + tableW, y: ly }, thickness: 0.3, color: LINE });
  }
  page.drawLine({ start: { x: PAD, y: tableTop - headH }, end: { x: PAD + tableW, y: tableTop - headH }, thickness: 0.7, color: INK });
  x = PAD;
  cols.slice(0, -1).forEach((c) => {
    x += c.w;
    page.drawLine({ start: { x, y: tableTop }, end: { x, y: tableTop - tableH }, thickness: 0.4, color: INK });
  });

  // ── Trait tables ───────────────────────────────────────────────────────────
  const drawSection = (title: string, traits: string[], sx: number, sy: number, sw: number) => {
    // One box to hold the rating itself, or a column per rating to tick
    const single = !!design.traits.single;
    const boxes = single ? 1 : scale.length;
    const boxW = single ? 26 : 13;
    const nameW = sw - boxW * boxes;
    const h = sectionH(traits.length);
    box(page, sx, sy, sw, traitHeadH, { fill: headFill });
    const titleSize = fitSize(fonts.bold, title.toUpperCase(), 7, 5.5, (single ? sw : nameW) - 6) ?? 5.5;
    text(page, fit(fonts.bold, title.toUpperCase(), titleSize, (single ? sw : nameW) - 6), sx + 3, sy - 10, titleSize, fonts.bold, INK);
    if (!single) scale.forEach((n, i) => text(page, String(n), sx + nameW + i * boxW, sy - 10, 7, fonts.bold, INK, "center", boxW));
    traits.forEach((t, r) => {
      const ty = sy - traitHeadH - r * traitRowH;
      const label = `${r + 1}. ${t}`;
      text(page, fit(fonts.regular, label, 7.5, nameW - 6), sx + 3, ty - 8, 7.5, fonts.regular, INK);
      // A rating the teacher left blank stays blank here, to be filled in by hand
      const unrated = student.unrated?.some((u) => nameKey(u) === nameKey(t));
      const rating = unrated ? null : ratingFor(student.traits, t, scale);
      if (single && rating !== null) text(page, String(rating), sx + nameW, ty - 8, 7.5, fonts.bold, INK, "center", boxW);
      const at = single || rating === null ? -1 : scale.indexOf(rating);
      if (at >= 0) {
        // A tick, drawn as two strokes so it prints the same in every font
        const cx = sx + nameW + at * boxW + boxW / 2;
        const cy = ty - traitRowH / 2;
        page.drawLine({ start: { x: cx - 3, y: cy }, end: { x: cx - 1, y: cy - 2.5 }, thickness: 1, color: INK });
        page.drawLine({ start: { x: cx - 1, y: cy - 2.5 }, end: { x: cx + 3.5, y: cy + 3 }, thickness: 1, color: INK });
      }
      page.drawLine({ start: { x: sx, y: ty - traitRowH }, end: { x: sx + sw, y: ty - traitRowH }, thickness: 0.3, color: LINE });
    });
    page.drawRectangle({ x: sx, y: sy - h, width: sw, height: h, borderColor: INK, borderWidth: 0.6 });
    for (let i = 0; i < boxes; i++) {
      const lx = sx + nameW + i * boxW;
      page.drawLine({ start: { x: lx, y: single ? sy - traitHeadH : sy }, end: { x: lx, y: sy - h }, thickness: 0.4, color: INK });
    }
    return h;
  };
  const drawKey = (kx: number, ky: number, kw: number) => {
    if (!keyLines) return 0;
    text(page, (design.traits.keyTitle || "Key").toUpperCase(), kx, ky - 9, 7, fonts.bold, accentText);
    design.traits.key.forEach((line, i) => text(page, fit(fonts.regular, line, 7, kw), kx, ky - 20 - i * 10, 7, fonts.regular, INK));
    return keyH;
  };

  if (sideSection) {
    if (sideKeyH) drawKey(PAD + tableW + 8, tableTop, sideW);
    drawSection(sideSection.title, sideSection.traits, PAD + tableW + 8, tableTop - sideKeyH, sideW);
  }

  const drawAttendance = (ax: number, ay: number, aw: number) => {
    if (!attendance) return;
    const valueW = 46;
    box(page, ax, ay, aw, traitHeadH, { fill: headFill });
    text(page, fit(fonts.bold, attendance.title.toUpperCase(), 7, aw - 6), ax + 3, ay - 10, 7, fonts.bold, INK);
    attendance.items.forEach((item, r) => {
      const ty = ay - traitHeadH - r * traitRowH;
      text(page, fit(fonts.regular, item.label, 7.5, aw - valueW - 6), ax + 3, ty - 8, 7.5, fonts.regular, INK);
      const v = detailValue(item.field, student, ctx, bands);
      if (v) text(page, fit(fonts.bold, v, 7.5, valueW - 4), ax + aw - valueW, ty - 8, 7.5, fonts.bold, INK, "center", valueW);
      page.drawLine({ start: { x: ax, y: ty }, end: { x: ax + aw, y: ty }, thickness: 0.3, color: LINE });
    });
    page.drawRectangle({ x: ax, y: ay - attendanceH, width: aw, height: attendanceH, borderColor: INK, borderWidth: 0.6 });
    page.drawLine({ start: { x: ax + aw - valueW, y: ay - traitHeadH }, end: { x: ax + aw - valueW, y: ay - attendanceH }, thickness: 0.4, color: INK });
  };

  let ly = tableTop - Math.max(tableH, sideNeed) - 12;
  if (lowerH) {
    const colW = (W - 12) / 2;
    drawAttendance(PAD, ly, colW);
    const under = attendance ? attendanceH + 8 : 0;
    if (lowerSections[0]) drawSection(lowerSections[0].title, lowerSections[0].traits, PAD, ly - under, colW);
    let ry2 = ly;
    for (const s of lowerSections.slice(1)) {
      ry2 -= drawSection(s.title, s.traits, PAD + colW + 12, ry2, colW) + 8;
    }
    if (!keyWide && !keySide) drawKey(PAD + colW + 12, ry2, colW);
    ly -= lowerH + 12;
    if (keyWide && keyLines) ly -= drawKey(PAD, ly + 4, W) + 6;
  } else if (keyLines && !keySide) {
    ly -= drawKey(PAD, ly, W) + 8;
  }

  // ── Summary lines ──────────────────────────────────────────────────────────
  if (summaryRows.length) {
    if (design.summary?.title) {
      text(page, fit(fonts.bold, design.summary.title.toUpperCase(), 8, W), PAD, ly - 6, 8, fonts.bold, accentText);
      ly -= 13;
    }
    for (const row of summaryRows) {
      row.forEach((item, i) => {
        const w = item.wide ? W : W / 2 - (i === 0 ? 8 : 0);
        const sx0 = PAD + i * (W / 2);
        const label = fit(fonts.bold, `${item.label}:`, 8, w * 0.6);
        const lw = fonts.bold.widthOfTextAtSize(label, 8) + 5;
        text(page, label, sx0, ly - 10, 8, fonts.bold, INK);
        const value = detailValue(item.field, student, ctx, bands);
        if (value) text(page, fit(fonts.regular, value, 9, w - lw), sx0 + lw, ly - 10, 9, fonts.regular, INK);
        page.drawLine({ start: { x: sx0 + lw - 2, y: ly - 13 }, end: { x: sx0 + w, y: ly - 13 }, thickness: 0.4, color: MUTED });
      });
      ly -= summaryRowH;
    }
    ly -= 4;
  }

  // ── Remarks ────────────────────────────────────────────────────────────────
  const autoTeacher = student.teacherComment === teacherCommentFor(student.average);
  const autoHead = student.principalComment === principalCommentFor(student.average);
  const remarks: Array<[string, string]> = [
    ...(design.remarks.hideTeacher ? [] : [[design.remarks.teacherLabel, autoTeacher && !design.remarks.autoTeacher ? "" : student.teacherComment] as [string, string]]),
    [design.remarks.headLabel, autoHead && !design.remarks.autoHead ? "" : student.principalComment],
  ];
  // Spare space goes to the remarks, which are often written by hand
  const spare = Math.max(0, ly - 4 - (PAD + footerH + remarksH));
  const gap = Math.min(18, spare / 3);
  ly -= 4 + gap;
  for (const [label, body] of remarks) {
    const l = `${label.toUpperCase()}:`;
    const lw = fonts.bold.widthOfTextAtSize(fit(fonts.bold, l, 7.5, W * 0.4), 7.5) + 6;
    text(page, fit(fonts.bold, l, 7.5, W * 0.4), PAD, ly - 9, 7.5, fonts.bold, INK);
    const lines = wrap(fonts.italic, body, 8.5, W - lw, 2);
    lines.lines.forEach((line, i) => text(page, line, PAD + lw, ly - 9 - i * 12, 8.5, lines.font, INK));
    page.drawLine({ start: { x: PAD + lw - 2, y: ly - 12 }, end: { x: PAD + W, y: ly - 12 }, thickness: 0.4, color: MUTED });
    page.drawLine({ start: { x: PAD, y: ly - 24 }, end: { x: PAD + W, y: ly - 24 }, thickness: 0.4, color: MUTED });
    ly -= 30 + gap;
  }

  // ── Stamp and date ─────────────────────────────────────────────────────────
  const signatures = design.footer.signatures ?? [];
  if (signatures.length) {
    const sw = W / Math.max(2, signatures.length);
    signatures.forEach((label, i) => {
      // One signature sits on the right, where the head signs
      const x0 = signatures.length === 1 ? PAD + W - sw : PAD + i * sw;
      const lx = signatures.length > 1 && i === signatures.length - 1 ? x0 + 30 : x0;
      const lineW = sw - 30;
      if (stampImage && i === signatures.length - 1) {
        const k = Math.min(70 / stampImage.width, 28 / stampImage.height);
        page.drawImage(stampImage, { x: lx + (lineW - stampImage.width * k) / 2, y: ly - 14, width: stampImage.width * k, height: stampImage.height * k });
      }
      page.drawLine({ start: { x: lx, y: ly - 16 }, end: { x: lx + lineW, y: ly - 16 }, thickness: 0.5, color: INK });
      text(page, fit(fonts.bold, label, 8, lineW), lx, ly - 26, 8, fonts.bold, INK, "center", lineW);
    });
    drawFooter();
    return;
  }
  const stampLabel = `${(design.footer.stampLabel || "School stamp").toUpperCase()}:`;
  text(page, stampLabel, PAD, ly - 12, 7.5, fonts.bold, INK);
  const sx = PAD + fonts.bold.widthOfTextAtSize(stampLabel, 7.5) + 6;
  if (stampImage) {
    const sh = 28;
    const s = Math.min(70 / stampImage.width, sh / stampImage.height);
    page.drawImage(stampImage, { x: sx, y: ly - 4 - sh, width: stampImage.width * s, height: stampImage.height * s });
  } else {
    page.drawLine({ start: { x: sx, y: ly - 15 }, end: { x: PAD + W / 2 - 10, y: ly - 15 }, thickness: 0.4, color: MUTED });
  }
  const dateLabel = `${(design.footer.dateLabel || "Date").toUpperCase()}:`;
  const dx = PAD + W / 2 + 10;
  text(page, dateLabel, dx, ly - 12, 7.5, fonts.bold, INK);
  const dvx = dx + fonts.bold.widthOfTextAtSize(dateLabel, 7.5) + 6;
  if (ctx.approval?.approvedOn) text(page, fit(fonts.regular, ctx.approval.approvedOn, 9, PAD + W - dvx), dvx, ly - 12, 9, fonts.regular, INK);
  page.drawLine({ start: { x: dvx, y: ly - 15 }, end: { x: PAD + W, y: ly - 15 }, thickness: 0.4, color: MUTED });

  drawFooter();
}
