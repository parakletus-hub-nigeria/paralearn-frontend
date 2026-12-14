import type { PDFImage, PDFPage } from "pdf-lib";
import type { ClassResult, StudentResult, SubjectResult } from "../engine/types";
import { designBands, gradeIn, ratingFor, type CardDesign, type DesignColumn, type DetailField } from "../engine/cardDesign";
import { principalCommentFor, teacherCommentFor } from "../engine/grading";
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
  ].some((t) => needsUnicodeFont(t));
}

interface Col {
  w: number;
  head: string;
  sub?: string;
  align: "left" | "center";
  value: (s: SubjectResult, i: number) => { text: string; fail?: boolean };
}

function detailValue(field: DetailField, s: StudentResult, ctx: CardContext, bandsGrade: string): string {
  switch (field) {
    case "name":
      return s.name;
    case "admissionNo":
      return s.admissionNo || "";
    case "sex":
      return "";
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
      return s.subjects.length ? bandsGrade : "";
    case "attendance":
      if (s.daysPresent === null) return "";
      return s.daysOpened ? `${s.daysPresent} of ${s.daysOpened} days` : `${s.daysPresent} days`;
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
  const overall = gradeIn(bands, student.average);
  let y = A4.h - PAD;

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
    const value = detailValue(d.field, student, ctx, overall.grade);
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

  // Below the table: two columns. Left takes the first section; right takes the rest and the key
  const leftBlocks = lowerSections.slice(0, 1).map((s) => sectionH(s.traits.length));
  const rightBlocks = [...lowerSections.slice(1).map((s) => sectionH(s.traits.length)), keyH].filter((h) => h > 0);
  const stack = (hs: number[]) => hs.reduce((a, h) => a + h, 0) + Math.max(0, hs.length - 1) * 8;
  const lowerH = Math.max(stack(leftBlocks), stack(rightBlocks));
  const remarksH = 2 * 30 + 32; // two remarks, then stamp and date
  const footerH = 14;
  const tableTop = y - 4;
  const tableBottomLimit = PAD + footerH + remarksH + (lowerH ? lowerH + 12 : 0);

  // ── Subject table ──────────────────────────────────────────────────────────
  const sideW = side ? Math.min(178, W * 0.33) : 0;
  const tableW = W - (side ? sideW + 8 : 0);
  const comps = cls.subjects.reduce((best, s) => (s.components.length > best.length ? s.components : best), [] as ClassResult["subjects"][number]["components"]);
  const cols: Col[] = [];
  if (design.table.numbered) cols.push({ w: 16, head: "", align: "center", value: (_s, i) => ({ text: String(i + 1) }) });
  const numW = 34;
  const addCol = (c: DesignColumn) => {
    switch (c.kind) {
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
  const rows = Math.max(student.subjects.length, 1);
  const sideNeed = sideSection ? sectionH(sideSection.traits.length) : 0;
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
  student.subjects.forEach((s, i) => {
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
    const boxW = 13;
    const nameW = sw - boxW * scale.length;
    const h = sectionH(traits.length);
    box(page, sx, sy, sw, traitHeadH, { fill: headFill });
    text(page, fit(fonts.bold, title.toUpperCase(), 7, nameW - 6), sx + 3, sy - 10, 7, fonts.bold, INK);
    scale.forEach((n, i) => text(page, String(n), sx + nameW + i * boxW, sy - 10, 7, fonts.bold, INK, "center", boxW));
    traits.forEach((t, r) => {
      const ty = sy - traitHeadH - r * traitRowH;
      const label = `${r + 1}. ${t}`;
      text(page, fit(fonts.regular, label, 7.5, nameW - 6), sx + 3, ty - 8, 7.5, fonts.regular, INK);
      const rating = ratingFor(student.traits, t, scale);
      const at = rating === null ? -1 : scale.indexOf(rating);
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
    for (let i = 0; i <= scale.length - 1; i++) {
      const lx = sx + nameW + i * boxW;
      page.drawLine({ start: { x: lx, y: sy }, end: { x: lx, y: sy - h }, thickness: 0.4, color: INK });
    }
    return h;
  };
  const drawKey = (kx: number, ky: number, kw: number) => {
    if (!keyLines) return 0;
    text(page, (design.traits.keyTitle || "Key").toUpperCase(), kx, ky - 9, 7, fonts.bold, accentText);
    design.traits.key.forEach((line, i) => text(page, fit(fonts.regular, line, 7, kw), kx, ky - 20 - i * 10, 7, fonts.regular, INK));
    return keyH;
  };

  if (sideSection) drawSection(sideSection.title, sideSection.traits, PAD + tableW + 8, tableTop, sideW);

  let ly = tableTop - Math.max(tableH, sideNeed) - 12;
  if (lowerH) {
    const colW = (W - 12) / 2;
    if (lowerSections[0]) drawSection(lowerSections[0].title, lowerSections[0].traits, PAD, ly, colW);
    let ry2 = ly;
    for (const s of lowerSections.slice(1)) {
      ry2 -= drawSection(s.title, s.traits, PAD + colW + 12, ry2, colW) + 8;
    }
    drawKey(PAD + colW + 12, ry2, colW);
    ly -= lowerH + 12;
  } else if (keyLines) {
    ly -= drawKey(PAD, ly, W) + 8;
  }

  // ── Remarks ────────────────────────────────────────────────────────────────
  const autoTeacher = student.teacherComment === teacherCommentFor(student.average);
  const autoHead = student.principalComment === principalCommentFor(student.average);
  const remarks: Array<[string, string]> = [
    [design.remarks.teacherLabel, autoTeacher && !design.remarks.autoTeacher ? "" : student.teacherComment],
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

  // ── Footer ─────────────────────────────────────────────────────────────────
  const version = design.version ? ` v${design.version}` : "";
  text(page, `${design.name}${version}  |  Made with ParaLearn Results`, PAD, PAD - 10, 6.5, fonts.regular, MUTED);
  text(page, `${student.className}  |  Row ${student.row}`, PAD, PAD - 10, 6.5, fonts.regular, MUTED, "right", W);
}
