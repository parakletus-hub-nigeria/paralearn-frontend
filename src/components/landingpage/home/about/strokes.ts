import { TOTALS, seeded } from "../classData";
import { clamp, mix, smooth } from "../followScroll";

/**
 * 540 strokes: one for every total somebody adds by hand for one class in one term. They are only ever
 * straight strokes. Each scene gives every stroke a place, an angle, a length, a width and a colour, and
 * between scenes they turn into the next one, like the hands of 540 clocks.
 */
type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const [BLUE, RED, YELLOW, CREAM, ORANGE, LILAC, SKY, LEAF, LIME, WHITE, PINK] =
  ["#2546c8", "#cf1f30", "#ffd23f", "#fff3c9", "#f28c1f", "#a778e6", "#8fa6f5", "#2fae55", "#a8dc3a", "#fdfcff", "#ff8fa3"].map(hex);
export const GROUNDS = ["#f6f4fc", "#210748", "#c93a10", "#641bc4", "#fdfcff", "#2546c8", "#0b4a20"].map(hex);

export interface Box { x: number; y: number; w: number; h: number }
/** `len` and `wide` are parts of a cell; `turn` is the angle, 0 lying flat. */
interface Stroke { x: number; y: number; turn: number; len: number; wide: number; c: RGB }
interface Ctx { W: number; H: number; cell: number; art: Box; time: number; n: number; r: number }

/** Distance from a point to a segment, and the segment's angle. */
const near = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy));
  return { d: Math.hypot(px - ax - dx * t, py - ay - dy * t), turn: Math.atan2(dy, dx) };
};

type Field = (x: number, y: number, k: Ctx) => Omit<Stroke, "x" | "y">;
const FIELDS: (Field | null)[] = [
  null, // the tallies are laid out on their own
  /** The last week of term: the staff room clock, going round. */
  (x, y, { art, cell, time, r }) => {
    const cx = art.x + art.w / 2, cy = art.y + art.h / 2, R = Math.min(art.w, art.h) * 0.4, dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const hand = (turn: number, long: number) => near(x, y, cx, cy, cx + Math.cos(turn) * R * long, cy + Math.sin(turn) * R * long);
    const big = hand(time * 9 - 1.9, 0.8), small = hand(time * 1.6 - 2.5, 0.5), hit = big.d < small.d ? big : small;
    if (hit.d < cell * 0.6) return { turn: hit.turn, len: 1.2, wide: 0.46, c: YELLOW };
    if (d < R - cell * 0.6) return { turn: a, len: 0.1, wide: 0.1, c: LILAC };
    if (d < R + cell * 0.6) return { turn: a, len: 0.95, wide: 0.34, c: CREAM };
    return { turn: a + Math.PI / 2 + Math.sin(time * 6 - d / cell) * 0.5, len: 0.86, wide: 0.13 + 0.05 * Math.sin(time * 9 - d / cell), c: r < 0.08 ? YELLOW : LILAC };
  },
  /** The weekend: a sun. */
  (x, y, { art, cell, time, n }) => {
    const dx = x - art.x - art.w / 2, dy = y - art.y - art.h * 0.46, d = Math.hypot(dx, dy), R = Math.min(art.w, art.h) * 0.27, a = Math.atan2(dy, dx);
    if (d < R) return { turn: a + Math.PI / 2, len: 1.05, wide: 0.5, c: YELLOW };
    if (d < R + cell * 0.9) return { turn: a, len: 0.12, wide: 0.12, c: YELLOW };
    const ray = Math.cos(a * 12 + time * 1.4) > -0.1;
    return { turn: a, len: ray ? 1.02 : 0.5, wide: ray ? 0.3 : 0.13, c: ray ? (n % 3 ? YELLOW : CREAM) : ORANGE };
  },
  /** A grade is a promise: one big tick. */
  (x, y, { art, cell }) => {
    const s = Math.min(art.w, art.h), ox = art.x + (art.w - s) / 2, oy = art.y + (art.h - s) / 2, at = (v: number, w: number) => [ox + v * s, oy + w * s] as const;
    const a = near(x, y, ...at(0.1, 0.54), ...at(0.36, 0.83)), b = near(x, y, ...at(0.36, 0.83), ...at(0.93, 0.13));
    const hit = a.d < b.d ? a : b;
    return hit.d < Math.max(s * 0.085, cell * 0.72) ? { turn: hit.turn, len: 1.12, wide: 0.46, c: YELLOW } : { turn: -0.9, len: 0.34, wide: 0.1, c: LILAC };
  },
  /** No manual: every stroke in line, and only one thing to press. */
  (x, y, { art, cell }) => {
    const dx = Math.abs(x - art.x - art.w / 2), dy = Math.abs(y - art.y - art.h / 2);
    if (dx < cell * 3.1 && dy < cell * 1.55) {
      const wide = 2 * (1.75 - dy / cell); // each one reaches the edge of the button, so together they make one smooth shape
      return { turn: 0, len: wide + 1.1, wide, c: RED };
    }
    return { turn: 0, len: dx < cell * 5.4 && dy < cell * 2.6 ? 0.1 : 0.82, wide: 0.1, c: BLUE };
  },
  /** Nobody waits to be told: news spreading from one point. */
  (x, y, { art, cell, time }) => {
    const dx = x - art.x - art.w / 2, dy = y - art.y - art.h / 2, d = Math.hypot(dx, dy), ring = 0.5 + 0.5 * Math.cos(d / (cell * 0.92) - time * 7);
    return { turn: Math.atan2(dy, dx) + Math.PI / 2, len: 0.5 + ring * 0.6, wide: 0.08 + ring * 0.34, c: ring > 0.7 ? WHITE : ring > 0.35 ? SKY : LILAC };
  },
  /** Port Harcourt, the Garden City: grass in the wind. */
  (x, y, { H, W, time, n, r }) => {
    const wind = Math.sin(x / W * 5 + y / H * 3 - time * 5) * 0.34, low = y / H;
    if (r < 0.085 && low < 0.9) return { turn: n, len: 0.5, wide: 0.5, c: [YELLOW, PINK, WHITE, ORANGE][n % 4] };
    return { turn: -Math.PI / 2 + wind + (r - 0.5) * 0.7, len: 1 + low * 0.6, wide: 0.13 + low * 0.18, c: r < 0.45 ? LEAF : r < 0.8 ? LIME : SKY };
  },
];
export const SCENES = FIELDS.length;

/** Places for all the strokes on an even grid that leaves the words alone. */
function places(W: number, H: number, top: number, keep: Box, art: Box) {
  let cell = Math.sqrt((W * (H - top)) / TOTALS) * 1.05, out: [number, number][] = [];
  for (; cell > 6; cell *= 0.985) {
    const cols = Math.floor(W / cell) + 1, rows = Math.floor((H - top) / cell) + 1;
    out = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * (W / cols), y = top + (r + 0.5) * ((H - top) / rows);
      if (x + cell * 0.45 < keep.x || x - cell * 0.45 > keep.x + keep.w || y + cell * 0.45 < keep.y || y - cell * 0.45 > keep.y + keep.h) out.push([x, y]);
    }
    if (out.length >= TOTALS) break;
  }
  // the few places too many are given up far from the picture
  const rand = seeded(9), reach = Math.min(art.w, art.h) * 0.5;
  for (let tries = 0; out.length > TOTALS; tries++) {
    const i = Math.floor(rand() * out.length);
    if (tries > 4000 || Math.hypot(out[i][0] - art.x - art.w / 2, out[i][1] - art.y - art.h / 2) > reach) out.splice(i, 1);
  }
  return { out, cell };
}

/** Pair two sets of places so that strokes travel a short way: split both in half by the same direction, over and over. */
function pair(a: number[], A: [number, number][], b: number[], B: [number, number][], to: number[]) {
  if (a.length < 2) { if (a.length) to[a[0]] = b[0]; return; }
  const spread = (i: 0 | 1) => { let lo = Infinity, hi = -Infinity; for (const n of a) { lo = Math.min(lo, A[n][i]); hi = Math.max(hi, A[n][i]); } return hi - lo; };
  const axis = spread(0) > spread(1) ? 0 : 1, half = a.length >> 1;
  const p = [...a].sort((m, n) => A[m][axis] - A[n][axis]), q = [...b].sort((m, n) => B[m][axis] - B[n][axis]);
  pair(p.slice(0, half), A, q.slice(0, half), B, to);
  pair(p.slice(half), A, q.slice(half), B, to);
}

export function createStrokes(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d")!;
  const rand = seeded(540);
  const odd = Array.from({ length: TOTALS }, () => rand());
  let W = 1, H = 1, dpr = 1, tally: Stroke[] = [], tallyCell = 1;
  let spots: [number, number][][] = [], cells: number[] = [], arts: Box[] = [];

  function layTallies(top: number, keep: Box) {
    const groups = TOTALS / 5;
    let gw = Math.sqrt((W * (H - top)) / groups) * 1.1, at: [number, number][] = [];
    for (; gw > 14; gw *= 0.98) {
      const gh = gw * 0.86, cols = Math.floor((W - gw * 0.3) / gw), pad = (W - cols * gw) / 2;
      at = [];
      for (let y = top + gh * 0.16; y + gh * 0.8 < H; y += gh) for (let c = 0; c < cols; c++) {
        const x = pad + c * gw;
        if (x + gw * 0.86 < keep.x || x > keep.x + keep.w || y + gh * 0.76 < keep.y || y > keep.y + keep.h) at.push([x, y]);
      }
      if (at.length >= groups) break;
    }
    tallyCell = gw * 0.62;
    const r = seeded(54);
    tally = at.slice(0, groups).flatMap(([x, y]) => [
      ...[0, 1, 2, 3].map((i): Stroke => ({ x: x + gw * (0.16 + i * 0.17), y: y + gw * 0.33 + (r() - 0.5) * gw * 0.06, turn: -Math.PI / 2 + (r() - 0.5) * 0.16, len: 1, wide: 0.13, c: BLUE })),
      { x: x + gw * 0.41, y: y + gw * 0.33, turn: -0.48 + (r() - 0.5) * 0.1, len: 1.42, wide: 0.13, c: RED } as Stroke,
    ]);
  }

  /** `keep[i]` is the box of words in scene i; `art[i]` is the open space its picture is centred in. */
  function layout(w: number, h: number, top: number, keep: Box[], art: Box[]) {
    W = w; H = h; arts = art;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    layTallies(top, keep[0]);
    spots = [tally.map((s) => [s.x, s.y])];
    cells = [tallyCell];
    const all = tally.map((_, i) => i);
    for (let i = 1; i < SCENES; i++) {
      const { out, cell } = places(W, H, top, keep[i], art[i]);
      const to: number[] = [];
      pair(all, spots[i - 1], all.slice(0, out.length), out, to);
      if (i === 4) {
        // the button sits squarely on the grid
        const cx = art[i].x + art[i].w / 2, cy = art[i].y + art[i].h / 2;
        const [x, y] = out.reduce((best, p) => (Math.hypot(p[0] - cx, p[1] - cy) < Math.hypot(best[0] - cx, best[1] - cy) ? p : best));
        arts = arts.map((b, n) => (n === i ? { ...b, x: x - b.w / 2, y: y - b.h / 2 } : b));
      }
      spots.push(all.map((n) => out[to[n]] ?? out[n % out.length]));
      cells.push(cell);
    }
  }

  const stroke = (i: number, n: number, time: number): Stroke => {
    if (!i) return tally[n];
    const [x, y] = spots[i][n];
    return { x, y, ...FIELDS[i]!(x, y, { W, H, cell: cells[i], art: arts[i], time, n, r: odd[n] }) };
  };

  /** `step` is the scene, with the part between two scenes as a fraction; `mouse` turns the strokes near it. */
  function draw(step: number, time: number, mouse: { x: number; y: number; on: number }) {
    const i = Math.min(SCENES - 2, Math.floor(step)), t = step - i;
    const ground = GROUNDS[i].map((v, k) => Math.round(mix(v, GROUNDS[i + 1][k], smooth(t * 1.6 - 0.3))));
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = `rgb(${ground})`;
    g.fillRect(0, 0, W, H);
    g.lineCap = "round";
    const reach = Math.min(W, H) * 0.24;
    for (let n = 0; n < tally.length; n++) {
      const a = stroke(i, n, time), b = t > 0 ? stroke(i + 1, n, time) : a;
      const k = t <= 0 ? 0 : t >= 1 ? 1 : smooth((t - (a.x / W) * 0.3 - odd[n] * 0.1) / 0.6);
      const x = mix(a.x, b.x, k), y = mix(a.y, b.y, k);
      // a stroke looks the same either way round, so it turns whichever way is shorter, plus one half turn for show
      let d = (b.turn - a.turn) % Math.PI;
      if (d > Math.PI / 2) d -= Math.PI; else if (d < -Math.PI / 2) d += Math.PI;
      let turn = a.turn + (d + (k > 0 ? Math.PI : 0)) * k;
      if (mouse.on > 0) {
        const m = Math.hypot(mouse.x - x, mouse.y - y);
        if (m < reach) {
          let to = (Math.atan2(mouse.y - y, mouse.x - x) - turn) % Math.PI;
          if (to > Math.PI / 2) to -= Math.PI; else if (to < -Math.PI / 2) to += Math.PI;
          turn += to * smooth(1 - m / reach) * mouse.on;
        }
      }
      const cell = mix(cells[i], cells[i + 1], k), wide = Math.max(1.6, mix(a.wide, b.wide, k) * cell), len = Math.max(0.01, mix(a.len, b.len, k) * cell - wide) / 2;
      const c = a.c === b.c ? a.c : a.c.map((v, q) => Math.round(mix(v, b.c[q], k)));
      g.strokeStyle = `rgb(${c})`;
      g.lineWidth = wide;
      g.beginPath();
      g.moveTo(x - Math.cos(turn) * len, y - Math.sin(turn) * len);
      g.lineTo(x + Math.cos(turn) * len, y + Math.sin(turn) * len);
      g.stroke();
    }
  }
  return { layout, draw };
}
