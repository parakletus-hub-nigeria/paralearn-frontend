import { clamp, mix, smooth } from "../followScroll";

/**
 * A sheet of paper that folds into a dart. Every crease of a dart runs through the nose, so the sheet is a
 * fan of wedges round one corner, and folding is turning wedges about the lines between them. Seen
 * straight on, each wedge is a flat picture under an affine transform, which is why the visitor's own
 * words can stay on the paper while it folds.
 */
type M3 = number[]; // row by row
const TAU = Math.PI / 180;
const WING = 7, LONG = 1.414; // degrees of keel either side; the sheet is 1 wide and this long
const CREASES = [0, WING, 22.5, 45 - WING, 45, 45 + WING, 67.5, 90 - WING, 90];
/** How many sheets lie under each wedge once everything is folded in. */
const LAYER = [0, 0, 3, 3, 2, 2, 1, 1];

const mul = (a: M3, b: M3): M3 => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]));
function about([x, y, z]: number[], angle: number): M3 {
  const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}
const ray = (deg: number) => [Math.sin(deg * TAU), Math.cos(deg * TAU), 0];
const mirror = (m: M3): M3 => m.map((v, i) => ((i % 3 === 0) !== (i < 3) ? -v : v));

/** The part of the right half of the sheet between two creases. */
function wedge(from: number, to: number): [number, number][] {
  const edge = (deg: number): [number, number] => {
    const [x, y] = ray(deg), k = Math.min(x > 1e-9 ? 0.5 / x : 1e9, y > 1e-9 ? LONG / y : 1e9);
    return [x * k, y * k];
  };
  const corner = Math.atan2(0.5, LONG) / TAU;
  return [[0, 0], edge(from), ...(from < corner && to > corner ? [[0.5, LONG] as [number, number]] : []), edge(to)];
}
const WEDGES = LAYER.map((_, i) => wedge(CREASES[i], CREASES[i + 1]));

export interface Pose { x: number; y: number; size: number; heading: number; roll: number; pitch: number }
/** Five folds, each 0 to 1: two corners, two long edges, then the keel and wings. */
export type Folds = [number, number, number, number, number];

export function drawPlane(g: CanvasRenderingContext2D, paper: HTMLCanvasElement, folds: Folds, pose: Pose, dpr: number) {
  const view = mul(about([0, 0, 1], pose.heading), mul(about([1, 0, 0], pose.pitch), about([0, 1, 0], pose.roll)));
  const faces: { z: number; poly: [number, number][]; m: M3; at: number[] }[] = [];
  for (const side of [1, -1]) {
    const f1 = folds[side > 0 ? 0 : 1], f2 = folds[side > 0 ? 2 : 3], f5 = folds[4];
    const corner = about(ray(45), -Math.PI * smooth(f1)), edge = about(ray(22.5), -Math.PI * smooth(f2));
    const keel = about([0, 1, 0], smooth(f5 * 1.5) * 86 * TAU), wing = about(ray(WING), -smooth(f5 * 1.5 - 0.5) * 80 * TAU);
    WEDGES.forEach((poly, i) => {
      let m: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
      if (i > 3) m = mul(corner, m);
      if (i > 1 && i < 6) m = mul(edge, m);
      // thickness: folded sheets sit just above one another
      const lift = [0, 0, (i > 3 ? Math.min(1, f1 * 3) : 0) * (i > 5 ? 1 : 1 - f2) * 0.003 + (i > 1 && i < 6 ? f2 * LAYER[i] * 0.003 : 0)];
      const outer = i === 1 || i === 2 || i === 5 || i === 6;
      const end = mul(view, outer ? mul(keel, wing) : keel);
      let full = mul(end, m), at = [0, 1, 2].map((r) => end[r * 3 + 2] * lift[2]);
      let shape = poly;
      if (side < 0) {
        // the left half is the right half in a mirror
        const e = mul(view, mirror(outer ? mul(keel, wing) : keel));
        full = mul(e, mirror(m));
        at = [0, 1, 2].map((r) => e[r * 3 + 2] * lift[2]);
        shape = poly.map(([x, y]) => [-x, y]);
      }
      const n = shape.length, cx = shape.reduce((v, p) => v + p[0], 0) / n, cy = shape.reduce((v, p) => v + p[1], 0) / n;
      faces.push({ z: full[6] * cx + full[7] * cy + at[2], poly: shape, m: full, at });
    });
  }
  // turn about the middle of the sheet, not its nose
  const mid = [view[1] * LONG * 0.5, view[4] * LONG * 0.5];
  const k = pose.size, px = paper.width;
  faces.sort((a, b) => a.z - b.z).forEach(({ poly, m, at }) => {
    const e = pose.x + (at[0] - mid[0]) * k, f = pose.y + (at[1] - mid[1]) * k;
    g.setTransform(m[0] * k * dpr, m[3] * k * dpr, m[1] * k * dpr, m[4] * k * dpr, e * dpr, f * dpr);
    const front = m[0] * m[4] - m[1] * m[3] > 0;
    // light comes from above and to the left
    const light = clamp((m[2] * -0.35 + m[5] * -0.5 + m[8] * 0.8) * (front ? 1 : -1) * 0.9 + 0.1);
    g.beginPath();
    poly.forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    if (front) {
      g.save();
      g.clip();
      g.drawImage(paper, -0.5, 0, 1, (paper.height / px));
      g.fillStyle = `rgba(63,14,128,${((1 - light) * 0.34).toFixed(3)})`;
      g.fillRect(-0.5, 0, 1, LONG);
      g.restore();
    } else {
      g.fillStyle = `rgb(${[[63, 138], [14, 66], [128, 236]].map(([lo, hi]) => Math.round(mix(lo, hi, light)))})`;
      g.fill();
    }
    g.strokeStyle = front ? "#641bc4" : "#f6f4fc";
    g.lineWidth = 1.3 / k;
    g.lineJoin = "round";
    g.globalAlpha = front ? mix(0.14, 0.5, folds[4]) : 0.55;
    g.stroke();
    g.globalAlpha = 1;
  });
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/** The visitor's letter on ruled paper, small. */
export function writePaper(paper: HTMLCanvasElement, text: string, hand: string) {
  const W = 500, H = Math.round(W * LONG), g = paper.getContext("2d")!;
  paper.width = W; paper.height = H;
  g.fillStyle = "#fdfcff"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#bcc8ef"; for (let y = 84; y < H; y += 36) g.fillRect(0, y, W, 2.5);
  g.fillStyle = "#e58a94"; g.fillRect(66, 0, 3.5, H);
  g.fillStyle = "#2546c8"; g.font = `38px ${hand}`; g.textBaseline = "alphabetic";
  let y = 78;
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      if (line && g.measureText(`${line} ${word}`).width > W - 100) { g.fillText(line, 82, y); y += 36; line = word; }
      else line = line ? `${line} ${word}` : word;
    }
    g.fillText(line, 82, y); y += 36;
    if (y > H) return;
  }
}
