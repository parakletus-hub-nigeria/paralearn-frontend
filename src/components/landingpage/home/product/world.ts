import { AMINA, CLASS, STUDENTS, SUBJECTS, averageOf, gradeOf, ordinal, seeded } from "../classData";
import { clamp, mix, smooth } from "../followScroll";
import { between, shot, type Rect } from "../useZoom";

/**
 * One exam mark, and everything it belongs to: the sum, the card, the class, the school, the screen it is
 * read on. It is all one drawing; the camera pulls back from it. Units: a report card is 100 wide.
 */
const C = { violet: "#641bc4", deep: "#3f0e80", night: "#210748", pale: "#d9c6f7", blue: "#2546c8", red: "#cf1f30", ink: "#1b1430", soft: "#524a6b", sheet: "#fdfcff", paper: "#f6f4fc", rule: "#d5cdea" };
const CARD = { w: 100, h: 140 };
const COLS = 9, STEP = { x: 112, y: 154 };
const ROOM = { w: COLS * STEP.x - 12, h: (STUDENTS / COLS) * STEP.y - 14, top: 96 };
const ROOM_STEP = { x: ROOM.w + 130, y: ROOM.h + ROOM.top + 90 };
const ROOMS = ["JSS 1A", "JSS 1B", "JSS 2A", "JSS 2B", "JSS 3A", "JSS 3B", "SS 1A", "SS 1B", "SS 2A", "SS 2B", "SS 3A", "SS 3B"];
const LEVEL = ["#e2571e", "#641bc4", "#2546c8", "#178a3a", "#cf1f30", "#a86f00"];
const OURS = 2; // JSS 2A
const SCHOOL = { w: ROOM_STEP.x * 4 - 130, h: ROOM_STEP.y * 3 - 90 };
const SCREEN: Rect = { x: -180, y: -560, w: SCHOOL.w + 360, h: SCHOOL.h + 740 };

// Columns of the card's table: left edge and width
const COL = { test1: [44, 10], test2: [54, 10], exam: [64, 13], total: [77, 11], grade: [88, 7] } as const;
const ROW = { y: 42, h: 6.2 };
const PAD = 5;

const roomAt = (k: number) => ({ x: (k % 4) * ROOM_STEP.x, y: Math.floor(k / 4) * ROOM_STEP.y + ROOM.top });
const seat = (i: number) => ({ x: (i % COLS) * STEP.x, y: Math.floor(i / COLS) * STEP.y });

export interface Reveal { sum: number; sign: number; stamp: number; publish: number }

export function createWorld(canvas: HTMLCanvasElement, fonts: { type: string; hand: string; sign: string }) {
  const g = canvas.getContext("2d")!;
  const amina = CLASS[AMINA];
  const ours = roomAt(OURS);
  let W = 1, H = 1, dpr = 1, areas: Rect[] = [], exam = amina.scores[0][2], site = "";
  const now = CLASS.map(() => ({ x: 0, y: 0 }));
  let goal = now.map((p) => ({ ...p })), from = now.map((p) => ({ ...p })), at = 0;
  const rand = seeded(12);
  const bars = Array.from({ length: 64 }, () => 0.35 + rand() * 0.6);

  /** Seats go by position, so a new mark moves cards about. */
  function setMark(value: number, when: number, glide: boolean) {
    exam = value;
    const sums = CLASS.map((s, i) => (i === AMINA ? s.sum - s.totals[0] + s.scores[0][0] + s.scores[0][1] + exam : s.sum + 0.5));
    goal = [];
    sums.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]).forEach(([, i], r) => { goal[i] = { ...seat(r) }; });
    from = now.map((p) => ({ ...p }));
    at = glide ? when : -1e9;
  }
  setMark(exam, 0, false);

  function layout(w: number, h: number, next: Rect[]) {
    W = w; H = h; areas = next;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }

  /** What each stop looks at. */
  function frames(): Rect[] {
    const a = { x: ours.x + goal[AMINA].x, y: ours.y + goal[AMINA].y };
    return [
      { x: a.x + COL.exam[0] - 4.5, y: a.y + ROW.y - 1.1, w: COL.exam[1] + 9, h: ROW.h + 2.2 },
      { x: a.x + 1, y: a.y + 31, w: 98, h: 36 },
      { x: a.x - 5, y: a.y - 6, w: CARD.w + 10, h: CARD.h + 12 },
      { x: ours.x - 26, y: ours.y - ROOM.top - 10, w: ROOM.w + 52, h: ROOM.h + ROOM.top + 40 },
      { x: -60, y: -60, w: SCHOOL.w + 120, h: SCHOOL.h + 120 },
      { x: SCREEN.x - 420, y: SCREEN.y - 190, w: SCREEN.w + 840, h: SCREEN.h + 560 },
    ];
  }

  function draw(step: number, r: Reveal, when: number) {
    const t = (when - at) / 620, moving = t < 1, e = smooth(t);
    now.forEach((p, i) => { p.x = mix(from[i].x, goal[i].x, e); p.y = mix(from[i].y, goal[i].y, e); });

    const view = frames(), i = Math.min(view.length - 2, Math.floor(step));
    const { s: S, x: ox, y: oy } = between(shot(view[i], areas[i]), shot(view[i + 1], areas[i + 1]), smooth(step - i));
    const X = (x: number) => x * S + ox, Y = (y: number) => y * S + oy;
    const fine = Math.max(1, 0.16 * S);
    const seen = (x: number, y: number, w: number, h: number) => X(x + w) > -4 && X(x) < W + 4 && Y(y + h) > -4 && Y(y) < H + 4;
    const box = (colour: string, x: number, y: number, w: number, h: number, round = 0) => {
      g.fillStyle = colour;
      if (!round) return g.fillRect(X(x), Y(y), w * S, h * S);
      g.beginPath(); g.roundRect(X(x), Y(y), w * S, h * S, round * S); g.fill();
    };
    const text = (words: string, colour: string, x: number, y: number, size: number, align: CanvasTextAlign = "left", family = fonts.type, weight = 700) => {
      const px = size * S;
      if (px < 3.5 || px > 2600) return;
      g.fillStyle = colour; g.textAlign = align; g.textBaseline = "middle";
      g.font = `${weight} ${px}px ${family}`;
      g.fillText(words, X(x), Y(y));
    };

    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    // The desk, the laptop and its screen
    g.fillStyle = C.pale;
    g.fillRect(0, 0, W, H);
    if (S < 3) {
      box(C.violet, SCREEN.x - 420, SCREEN.y + SCREEN.h + 70, SCREEN.w + 840, 190, 90);
      box(C.deep, SCREEN.x + SCREEN.w / 2 - 420, SCREEN.y + SCREEN.h + 70, 840, 62, 40);
      box(C.ink, SCREEN.x - 90, SCREEN.y - 90, SCREEN.w + 180, SCREEN.h + 170, 110);
    }
    box(C.paper, SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h, S < 3 ? 30 : 0);
    if (S < 3) {
      [C.red, "#eda200", "#178a3a"].forEach((c, n) => { g.fillStyle = c; g.beginPath(); g.arc(X(SCREEN.x + 130 + n * 120), Y(SCREEN.y + 165), 38 * S, 0, 7); g.fill(); });
      box(C.sheet, SCREEN.x + 560, SCREEN.y + 50, SCREEN.w - 740, 230, 115);
      text(`${site || "yourschool"}.pln.ng`, site ? C.violet : C.soft, SCREEN.x + 680, SCREEN.y + 170, 150, "left", fonts.type, 800);
      box(C.rule, SCREEN.x, SCREEN.y + 330, SCREEN.w, 8);
    }

    /** Any card but Amina's: a coloured head, the position, and lines of marks. */
    const plain = (x: number, y: number, head: string, place: number, seed: number, name: string) => {
      if (!seen(x, y, CARD.w, CARD.h)) return;
      box(C.sheet, x, y, CARD.w, CARD.h);
      box(head, x, y, CARD.w, 22);
      const px = CARD.w * S;
      if (px > 46) {
        text(name, C.sheet, x + PAD, y + 11.5, 8.6, "left", fonts.type, 700);
        text(ordinal(place), C.ink, x + PAD, y + 39, 23, "left", fonts.type, 800);
      }
      g.fillStyle = head;
      g.globalAlpha = 0.42;
      const top = px > 46 ? 58 : 34, rows = px > 20 ? 7 : 4, gap = (CARD.h - top - 8) / rows;
      for (let n = 0; n < rows; n++) g.fillRect(X(x + PAD), Y(y + top + n * gap), bars[(seed * 7 + n) % 64] * (CARD.w - PAD * 2) * S, gap * 0.46 * S);
      g.globalAlpha = 1;
      if (px > 60) { g.strokeStyle = C.rule; g.lineWidth = 1; g.strokeRect(X(x), Y(y), px, CARD.h * S); }
    };

    ROOMS.forEach((room, k) => {
      const o = roomAt(k);
      if (!seen(o.x, o.y - ROOM.top, ROOM.w, ROOM.h + ROOM.top)) return;
      const mine = k === OURS, colour = LEVEL[k >> 1];
      const done = mine ? 1 : clamp(r.publish * (ROOMS.length + 2) - (k > OURS ? k - 1 : k));
      if (S < 6) text(room, done > 0.5 ? colour : C.soft, o.x, o.y - 46, 74, "left", fonts.type, 800);
      for (let n = 0; n < STUDENTS; n++) {
        if (mine) continue;
        const p = seat(n);
        plain(o.x + p.x, o.y + p.y, done * 1.6 - (n / STUDENTS) * 0.6 > 0.5 ? colour : "#c9c1da", n + 1, k * 45 + n, "");
      }
      if (!mine) return;
      const order = CLASS.map((_, n) => n).filter((n) => n !== AMINA);
      const rank = (n: number) => Math.round(goal[n].y / STEP.y) * COLS + Math.round(goal[n].x / STEP.x) + 1;
      order.forEach((n) => plain(o.x + now[n].x, o.y + now[n].y, colour, rank(n), n, CLASS[n].name));
    });

    // Amina's card, in full
    const ax = ours.x + now[AMINA].x, ay = ours.y + now[AMINA].y;
    const px = CARD.w * S;
    const place = Math.round(goal[AMINA].y / STEP.y) * COLS + Math.round(goal[AMINA].x / STEP.x) + 1;
    const full = clamp((px - 130) / 90);
    if (full < 1) plain(ax, ay, C.violet, place, 5, amina.name);
    if (full > 0) {
      g.globalAlpha = full;
      const [one, two] = amina.scores[0], total = one + two + exam;
      const mid = (c: readonly [number, number]) => ax + c[0] + c[1] / 2;
      box(C.sheet, ax, ay, CARD.w, CARD.h);
      box(C.violet, ax, ay, CARD.w, 13);
      text("Your School’s Name", C.sheet, ax + PAD, ay + 6.8, 5.2, "left", fonts.type, 800);
      text("First term", C.sheet, ax + CARD.w - PAD, ay + 6.8, 3.4, "right", fonts.type, 600);
      text(amina.name, C.ink, ax + PAD, ay + 20.5, 7.4, "left", fonts.type, 800);
      text("JSS 2A", C.soft, ax + PAD, ay + 27, 3.6, "left", fonts.type, 600);
      if (r.sum > 0.6) text(ordinal(place), C.violet, ax + CARD.w - PAD, ay + 20.5, 7.4, "right", fonts.type, 800);
      text(`of ${STUDENTS}`, C.soft, ax + CARD.w - PAD, ay + 27, 3.6, "right", fonts.type, 600);
      const heads: [string, readonly [number, number]][] = [["Test 1", COL.test1], ["Test 2", COL.test2], ["Exam", COL.exam], ["Total", COL.total], ["Grade", COL.grade]];
      heads.forEach(([h, c]) => text(h, C.soft, mid(c), ay + ROW.y - 3.4, 2.6, "center", fonts.type, 700));
      SUBJECTS.forEach(([name], n) => {
        const y = ay + ROW.y + n * ROW.h, m = y + ROW.h / 2;
        if (!seen(ax, y, CARD.w, ROW.h)) return;
        if (!n) box("#ece5f9", ax + PAD, y, CARD.w - PAD * 2, ROW.h);
        box(C.rule, ax + PAD, y, CARD.w - PAD * 2, fine / S);
        text(name, C.ink, ax + PAD + 1, m, 3.5, "left", fonts.type, 700);
        const s = amina.scores[n];
        text(String(s[0]), C.blue, mid(COL.test1), m + 0.3, 5.4, "center", fonts.hand, 400);
        text(String(s[1]), C.blue, mid(COL.test2), m + 0.3, 5.4, "center", fonts.hand, 400);
        text(String(n ? s[2] : exam), n ? C.blue : C.red, mid(COL.exam), m + 0.3, n ? 5.4 : 6.9, "center", fonts.hand, 400);
        if (n) { text(String(amina.totals[n]), C.deep, mid(COL.total), m + 0.1, 3.9, "center", fonts.type, 800); text(gradeOf(amina.totals[n]), C.ink, mid(COL.grade), m + 0.1, 3.6, "center", fonts.type, 800); }
        else if (r.sum > 0) {
          const count = Math.round(total * smooth(r.sum / 0.7));
          text(String(count), C.violet, mid(COL.total), m + 0.1, mix(6.6, 4.9, smooth(r.sum * 1.4)), "center", fonts.type, 800);
          if (r.sum > 0.75) text(gradeOf(total), C.violet, mid(COL.grade), m + 0.1, mix(8, 4.4, smooth((r.sum - 0.75) * 4)), "center", fonts.type, 800);
        }
      });
      const foot = ay + ROW.y + SUBJECTS.length * ROW.h;
      box(C.rule, ax + PAD, foot, CARD.w - PAD * 2, fine / S);
      for (const c of [COL.test1, COL.test2, COL.exam, COL.total, COL.grade]) box(C.rule, ax + c[0], ay + ROW.y, fine / S, foot - ay - ROW.y);
      text("Average", C.ink, ax + PAD + 1, foot + 3.6, 3.7, "left", fonts.type, 800);
      if (r.sum > 0.9) text(averageOf(amina.sum - amina.totals[0] + total), C.violet, mid(COL.total), foot + 3.6, 4.2, "center", fonts.type, 800);
      // the class teacher signs; the head publishes
      if (r.sign > 0) {
        g.save(); g.beginPath(); g.rect(X(ax), Y(foot + 6), 46 * r.sign * S, 18 * S); g.clip();
        text("B. Okafor", C.blue, ax + PAD + 1, foot + 12.6, 9.4, "left", fonts.sign, 400);
        g.restore();
      }
      box(C.soft, ax + PAD, foot + 17, 34, fine / S);
      text("Class teacher", C.soft, ax + PAD, foot + 20, 2.8, "left", fonts.type, 600);
      if (r.stamp > 0) {
        g.save();
        g.translate(X(ax + 74), Y(foot + 14));
        g.rotate(-0.14);
        const k = S * mix(1.7, 1, smooth(r.stamp));
        g.globalAlpha = full * clamp(r.stamp * 3);
        g.strokeStyle = g.fillStyle = C.red; g.lineWidth = 0.9 * k;
        g.strokeRect(-19 * k, -5.4 * k, 38 * k, 10.8 * k);
        g.font = `400 ${9 * k}px ${fonts.hand}`; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText("Published", 0, 0.5 * k);
        g.restore();
      }
      g.globalAlpha = 1;
      if (px < 1400) { g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(X(ax), Y(ay), px, CARD.h * S); }
      // the red ring round the mark
      const ring = 1 - clamp((step - 1.1) * 2);
      if (ring > 0) {
        g.globalAlpha = ring; g.strokeStyle = C.red; g.lineWidth = Math.max(2, 0.42 * S); g.lineCap = "round";
        const cx = X(mid(COL.exam)), cy = Y(ay + ROW.y + ROW.h / 2), rx = 5.9 * S, ry = 2.9 * S;
        g.beginPath();
        for (let a = 0; a <= 48; a++) { const v = -2.2 + (a / 48) * 6.7, w = 1 + (a / 48) * 0.07; g.lineTo(cx + Math.cos(v) * rx * w, cy + Math.sin(v) * ry * w); }
        g.stroke();
        g.globalAlpha = 1;
      }
    }

    // From far off, a ring and the mark itself keep Amina's card findable
    const far = clamp((step - 2.5) * 2.4);
    if (far > 0) {
      const cx = X(ax + 50), cy = Y(ay + 70), rx = Math.max(px * 0.78, 17), ry = Math.max(CARD.h * S * 0.68, 21);
      g.globalAlpha = far; g.strokeStyle = C.red; g.lineCap = "round"; g.lineWidth = 4;
      g.beginPath();
      for (let a = 0; a <= 48; a++) { const v = -2 + (a / 48) * 6.7, w = 1 + (a / 48) * 0.07; g.lineTo(cx + Math.cos(v) * rx * w, cy + Math.sin(v) * ry * w); }
      g.stroke();
      const size = clamp(px * 0.62, 30, 54), ty = cy - ry;
      g.font = `400 ${size}px ${fonts.hand}`;
      const wide = g.measureText(String(exam)).width + 20;
      const tx = goal[AMINA].x > STEP.x * 6.5 ? cx - rx * 0.9 - wide : cx + rx * 0.9; // on the near side of the last cards in a row
      g.fillStyle = C.red; g.beginPath(); g.roundRect(tx, ty - size * 0.5, wide, size, 6); g.fill();
      g.fillStyle = C.sheet; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(exam), tx + wide / 2, ty + 2);
      g.globalAlpha = 1;
    }
    return moving;
  }

  return { layout, draw, setMark, setSite: (s: string) => { site = s; } };
}
