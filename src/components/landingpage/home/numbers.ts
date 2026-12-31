import { CLASS, MARKS, seeded } from "./classData";

/**
 * The class's 1,620 marks, regrouped into pictures. A picture is anything that can be drawn on a small
 * canvas: it is sampled into as many points as there are marks, and each mark flies to its point.
 * `draw` is a pure function of scroll, except while somebody types their school's name.
 */
const PALETTE = ["#641bc4", "#2546c8", "#cf1f30", "#178a3a", "#e2571e", "#eda200", "#1b1430"] as const;
const [VIOLET, BLUE, RED, GREEN, ORANGE, YELLOW, INK] = PALETTE;

type Pen = CanvasRenderingContext2D;
export interface Spot { x: number; y: number; c: number }
interface Area { x: number; y: number; w: number; h: number }

const RES = 3; // sample canvas pixels to the unit; pictures are drawn 100 units square

const poly = (g: Pen, colour: string, ...at: number[]) => {
  g.fillStyle = colour;
  g.beginPath();
  for (let i = 0; i < at.length; i += 2) g.lineTo(at[i], at[i + 1]);
  g.fill();
};
const box = (g: Pen, colour: string, x: number, y: number, w: number, h: number, r = 0) => {
  g.fillStyle = colour;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
const line = (g: Pen, colour: string, width: number, path: string) => {
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.lineCap = g.lineJoin = "round";
  g.stroke(new Path2D(path));
};
const hole = (g: Pen, draw: () => void) => {
  g.globalCompositeOperation = "destination-out";
  draw();
  g.globalCompositeOperation = "source-over";
};

export const PICTURES = {
  /** The assembly bell. */
  portal(g: Pen) {
    line(g, INK, 6, "M42 17a8 8 0 0 1 16 0");
    g.fillStyle = VIOLET;
    g.fill(new Path2D("M50 14C31 14 28 32 26 50C25 60 21 65 17 70H83C79 65 75 60 74 50C72 32 69 14 50 14Z"));
    box(g, ORANGE, 11, 72, 78, 8, 4);
    g.fillStyle = RED;
    g.beginPath(); g.arc(50, 89, 7.5, 0, 7); g.fill();
    line(g, YELLOW, 4.5, "M13 26C6 34 5 44 8 54M87 26C94 34 95 44 92 54");
  },
  /** A pencil, and what it has just written. */
  sabinote(g: Pen) {
    g.save();
    g.translate(31, 73);
    g.rotate(-0.86);
    poly(g, INK, 0, 0, 9, -5, 9, 5);
    poly(g, ORANGE, 9.5, -5.2, 22, -11.5, 22, 11.5, 9.5, 5.2);
    box(g, YELLOW, 23, -11.5, 50, 23);
    hole(g, () => { g.fillRect(23, -4.4, 50, 1.6); g.fillRect(23, 3.2, 50, 1.6); });
    box(g, GREEN, 74.5, -11.5, 6, 23);
    box(g, RED, 82, -11.5, 12, 23, 5);
    g.restore();
    line(g, BLUE, 4.2, "M4 78q6 -13 11 0t10 0M4 95q5 -9 9 0t9 0t9 0t9 0t9 0M58 95q5 -9 9 0t9 0t9 0t8 0");
  },
  /** An exam on a screen, one answer picked. */
  cbt(g: Pen) {
    box(g, INK, 4, 8, 92, 66, 5);
    hole(g, () => g.fillRect(10, 14, 80, 54));
    box(g, VIOLET, 16, 20, 46, 6, 2);
    [BLUE, VIOLET, BLUE, BLUE].forEach((c, i) => {
      const y = 35 + i * 8.6;
      g.fillStyle = i === 1 ? RED : c;
      g.beginPath(); g.arc(19, y, 3.1, 0, 7); g.fill();
      box(g, i === 1 ? RED : c, 26, y - 2.6, [44, 56, 38, 50][i], 5.2, 2);
    });
    poly(g, ORANGE, 40, 76, 60, 76, 63, 88, 37, 88);
    box(g, ORANGE, 25, 89, 50, 6, 3);
  },
  /** A report card with an A on it. */
  results(g: Pen) {
    box(g, VIOLET, 14, 3, 72, 16, 2);
    line(g, INK, 2.4, "M14 21V96H86V21");
    for (let i = 0; i < 4; i++) { box(g, BLUE, 21, 27 + i * 7.5, 26, 3.6, 1); box(g, BLUE, 53, 27 + i * 7.5, 7, 3.6, 1); }
    line(g, GREEN, 5.5, "M66 36L71 43L81 26");
    line(g, RED, 7, "M35 89L50 59L65 89M41 79H59");
    line(g, YELLOW, 3.4, "M22 90H29M71 90H78M71 82H78M22 82H29");
  },
  /** A school on the first day of term. */
  school(g: Pen) {
    poly(g, ORANGE, 26, 40, 50, 18, 74, 40);
    box(g, VIOLET, 30, 42, 40, 40);
    box(g, BLUE, 3, 54, 25.5, 28); box(g, BLUE, 71.5, 54, 25.5, 28);
    poly(g, RED, 1, 52, 6, 45, 28.5, 45, 28.5, 52); poly(g, RED, 71.5, 52, 71.5, 45, 94, 45, 99, 52);
    hole(g, () => {
      for (const x of [7, 17, 75.5, 85.5]) g.fillRect(x, 60, 7, 9);
      for (const x of [35.5, 57.5]) g.fillRect(x, 48, 7, 9);
      g.fillRect(43.5, 62, 13, 20);
    });
    for (const x of [8, 18, 76.5, 86.5]) box(g, YELLOW, x, 61, 5, 7);
    for (const x of [36.5, 58.5]) box(g, YELLOW, x, 49, 5, 7);
    box(g, INK, 44.8, 63.5, 10.4, 18.5);
    line(g, INK, 1.8, "M50 18V2");
    box(g, GREEN, 51.5, 1, 20, 11);
    line(g, GREEN, 6, "M4 88H96");
  },
} satisfies Record<string, (g: Pen) => void>;
export type PictureName = keyof typeof PICTURES;

const rgb = PALETTE.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const nearest = (r: number, g: number, b: number) => {
  let best = 0, least = Infinity;
  rgb.forEach(([R, G, B], i) => { const d = (r - R) ** 2 + (g - G) ** 2 + (b - B) ** 2; if (d < least) { least = d; best = i; } });
  return best;
};

/** Exactly `MARKS` points spread evenly over whatever `paint` draws in a `w` by `h` space, left to right. */
function sample(w: number, h: number, paint: (g: Pen) => void) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * RES);
  c.height = Math.ceil(h * RES);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.scale(RES, RES);
  paint(g);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  let filled = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 128) filled++;
  const rand = seeded(7);
  let cell = Math.sqrt(filled / MARKS) * 1.04;
  let spots: Spot[] = [];
  for (; cell > 0.5; cell *= 0.985) {
    spots = [];
    let row = 0;
    for (let y = cell * 0.4; y < c.height; y += cell * 0.86, row++) {
      for (let x = (row % 2) * cell * 0.58; x < c.width; x += cell * 1.16) {
        const i = (Math.floor(y) * c.width + Math.floor(x)) * 4;
        if (data[i + 3] > 128) spots.push({ x: x / RES, y: y / RES, c: nearest(data[i], data[i + 1], data[i + 2]) });
      }
    }
    if (spots.length >= MARKS) break;
  }
  while (spots.length > MARKS) spots.splice(Math.floor(rand() * spots.length), 1);
  while (spots.length < MARKS) spots.push({ ...(spots[Math.floor(rand() * spots.length)] ?? { x: w / 2, y: h / 2, c: 0 }) });
  spots.sort((a, b) => a.x - b.x);
  return { spots, size: cell / RES };
}

interface Group { x: Float32Array; y: Float32Array; c: Uint8Array; size: number }

export function createNumbers(canvas: HTMLCanvasElement, hand: string, type: string, order: PictureName[]) {
  const ctx = canvas.getContext("2d")!;
  const values = CLASS.flatMap((s) => s.scores.flat()).slice(0, MARKS);
  const rand = seeded(1620);
  const jitter = values.map(() => rand());
  const tilt = values.map(() => (rand() - 0.5) * 0.5);
  const pictures = Object.fromEntries(order.map((k) => [k, sample(100, 100, PICTURES[k])]));
  let W = 1, H = 1, dpr = 1;
  let groups: Group[] = [];
  let area: Area;
  let atlas: HTMLCanvasElement;
  const CELL = { w: 34, h: 26 }; // one number at 22px
  // where every mark was last drawn, so typing can start from there
  const now = { x: new Float32Array(MARKS), y: new Float32Array(MARKS), c: new Uint8Array(MARKS), size: 1 };
  let typed: { from: Group; to: Group; at: number } | null = null;

  function build() {
    atlas = document.createElement("canvas");
    atlas.width = Math.ceil(CELL.w * 61 * dpr);
    atlas.height = Math.ceil(CELL.h * PALETTE.length * dpr);
    const g = atlas.getContext("2d", { willReadFrequently: true })!;
    g.scale(dpr, dpr);
    g.font = `26px ${hand}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    PALETTE.forEach((colour, row) => {
      g.fillStyle = g.strokeStyle = colour;
      g.lineWidth = 1.5; // pressed hard, so the pictures hold together from a distance
      for (let v = 0; v <= 60; v++) {
        g.fillText(String(v), CELL.w * (v + 0.5), CELL.h * (row + 0.5));
        g.strokeText(String(v), CELL.w * (v + 0.5), CELL.h * (row + 0.5));
      }
    });
  }

  const group = ({ spots, size }: { spots: Spot[]; size: number }, at: Area, k: number): Group => ({
    x: Float32Array.from(spots, (s) => at.x + s.x * k), y: Float32Array.from(spots, (s) => at.y + s.y * k), c: Uint8Array.from(spots, (s) => s.c), size: size * k,
  });

  /** `picture` is the square the pictures fill; the loose marks keep off `clear`. */
  function layout(w: number, h: number, picture: Area, clear: Area, top: number) {
    W = w; H = h; area = picture;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    build();
    const loose = sample(W / 10, H / 10, (g) => {
      g.fillRect(0, top / 10, W / 10, (H - top) / 10);
      hole(g, () => g.fillRect(clear.x / 10, clear.y / 10, clear.w / 10, clear.h / 10));
    });
    const r = seeded(3);
    loose.spots.forEach((s) => { s.c = [1, 1, 2, 0][Math.floor(r() * 4)]; s.x += (r() - 0.5) * loose.size * 0.7; s.y += (r() - 0.5) * loose.size * 0.6; });
    groups = [group(loose, { x: 0, y: 0, w: 0, h: 0 }, 10), ...order.map((k) => group(pictures[k], picture, picture.w / 100))];
    typed = null;
  }

  /** Spell a name out in marks, or go back to the picture when it is empty. */
  function spell(name: string, when: number) {
    const from: Group = { x: now.x.slice(), y: now.y.slice(), c: now.c.slice(), size: now.size };
    if (!name) { if (typed) typed = { from, to: groups[groups.length - 1], at: when }; return; }
    const words = name.toUpperCase().split(/\s+/).filter(Boolean);
    const { w, h } = area;
    const g = document.createElement("canvas").getContext("2d")!;
    // the arrangement of lines that lets the letters be largest
    let best = { px: 0, lines: [name] };
    for (let n = 1; n <= Math.min(5, words.length); n++) {
      const goal = name.length / n, lines: string[] = [];
      for (const word of words) {
        const last = lines[lines.length - 1];
        if (last && lines.length <= n && (last + word).length <= goal + word.length / 2 + 1) lines[lines.length - 1] = `${last} ${word}`;
        else lines.push(word);
      }
      g.font = `800 100px ${type}`;
      const px = Math.min(h / (lines.length * 0.92), (w / Math.max(...lines.map((l) => g.measureText(l).width))) * 100, h * 0.6);
      if (px > best.px) best = { px, lines };
    }
    const k = w / 100, px = best.px / k;
    const to = group(sample(100, h / k, (c) => {
      c.font = `800 ${px}px ${type}`;
      c.textBaseline = "middle";
      best.lines.forEach((l, i) => { c.fillStyle = [VIOLET, RED, BLUE, GREEN, ORANGE][i % 5]; c.fillText(l, 0, h / k / 2 + (i - (best.lines.length - 1) / 2) * px * 0.9); });
    }), area, k);
    typed = { from, to, at: when };
  }

  const ease = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * c * (c * (c * 6 - 15) + 10); };

  /** `step` 0 is the loose pile, 1 the first picture, and so on; between whole numbers the marks are in the air. Returns true while typing still moves them. */
  function draw(step: number, when: number) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const i = Math.min(groups.length - 2, Math.floor(step)), t = step - i;
    let a = groups[i], b = groups[i + 1], go = t, spelling = false;
    if (typed && step > groups.length - 1.02) {
      a = typed.from; b = typed.to; go = Math.min(1, (when - typed.at) / 850); spelling = true;
    }
    const swirl = Math.min(W, H) * (spelling ? 0.05 : 0.16);
    const sw = CELL.w * dpr, sh = CELL.h * dpr;
    for (let n = 0; n < MARKS; n++) {
      const late = (n / MARKS) * 0.22 + jitter[n] * 0.18;
      const k = go <= 0 ? 0 : go >= 1 ? 1 : ease((go - late) / 0.6);
      const up = Math.sin(Math.PI * k);
      const x = a.x[n] + (b.x[n] - a.x[n]) * k + up * swirl * (jitter[n] - 0.5);
      const y = a.y[n] + (b.y[n] - a.y[n]) * k - up * swirl * (0.35 + jitter[(n + 7) % MARKS] * 0.6);
      const size = a.size + (b.size - a.size) * k;
      const c = k < 0.5 ? a.c[n] : b.c[n];
      now.x[n] = x; now.y[n] = y; now.c[n] = c; now.size = size;
      const s = (size * 1.72) / CELL.h * dpr, r = tilt[n] + up * (jitter[n] - 0.5) * 3;
      const cos = Math.cos(r) * s, sin = Math.sin(r) * s;
      ctx.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
      ctx.drawImage(atlas, values[n] * sw, c * sh, sw, sh, -CELL.w / 2, -CELL.h / 2, CELL.w, CELL.h);
    }
    return spelling && go < 1;
  }
  return { layout, draw, spell };
}
