import {
  AMINA, CLASS, MARKS, PARTS, SLIP, STUDENTS, SUBJECTS,
  aminaPosition, averageOf, gradeOf, ordinal, seeded,
} from "./classData";

/**
 * Draws the homepage story: 1,620 handwritten marks that end up as 45 report
 * cards. Everything is a pure function of `p`, the scroll position measured in
 * screens, so scrubbing backwards always works.
 *
 *   0.0  the pile            4.5  three scores become one total
 *   1.5  one sum, by hand    5.3  the class is ranked
 *   2.4  one copying slip    6.1  a row becomes a report card
 *   3.4  the broadsheet      7.2  45 report cards
 */

export const STAGE_SCREENS = 8.2;
/** Where each scene is fully composed. Reduced motion jumps between these. */
export const SCENES = [0, 2.1, 2.9, 4.42, 5.2, 6.0, 6.98, 8.05];

const PAPER = "#f6f4fc";
const RULE = "#dcd6ee";
const INK = "#1b1430";
const BLUE = "#2546c8";
const RED = "#cf1f30";
const VIOLET = "#641bc4";
const DEEP = "#3f0e80";
const PALE = "#d9c6f7";
const WHITE = "#fdfcff";

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const span = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const smooth = (p: number, a: number, b: number) => {
  const t = span(p, a, b);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const settle = (p: number, a: number, b: number) => 1 - (1 - span(p, a, b)) ** 4;

export interface Box { x: number; y: number; w: number; h: number }

export interface Pointer { x: number; y: number; force: number }

interface Mark {
  s: number; j: number; k: number;
  value: number;
  hand: number; red: number;
  x: number; y: number; rot: number; size: number;
  tilt: number;
  order: number; jitter: number;
  /** when the header added this mark up; 0 while it is still waiting */
  added: number;
}

interface Layout {
  W: number; H: number; narrow: boolean;
  grid: { x: number; y: number; nameW: number; col: number; row: number; head: number; w: number; tailW: number };
  partPx: number; totalPx: number;
  sum: { x: number; y: number; px: number };
  card: { x: number; y: number; w: number };
  wall: { x: number; y: number; cols: number; dx: number; dy: number; w: number };
  focus: { x: number; y: number };
  markPx: number;
}

const CARD_RATIO = 1.4;
const HAND_PX = 44;
/** Tilts the marks come in. Few enough that every tilted number is drawn once, up front. */
const TILTS = [-0.3, -0.15, 0, 0.15, 0.3];
const POP = 600; // ms a mark takes to turn violet
const SOFT_ZOOM = 2.4; // past this, enlarging the picture of the pile would look blurred
type Atlas = HTMLCanvasElement;

export function createStage(canvas: HTMLCanvasElement, hands: string[], type: string) {
  const ctx = canvas.getContext("2d")!;
  const amina = CLASS[AMINA];
  const rightPlace = ordinal(aminaPosition(amina.totals[0]));
  const wrongPlace = ordinal(aminaPosition(SLIP));

  let L: Layout;
  let dpr = 1;
  let marks: Mark[] = [];
  let bigHands: Atlas[] = []; // one page per colour, straight, for zooming in
  let tags: Atlas;
  // one page per colour, every tilt, at the pile's own size
  let smallHands: { c: Atlas; g: CanvasRenderingContext2D; done: number }[] = [];
  let typeAtlas: Atlas | null = null;
  let wall: { sheet: Atlas; g: CanvasRenderingContext2D; done: number } | null = null;
  const handCell = { w: 58, h: 52 };
  let smallCell = { w: 0, h: 0, px: 1, scale: 1 };
  let partCell = { w: 0, h: 0 };
  let totalCell = { w: 0, h: 0 };

  // The settled pile as one picture, so a still page costs one copy a frame
  let pile: Atlas;
  let pileCtx: CanvasRenderingContext2D;
  let landing: Mark[] = []; // in the order they arrive
  let landed = 0;
  let popping: Mark[] = [];
  // The broadsheet with every score in place, shown a column at a time
  let filled: Atlas | null = null;

  /**
   * An offscreen sheet. `sprites` are copied from hundreds of times a frame, so
   * they stay in main memory: copying out of a GPU canvas costs a flush each time.
   */
  const sheet = (w: number, h: number, scale = dpr, sprites = true) => {
    const c = document.createElement("canvas");
    c.width = Math.ceil(w * scale);
    c.height = Math.ceil(h * scale);
    const g = c.getContext("2d", { willReadFrequently: sprites })!;
    g.scale(scale, scale);
    g.textAlign = "center";
    g.textBaseline = "middle";
    return [c, g] as const;
  };

  // ── Sprites: 1,620 numbers a frame is only cheap as image copies ──────────
  function buildHandAtlases() {
    bigHands = [BLUE, RED].map((colour) => {
      const [c, g] = sheet(handCell.w * 61, handCell.h * 3);
      g.fillStyle = colour;
      hands.forEach((family, hi) => {
        g.font = `${HAND_PX}px ${family}`;
        for (let v = 0; v <= 60; v++) g.fillText(String(v), handCell.w * (v + 0.5), handCell.h * (hi + 0.5));
      });
      return c;
    });

    // Marks the header has added up: typed, on a violet tag
    const [t, tg] = sheet(handCell.w * 61, handCell.h);
    tg.font = `800 28px ${type}`;
    for (let v = 0; v <= 60; v++) {
      const x = handCell.w * (v + 0.5);
      const y = handCell.h * 0.5;
      tg.fillStyle = VIOLET;
      tg.beginPath();
      tg.roundRect(x - 25, y - 19, 50, 38, 7);
      tg.fill();
      tg.fillStyle = WHITE;
      tg.fillText(String(v), x, y + 1);
    }
    tags = t;

    // These are only seen on the move, so they need not be sharper than 1.25x
    const px = L.markPx * 1.05;
    smallCell = { w: Math.ceil(px * 1.4), h: Math.ceil(px * 1.4), px, scale: Math.min(dpr, 1.25) };
    smallHands = [];
  }

  /** One colour's page of tilted numbers, a row at a time. Finished here on first use if idle time has not got to it. */
  function smallPage(ci: number, steps = Infinity) {
    const { w, h, px, scale } = smallCell;
    if (!smallHands[ci]) {
      const [c, g] = sheet(w * 61, h * 3 * TILTS.length, scale);
      smallHands[ci] = { c, g, done: 0 };
    }
    const page = smallHands[ci];
    const { g } = page;
    for (; steps > 0 && page.done < hands.length * TILTS.length; steps--) {
      const row = page.done++;
      const tilt = TILTS[row % TILTS.length];
      const cos = Math.cos(tilt) * scale;
      const sin = Math.sin(tilt) * scale;
      g.fillStyle = [BLUE, RED, PALE][ci];
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.font = `${px}px ${hands[Math.floor(row / TILTS.length)]}`;
      for (let v = 0; v <= 60; v++) {
        g.setTransform(cos, sin, -sin, cos, w * (v + 0.5) * scale, h * (row + 0.5) * scale);
        g.fillText(String(v), 0, 0);
      }
    }
    return page.c;
  }
  /** Do one small piece of the work later scenes need. False once there is nothing left. */
  function prepare() {
    const next = [0, 1, 2].find((ci) => (smallHands[ci]?.done ?? 0) < hands.length * TILTS.length);
    if (next !== undefined) smallPage(next, 1);
    else if (!typeAtlas) buildTypeAtlas();
    else if (!filled) buildFilled();
    else return false;
    return true;
  }
  function buildFilled() {
    const { grid } = L;
    const [c, g] = sheet(L.W, L.H, dpr, false);
    const typed = typeAtlas ?? buildTypeAtlas();
    for (const m of marks) {
      stamp(g, typed, m.value * partCell.w, 0, partCell, dpr,
        grid.x + grid.nameW + (m.j * PARTS + m.k + 0.5) * grid.col, grid.y + grid.head + (m.s + 0.5) * grid.row, 1, 1);
    }
    return (filled = c);
  }

  function buildTypeAtlas() {
    const [c, g] = sheet(totalCell.w * 101, partCell.h + totalCell.h);
    for (let v = 0; v <= 100; v++) {
      g.font = `600 ${L.partPx}px ${type}`;
      g.fillStyle = PALE;
      g.fillText(String(v), partCell.w * (v + 0.5), partCell.h / 2);
      g.font = `700 ${L.totalPx}px ${type}`;
      g.fillStyle = WHITE;
      g.fillText(String(v), totalCell.w * (v + 0.5), partCell.h + totalCell.h / 2);
    }
    return (typeAtlas = c);
  }

  /** Copy one cell, turned. Leaves the transform changed: call `reset` after. */
  function blit(g: CanvasRenderingContext2D, img: Atlas, sx: number, sy: number, cell: { w: number; h: number }, x: number, y: number, scale: number, rot: number, alpha: number) {
    const c = Math.cos(rot) * scale * dpr;
    const s = Math.sin(rot) * scale * dpr;
    g.setTransform(c, s, -s, c, x * dpr, y * dpr);
    g.globalAlpha = alpha;
    g.drawImage(img, sx * dpr, sy * dpr, cell.w * dpr, cell.h * dpr, -cell.w / 2, -cell.h / 2, cell.w, cell.h);
  }
  /** Copy one cell upright, several times cheaper than `blit`. Expects `reset`'s transform. */
  function stamp(g: CanvasRenderingContext2D, img: Atlas, sx: number, sy: number, cell: { w: number; h: number }, res: number, x: number, y: number, scale: number, alpha: number) {
    const w = cell.w * scale;
    const h = cell.h * scale;
    g.globalAlpha = alpha;
    g.drawImage(img, sx * res, sy * res, cell.w * res, cell.h * res, x - w / 2, y - h / 2, w, h);
  }
  const reset = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
  };

  /** One mark of the pile in full quality; violet once the header has added it up. */
  function drawMark(g: CanvasRenderingContext2D, m: Mark, x: number, y: number, size: number, alpha: number, now: number) {
    if (m.added) {
      const since = clamp((now - m.added) / POP);
      blit(g, tags, m.value * handCell.w, 0, handCell, x, y, (Math.max(size, L.markPx) * (1.12 + 1.5 * (1 - since) ** 3)) / HAND_PX, m.rot * 0.25, alpha);
    } else {
      blit(g, bigHands[m.red], m.value * handCell.w, m.hand * handCell.h, handCell, x, y, size / HAND_PX, m.rot, alpha);
    }
  }

  // ── Layout ────────────────────────────────────────────────────────────────
  /** `sharpness` caps the pixels per CSS pixel. */
  function layout(W: number, H: number, top: number, avoid: Box[], sharpness: number) {
    dpr = Math.min(window.devicePixelRatio || 1, sharpness);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const narrow = W < 820 || W / H < 1.05;

    const region: Box = narrow
      ? { x: 12, y: top + (H - top) * 0.3, w: W - 24, h: (H - top) * 0.7 - 16 }
      : { x: W * 0.335, y: top + 22, w: W * 0.665 - Math.max(24, W * 0.03), h: H - top - 46 };

    const head = narrow ? 16 : 24;
    const nameW = narrow ? 58 : clamp(region.w * 0.14, 104, 150);
    const tailW = narrow ? 48 : clamp(region.w * 0.12, 84, 120);
    const row = (region.h - head) / STUDENTS;
    const col = (region.w - nameW - tailW) / (SUBJECTS.length * PARTS);

    const cardW = Math.min(region.w * 0.94, region.h / CARD_RATIO);
    let cols = 9;
    let wallW = 1;
    for (let c = 5; c <= 9; c++) {
      const w = Math.min(region.w / c, region.h / Math.ceil(STUDENTS / c) / CARD_RATIO);
      if (w > wallW) { wallW = w; cols = c; }
    }
    const rows = Math.ceil(STUDENTS / cols);
    const dx = Math.min(region.w / cols, wallW * 1.12);

    const focus = narrow ? { x: W * 0.7, y: top + 62 } : { x: W * 0.8, y: H * 0.3 };
    L = {
      W, H, narrow,
      grid: { x: region.x, y: region.y, nameW, col, row, head, w: region.w, tailW },
      // Never below 1px, even if measured before the stylesheet has applied
      partPx: Math.max(1, Math.min(row * 0.74, col * 0.84)),
      totalPx: Math.max(1, Math.min(row * 0.84, col * 1.5)),
      sum: narrow
        ? { x: W * 0.29, y: top + (H - top) * 0.42, px: Math.min(H * 0.12, W * 0.215) }
        : { x: W * 0.55, y: top + (H - top) * 0.17, px: (H - top) * 0.2 },
      card: { x: region.x + (region.w - cardW) / 2, y: region.y + (region.h - cardW * CARD_RATIO) / 2, w: cardW },
      wall: {
        x: region.x + (region.w - dx * cols) / 2, y: region.y + (region.h - (region.h / rows) * rows) / 2,
        cols, dx, dy: region.h / rows, w: wallW * 0.9,
      },
      focus, markPx: 0,
    };

    scatter(avoid, top);
    buildHandAtlases();
    partCell = { w: Math.ceil(L.partPx * 2.4), h: Math.ceil(L.partPx * 1.5) };
    totalCell = { w: Math.ceil(L.totalPx * 2.6), h: Math.ceil(L.totalPx * 1.5) };
    typeAtlas = null;
    wall = null;
    filled = null;
    [pile, pileCtx] = sheet(W, H, dpr, false);
    landing = marks.filter((m) => !isFocal(m)).sort((a, b) => a.order - b.order);
    landed = 0;
    popping = [];
  }

  const isFocal = (m: Mark) => m.s === AMINA && m.j === 0;

  /** Fill every free patch of the page with marks, leaving the words legible. */
  function scatter(avoid: Box[], top: number) {
    const { W, H, narrow, focus } = L;
    const rand = seeded(45);
    const hole: Box = narrow
      ? { x: focus.x - 178, y: focus.y - 30, w: 226, h: 60 }
      : { x: focus.x - 84, y: focus.y - 62, w: 178, h: 150 };
    const blocked = [...avoid, hole];
    const free = (x: number, y: number, r: number) =>
      blocked.every((b) => x < b.x - r || x > b.x + b.w + r || y < b.y - r || y > b.y + b.h + r);

    let cell = Math.sqrt((W * H) / MARKS) * 1.05;
    let spots: [number, number][] = [];
    for (; cell > 4; cell *= 0.97) {
      spots = [];
      const h = cell * 0.86;
      for (let y = top + h * 0.3; y < H + h * 0.4; y += h) {
        for (let x = cell * 0.2; x < W + cell * 0.4; x += cell) {
          if (free(x, y, Math.max(cell * 0.5, 9))) spots.push([x, y]);
        }
      }
      if (spots.length >= MARKS) break;
    }
    for (let i = spots.length - 1; i > 0; i--) {
      const n = Math.floor(rand() * (i + 1));
      [spots[i], spots[n]] = [spots[n], spots[i]];
    }
    L.markPx = Math.max(cell * 1.18, 13);

    marks = [];
    let n = 0;
    for (let s = 0; s < STUDENTS; s++) {
      for (let j = 0; j < SUBJECTS.length; j++) {
        for (let k = 0; k < PARTS; k++) {
          const [x, y] = spots[n % Math.max(1, spots.length)] ?? [W * rand(), H * rand()];
          const tilt = Math.floor(rand() * TILTS.length);
          marks.push({
            s, j, k, tilt, value: CLASS[s].scores[j][k],
            // each subject teacher has a hand of their own
            hand: j % 3, red: rand() < 0.42 ? 1 : 0,
            x: x + (rand() - 0.5) * cell * 0.55, y: y + (rand() - 0.5) * cell * 0.45,
            rot: TILTS[tilt], size: L.markPx * (0.82 + rand() * 0.5),
            order: rand(), jitter: rand(), added: 0,
          });
          n++;
        }
      }
    }
    added.forEach((when, i) => { marks[i].added = when; });
    const exam = marks[(AMINA * SUBJECTS.length) * PARTS + 2];
    Object.assign(exam, { x: focus.x, y: focus.y, rot: -0.06, size: narrow ? 46 : 78, red: 1, order: 0 });
  }

  // ── Pen work ──────────────────────────────────────────────────────────────
  /** A ring drawn the way a marker circles a score: one and a bit loose turns. */
  function ring(x: number, y: number, rx: number, ry: number, t: number, width: number, colour = RED) {
    if (t <= 0) return;
    ctx.beginPath();
    const turns = Math.PI * 2 * 1.12;
    for (let i = 0; i <= 60 * t; i++) {
      const u = i / 60;
      const a = -2.2 + turns * u;
      const wobble = 1 + 0.07 * Math.sin(a * 2 + 1) + u * 0.08;
      const px = x + Math.cos(a) * rx * wobble;
      const py = y + Math.sin(a) * ry * wobble;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.stroke();
  }

  function stroke(x1: number, y1: number, x2: number, y2: number, t: number, width: number, colour: string) {
    if (t <= 0) return;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + lerp(x1, x2, t)) / 2, y1 + width * 1.4, lerp(x1, x2, t), lerp(y1, y2, t));
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  /** Reveal text left to right, as if it were being written. */
  function write(text: string, x: number, y: number, px: number, t: number, colour: string, hand = 0, align: CanvasTextAlign = "left") {
    if (t <= 0) return;
    ctx.font = `${px}px ${hands[hand]}`;
    const w = ctx.measureText(text).width;
    const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
    ctx.save();
    if (t < 1) {
      ctx.beginPath();
      ctx.rect(left - px * 0.2, y - px, (w + px * 0.4) * t, px * 2);
      ctx.clip();
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = colour;
    ctx.fillText(text, left, y);
    // ballpoint fonts go spindly when enlarged, so press harder
    if (px > 30) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = px * 0.022;
      ctx.lineJoin = "round";
      ctx.strokeText(text, left, y);
    }
    ctx.restore();
  }

  // ── Scenes ────────────────────────────────────────────────────────────────
  function drawSum(p: number, fade: number) {
    const { x, y, px } = L.sum;
    const step = px * 0.86;
    const big = px * 1.15;
    ctx.globalAlpha = fade;
    write("+", x - px * 1.05, y + step * 2, big * 0.8, span(p, 1.45, 1.55), BLUE);
    stroke(x - px * 1.1, y + step * 2.62, x + px * 0.72, y + step * 2.58, span(p, 1.55, 1.7), px * 0.035, BLUE);
    write(String(amina.totals[0]), x, y + step * 3.25, big, span(p, 1.72, 1.95), BLUE, 0, "center");

    // The slip: the same total, copied onto the class broadsheet
    const slip = span(p, 2.25, 2.4);
    if (slip > 0) {
      ctx.globalAlpha = fade * slip;
      const bx = L.narrow ? x + px * 0.95 : x + px * 1.45;
      const by = y + step * (L.narrow ? 1.55 : 1.75);
      const bw = L.narrow ? L.W - bx - 16 : Math.min(px * 2.5, L.W * 0.96 - bx);
      const rh = px * 0.62;
      ctx.fillStyle = WHITE;
      ctx.fillRect(bx, by, bw, rh * 3);
      ctx.strokeStyle = RULE;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, bw, rh * 3);
      ctx.beginPath();
      for (const r of [1, 2]) { ctx.moveTo(bx, by + rh * r); ctx.lineTo(bx + bw, by + rh * r); }
      ctx.moveTo(bx + bw * 0.6, by + rh); ctx.lineTo(bx + bw * 0.6, by + rh * 3);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.font = `600 ${rh * 0.27}px ${type}`;
      ["Amina Yusuf", L.narrow ? "Maths" : "Mathematics", "Position"].forEach((label, i) => ctx.fillText(label, bx + rh * 0.24, by + rh * (i + 0.5)));
      const cx = bx + bw * 0.8;
      ctx.globalAlpha = fade;
      write(String(SLIP), cx, by + rh * 1.5, rh * 1.0, span(p, 2.4, 2.52), BLUE, 0, "center");
      ring(cx, by + rh * 1.48, rh * 0.62, rh * 0.42, span(p, 2.55, 2.7), px * 0.028);
      write(wrongPlace, cx, by + rh * 2.5, rh * 0.84, span(p, 2.7, 2.82), RED, 0, "center");
    }
    reset();
  }

  function cardText(g: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, weight: number, colour: string, align: CanvasTextAlign = "left") {
    g.font = `${weight} ${px}px ${type}`;
    g.fillStyle = colour;
    g.textAlign = align;
    g.textBaseline = "middle";
    g.fillText(text, x, y);
  }

  const cardRowY = (r: number) => 43.5 + r * 6.15;

  /** One report card in a 100 x 140 space scaled to `w`. */
  function drawCard(g: CanvasRenderingContext2D, x: number, y: number, w: number, s: number, totals: boolean) {
    const u = w / 100;
    const st = CLASS[s];
    const at = (n: number) => x + n * u;
    const dn = (n: number) => y + n * u;
    g.fillStyle = VIOLET;
    g.fillRect(x, y, w, 15 * u);
    cardText(g, "Your School’s Name", at(7), dn(7.6), 5 * u, 800, WHITE);
    cardText(g, "First term", at(93), dn(7.6), 3.2 * u, 600, PALE, "right");
    cardText(g, st.name, at(7), dn(24), 6.4 * u, 800, INK);
    cardText(g, "JSS 2A", at(7), dn(31), 3.4 * u, 600, "#5b5275");
    cardText(g, ordinal(st.rank + 1), at(93), dn(23.6), 8.4 * u, 800, VIOLET, "right");
    cardText(g, `of ${STUDENTS}`, at(93), dn(31), 3.4 * u, 600, "#5b5275", "right");
    g.fillStyle = RULE;
    SUBJECTS.forEach(([name], r) => {
      const ry = cardRowY(r);
      g.fillRect(at(7), dn(ry - 3.1), 86 * u, Math.max(0.5, 0.25 * u));
      cardText(g, name, at(7), dn(ry), 3.5 * u, 600, INK);
      if (totals) cardText(g, String(st.totals[r]), at(74), dn(ry), 3.8 * u, 700, DEEP, "center");
      cardText(g, gradeOf(st.totals[r]), at(90), dn(ry), 3.6 * u, 700, INK, "center");
      g.fillStyle = RULE;
    });
    g.fillRect(at(7), dn(cardRowY(12) - 3.1), 86 * u, Math.max(0.5, 0.25 * u));
    cardText(g, "Average", at(7), dn(121.5), 3.8 * u, 800, INK);
    cardText(g, averageOf(st.sum), at(74), dn(121.5), 4.6 * u, 800, VIOLET, "center");
    g.font = `${7 * u}px ${hands[0]}`;
    g.fillStyle = BLUE;
    g.textAlign = "left";
    g.fillText(st.rank < 8 ? "An excellent term. Well done." : st.rank < 28 ? "Good work. Aim higher next term." : "Can do better with more practice.", at(7), dn(132));
  }

  const slot = (rank: number) => ({
    x: L.wall.x + (rank % L.wall.cols) * L.wall.dx + (L.wall.dx - L.wall.w) / 2,
    y: L.wall.y + Math.floor(rank / L.wall.cols) * L.wall.dy + (L.wall.dy - L.wall.w * CARD_RATIO) / 2,
  });

  /** Draws the class set of cards, `n` at a time so no single frame has to do them all. */
  function buildWall(n: number) {
    const w = L.wall.w;
    const h = w * CARD_RATIO;
    if (!wall) {
      const [c, g] = sheet(w * STUDENTS, h);
      wall = { sheet: c, g, done: 0 };
    }
    for (; n > 0 && wall.done < STUDENTS; n--) {
      const s = wall.done++;
      wall.g.fillStyle = WHITE;
      wall.g.fillRect(CLASS[s].rank * w, 0, w, h);
      drawCard(wall.g, CLASS[s].rank * w, 0, w, s, true);
    }
  }

  // ── Frame ─────────────────────────────────────────────────────────────────
  /** The pile before the ruler crosses it: a stored picture plus whatever is moving. */
  function drawPile(cam: { x: number; y: number }, zoom: number, crowd: number, intro: number, pointer: Pointer, now: number, moving: boolean) {
    const { W, H, focus } = L;
    const shown = intro * 1.35;
    const arrived = (m: Mark) => clamp((shown - m.order) / 0.35);
    const at = (m: Mark) => [cam.x + (m.x - focus.x) * zoom, cam.y + (m.y - focus.y) * zoom] as const;

    while (landed < landing.length && arrived(landing[landed]) >= 1) {
      const m = landing[landed++];
      drawMark(pileCtx, m, m.x, m.y, m.size, 1, Infinity);
    }
    popping = popping.filter((m) => {
      if (now - m.added < POP) return true;
      drawMark(pileCtx, m, m.x, m.y, m.size, 1, now);
      return false;
    });
    if (crowd < 0.01) return;

    if (zoom < 1.02 || (moving && zoom < SOFT_ZOOM)) {
      ctx.setTransform(zoom * dpr, 0, 0, zoom * dpr, (cam.x - focus.x * zoom) * dpr, (cam.y - focus.y * zoom) * dpr);
      ctx.globalAlpha = crowd;
      ctx.drawImage(pile, 0, 0, W, H);
    } else {
      for (let i = 0; i < landed; i++) {
        const m = landing[i];
        const [x, y] = at(m);
        const r = m.size * zoom;
        if (x > -r && x < W + r && y > -r && y < H + r) drawMark(ctx, m, x, y, r, crowd, Infinity);
      }
    }
    for (let i = landed; i < landing.length; i++) {
      const m = landing[i];
      const t = arrived(m);
      if (t <= 0) break; // sorted, so nothing later has started either
      const [x, y] = at(m);
      drawMark(ctx, m, x, y, m.size * zoom * (1.5 - 0.5 * t), t * crowd, now);
    }
    for (const m of popping) drawMark(ctx, m, ...at(m), m.size * zoom, crowd, now);

    // Marks shy away from the pointer: repaint only the patch around it
    if (pointer.force > 0) {
      const reach = 130;
      const box = reach + L.markPx;
      reset();
      ctx.save();
      ctx.beginPath();
      ctx.rect(pointer.x - box, pointer.y - box, box * 2, box * 2);
      ctx.clip();
      ctx.fillStyle = PAPER;
      ctx.fillRect(pointer.x - box, pointer.y - box, box * 2, box * 2);
      for (const m of landing) {
        const t = arrived(m);
        if (t <= 0) break;
        let [x, y] = at(m);
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const pad = box + m.size * 1.5;
        if (Math.abs(dx) > pad || Math.abs(dy) > pad) continue;
        const d = Math.hypot(dx, dy) || 1;
        if (d < reach) {
          const push = (1 - d / reach) ** 2 * 62 * pointer.force;
          x += (dx / d) * push;
          y += (dy / d) * push;
        }
        drawMark(ctx, m, x, y, m.size * zoom * (1.5 - 0.5 * t), t * crowd, now);
      }
      ctx.restore();
    }
    reset();
  }

  /** `intro` runs 0 to 1 once after load; `moving` is false on the frame a scroll comes to rest. */
  function draw(p: number, intro: number, pointer: Pointer, now: number, moving: boolean) {
    const { W, H, grid } = L;
    reset();
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);

    const z = smooth(p, 0.4, 1.4) - smooth(p, 2.95, 3.45);
    const zoom = Math.exp(Math.log(7) * z);
    const crowd = 1 - smooth(z, 0.55, 1);
    const sweep = span(p, 3.35, 4.35);
    const band = W * (L.narrow ? 0.5 : 0.3);
    const edge = sweep <= 0 ? -1 : lerp(0, W + band, sweep);
    const rankT = (r: number) => smooth(p, 5.35 + r * 0.004, 5.75 + r * 0.004);
    const lit = smooth(p, 5.3, 5.5);
    const cardT = smooth(p, 6.1, 6.75);
    const wallT = smooth(p, 7.2, 7.75);
    const rest = lerp(1, 0.13, smooth(p, 6.05, 6.4)) * (1 - smooth(p, 7.1, 7.3));

    if (edge > 0) {
      ctx.fillStyle = VIOLET;
      ctx.fillRect(0, 0, Math.min(W, edge), H);
    }

    const rowY = (s: number) => {
      const r = CLASS[s].rank;
      const at = lerp(s, r, rankT(r));
      // neighbours make room for the highlighted row
      const gap = s === AMINA ? 0 : clamp(at - lerp(AMINA, amina.rank, rankT(amina.rank)), -1, 1) * lit * grid.row * 0.3;
      return grid.y + grid.head + (at + 0.5) * grid.row + gap;
    };
    const gridX = (j: number, k: number) => grid.x + grid.nameW + (j * PARTS + k + 0.5) * grid.col;

    // The ring and the note on Amina's mark
    const note = 1 - smooth(p, 0.25, 0.6);
    if (note > 0 && intro > 0.7) {
      ctx.globalAlpha = note;
      const f = L.focus;
      const big = L.narrow ? 0.62 : 1;
      ring(f.x, f.y, 52 * big, 36 * big, span(intro, 0.72, 0.88), 3.2 * big + 0.6);
      const text = span(intro, 0.86, 1);
      if (L.narrow) write("Amina’s maths", f.x - 40, f.y + 2, 27, text, INK, 0, "right");
      else {
        write("Amina’s", f.x + 4, f.y + 50, 32, span(text, 0, 0.5), INK, 0, "center");
        write("maths exam", f.x + 4, f.y + 74, 32, span(text, 0.5, 1), INK, 0, "center");
      }
      reset();
    }

    // Names, subject heads, average and position
    if (edge > 0 && rest > 0) {
      const namesIn = span(edge, grid.x + grid.nameW * 0.6, grid.x + grid.nameW + band * 0.5);
      const tailIn = smooth(p, 4.95, 5.2);
      ctx.textBaseline = "middle";
      ctx.font = `600 ${L.narrow ? 7.5 : Math.min(12, grid.row * 0.84)}px ${type}`;
      for (let s = 0; s < STUDENTS; s++) {
        if (s === AMINA && lit > 0.5) continue;
        const y = rowY(s);
        ctx.globalAlpha = namesIn * rest;
        ctx.fillStyle = WHITE;
        ctx.textAlign = "left";
        ctx.fillText(L.narrow ? CLASS[s].name.split(" ")[0] : CLASS[s].name, grid.x, y);
        if (tailIn > 0) {
          ctx.globalAlpha = tailIn * rest;
          ctx.textAlign = "right";
          ctx.fillText(averageOf(CLASS[s].sum), grid.x + grid.w - grid.tailW * 0.5, y);
          ctx.globalAlpha = tailIn * rest * rankT(CLASS[s].rank);
          ctx.fillText(ordinal(CLASS[s].rank + 1), grid.x + grid.w - 6, y);
        }
      }
      ctx.font = `700 ${L.narrow ? 7 : 11}px ${type}`;
      ctx.fillStyle = PALE;
      ctx.textAlign = "center";
      SUBJECTS.forEach(([, short], j) => {
        const x = gridX(j, 1);
        ctx.globalAlpha = span(edge, x, x + band * 0.6) * rest;
        ctx.fillText(short, x, grid.y + grid.head * 0.4);
        if (j % 2 === 0) {
          ctx.globalAlpha *= 0.13;
          ctx.fillRect(gridX(j, 0) - grid.col / 2, grid.y + grid.head - 2, grid.col * PARTS, grid.row * STUDENTS + 4);
        }
      });
      ctx.globalAlpha = tailIn * rest;
      ctx.textAlign = "right";
      ctx.fillText(L.narrow ? "AVG" : "AVERAGE", grid.x + grid.w - grid.tailW * 0.5, grid.y + grid.head * 0.4);
      ctx.globalAlpha *= rankT(20);
      ctx.fillText("POS", grid.x + grid.w - 6, grid.y + grid.head * 0.4);
      reset();
    }

    // Where the camera looks: Amina's mark slides to its place in the sum
    const step = L.sum.px * 0.86;
    const camX = lerp(L.focus.x, L.sum.x, z);
    const camY = lerp(L.focus.y, L.sum.y + step * 2, z);
    // Columns the ruler has cleared are finished: copy them, and skip their marks
    let cleared = 0;
    if (edge > 0 && p < 4.5) {
      while (cleared < SUBJECTS.length * PARTS && edge >= gridX(0, cleared) + band) cleared++;
      if (cleared) {
        const all = filled ?? buildFilled();
        const x = Math.round((grid.x + grid.nameW) * dpr);
        const w = Math.round(cleared * grid.col * dpr);
        ctx.drawImage(all, x, 0, w, all.height, x / dpr, 0, w / dpr, all.height / dpr);
      }
    }

    if (edge <= 0) drawPile({ x: camX, y: camY }, zoom, crowd, intro, pointer, now, moving);

    if (rest > 0) {
      const numbers = edge > 0 ? typeAtlas ?? buildTypeAtlas() : null;
      for (const m of marks) {
        const focal = isFocal(m);
        if (m.s === AMINA && lit > 0.5) continue;
        if (!focal && edge <= 0) continue; // already in the pile
        if (m.j * PARTS + m.k < cleared) continue;
        const arrive = focal ? clamp((intro * 1.35 - m.order) / 0.35) : 1;
        if (arrive <= 0) continue;

        let x = camX + (m.x - L.focus.x) * zoom;
        let y = camY + (m.y - L.focus.y) * zoom;
        let size = m.size * zoom * (1.5 - 0.5 * arrive);
        let alpha = arrive * (focal ? 1 : crowd);
        if (m.added && !focal) size = Math.max(size, L.markPx) * 1.12;
        if (focal) {
          x = lerp(x, L.sum.x, z);
          y = lerp(y, L.sum.y + step * m.k, z);
          size = lerp(m.size, L.sum.px * 1.15, z);
        }

        let t = 0;
        if (edge > 0) {
          const gx = gridX(m.j, m.k);
          // leave as the ruler passes, land once it has cleared the column
          const from = Math.min(x, gx);
          t = smooth((edge - from) / (gx + band - from) - m.jitter * 0.12, 0, 0.86);
          if (t > 0) {
            const c = smooth(p, 4.5 + m.j * 0.018, 4.85 + m.j * 0.018);
            x = lerp(x, lerp(gx, gridX(m.j, 1), c), t);
            y = lerp(y, rowY(m.s), t) - Math.sin(Math.PI * t) * H * 0.05 * (m.jitter - 0.3);
            size = lerp(size, L.partPx * 1.3, t);
            alpha *= 1 - smooth(c, 0.45, 0.95);
          }
        }
        alpha *= rest;
        if (alpha < 0.01 || x < -size * 2 || x > W + size * 2 || y < -size * 2 || y > H + size * 2) continue;

        const typed = smooth(t, 0.35, 0.85);
        if (typed < 1) {
          const fade = alpha * (1 - typed);
          if (focal && (m.k === 2 || z > 0.05)) {
            ctx.globalAlpha = fade;
            write(String(m.value), x, y, size, 1, m.k === 2 && z < 0.5 ? RED : BLUE, 0, "center");
          } else if (edge <= 0) {
            drawMark(ctx, m, x, y, size, fade, now); // Amina's other two, waiting in the pile
            reset();
          } else if (m.added && x >= edge) {
            stamp(ctx, tags, m.value * handCell.w, 0, handCell, dpr, x, y, size / HAND_PX, fade);
          } else {
            const row = (focal ? 0 : m.hand) * TILTS.length + Math.round(lerp(m.tilt, TILTS.indexOf(0), t));
            stamp(ctx, smallPage(x < edge ? 2 : m.red), m.value * smallCell.w, row * smallCell.h, smallCell, smallCell.scale, x, y, size / smallCell.px, fade);
          }
        }
        if (typed > 0 && numbers) stamp(ctx, numbers, m.value * partCell.w, 0, partCell, dpr, x, y, size / (L.partPx * 1.3), alpha * typed);
      }

      // Totals
      if (p > 4.5) {
        for (let s = 0; s < STUDENTS; s++) {
          if (s === AMINA && lit > 0.5) continue;
          const y = rowY(s);
          for (let j = 0; j < SUBJECTS.length; j++) {
            const c = smooth(p, 4.68 + j * 0.018, 4.9 + j * 0.018);
            if (c > 0 && numbers) stamp(ctx, numbers, CLASS[s].totals[j] * totalCell.w, partCell.h, totalCell, dpr, gridX(j, 1), y, 1.4 - 0.4 * c, c * rest);
          }
        }
      }
      reset();
    }

    const sumFade = 1 - smooth(p, 2.92, 3.12);
    if (p > 1.4 && sumFade > 0) drawSum(p, sumFade);

    // The edge itself: a ruler drawn across the page
    if (edge > 0 && edge < W) {
      ctx.fillStyle = WHITE;
      ctx.fillRect(edge - 2, 0, 4, H);
    }

    // The rest of the class set, drawn ahead of time a card or two a frame
    if (p > 5.3 && moving) buildWall(2);
    if (wallT > 0) {
      buildWall(STUDENTS);
      const w = L.wall.w;
      const h = w * CARD_RATIO;
      for (const st of CLASS) {
        if (st === amina) continue;
        const t = settle(p, 7.32 + st.rank * 0.009, 7.62 + st.rank * 0.009);
        if (t <= 0) continue;
        const at = slot(st.rank);
        ctx.globalAlpha = Math.min(1, t * 2);
        ctx.drawImage(wall!.sheet, Math.round(st.rank * w * dpr), 0, Math.round(w * dpr), Math.round(h * dpr), at.x, at.y + (1 - t) * H * 0.3, w, h);
      }
      reset();
    }

    // Amina's row, which becomes Amina's card
    if (lit > 0) {
      const y = rowY(AMINA);
      const pad = grid.row * 0.24;
      const from = { x: grid.x - 6, y: y - grid.row / 2 - pad, w: grid.w + 8, h: grid.row + pad * 2 };
      const end = slot(amina.rank);
      const to = {
        x: lerp(L.card.x, end.x, wallT), y: lerp(L.card.y, end.y, wallT),
        w: L.card.w * (L.wall.w / L.card.w) ** wallT,
      };
      const box = {
        x: lerp(from.x, to.x, cardT), y: lerp(from.y, to.y, cardT),
        w: lerp(from.w, to.w, cardT), h: lerp(from.h, to.w * CARD_RATIO, cardT),
      };
      ctx.globalAlpha = lit;
      ctx.fillStyle = WHITE;
      ctx.fillRect(box.x, box.y, box.w, box.h);

      const rowText = lit * (1 - smooth(cardT, 0, 0.3));
      if (rowText > 0) {
        ctx.globalAlpha = rowText;
        const px = L.narrow ? 8 : Math.min(13, grid.row * 0.92);
        cardText(ctx, L.narrow ? "Amina" : amina.name, grid.x, y, px, 800, DEEP);
        cardText(ctx, averageOf(amina.sum), grid.x + grid.w - grid.tailW * 0.5, y, px, 800, DEEP, "right");
        ctx.globalAlpha = rowText * rankT(amina.rank);
        cardText(ctx, rightPlace, grid.x + grid.w - 6, y, px, 800, VIOLET, "right");
      }
      const face = smooth(cardT, 0.35, 0.8);
      if (face > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(box.x, box.y, box.w, box.h);
        ctx.clip();
        ctx.globalAlpha = face;
        drawCard(ctx, to.x, to.y, to.w, AMINA, false);
        ctx.restore();
      }
      // The same twelve totals travel from the broadsheet onto the card
      const u = to.w / 100;
      ctx.globalAlpha = lit;
      amina.totals.forEach((total, j) => {
        const t = smooth(cardT, j * 0.025, 0.7 + j * 0.025);
        cardText(
          ctx, String(total),
          lerp(gridX(j, 1), to.x + 74 * u, t), lerp(y, to.y + cardRowY(j) * u, t),
          lerp(L.totalPx * 1.08, 3.8 * u, t), 700, DEEP, "center",
        );
      });
      ctx.globalAlpha = 1 - smooth(p, 7.1, 7.3);
      ring(to.x + 74 * u, to.y + cardRowY(0) * u, 7.2 * u, 3.5 * u, span(p, 6.76, 6.92), Math.max(1.5, 0.55 * u));
      reset();
    }
  }

  /** Turn one finished sum's three marks violet. */
  const added = new Map<number, number>();
  function markAdded(s: number, j: number, now: number) {
    for (let k = 0; k < PARTS; k++) {
      const i = (s * SUBJECTS.length + j) * PARTS + k;
      added.set(i, now);
      const m = marks[i];
      if (!m) continue;
      m.added = now;
      if (!isFocal(m) && landing.indexOf(m) < landed) popping.push(m);
    }
  }

  /** Repaint just the patches where marks are turning violet; the rest of the pile is as it was. */
  function drawPops(p: number, now: number) {
    if (!popping.length) return;
    ctx.save();
    ctx.beginPath();
    for (const m of popping) {
      const r = Math.max(m.size, L.markPx) * 2;
      ctx.rect(m.x - r, m.y - r, r * 2, r * 2);
    }
    ctx.clip();
    draw(p, 1, { x: 0, y: 0, force: 0 }, now, false);
    ctx.restore();
  }

  return { layout, draw, drawPops, markAdded, prepare };
}
