import { seeded } from "../classData";

/**
 * An exam answer sheet the size of the screen. Every picture on the page is made by shading its bubbles:
 * the picture is drawn small, each bubble takes the tone underneath it, and going from one picture to the
 * next rubs some bubbles out and shades others in.
 */
type Pen = CanvasRenderingContext2D;
export interface Area { x: number; y: number; w: number; h: number }
/** Draws in a space 100 units high and `w` wide. `t` runs 0 to 1 while the visitor scrolls through the scene. */
type Paint = (g: Pen, w: number, t: number) => void;

const LEAD = "#2b2733", LAMP = "#f2ab00", VIOLET = "#641bc4", RED = "#d3122e";
const PENS = [LEAD, LAMP, VIOLET, RED];
/** The same pencils when the only light in the room is the screen. */
const AT_NIGHT = ["#ffe6ea", "#ffc83d", "#b78cff", "#ff5d73"];
export const SHEET = "#ffe9ec", NIGHT = "#1c0f24";
const PRINT = "#ee6f8b", NIGHT_PRINT = "#4a2a4c";
const LEVELS = 5;

const path = (g: Pen, d: string, fill?: string, line?: string, width = 1) => {
  const p = new Path2D(d);
  g.lineCap = g.lineJoin = "round";
  if (fill) { g.fillStyle = fill; g.fill(p); }
  if (line) { g.strokeStyle = line; g.lineWidth = width; g.stroke(p); }
};
const box = (g: Pen, c: string, x: number, y: number, w: number, h: number, r = 0) => {
  g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
};
const dot = (g: Pen, c: string, x: number, y: number, r: number) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const soft = (g: Pen, a: number, draw: () => void) => { g.globalAlpha = a; draw(); g.globalAlpha = 1; };
const cut = (g: Pen, draw: () => void) => { g.globalCompositeOperation = "destination-out"; draw(); g.globalCompositeOperation = "source-over"; };
const clamp = (v: number) => Math.min(1, Math.max(0, v));

let family = "sans-serif";
const word = (g: Pen, c: string, text: string, x: number, y: number, size: number, width: number) => {
  g.font = `800 ${size}px ${family}`;
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  const wide = g.measureText(text).width;
  g.save();
  g.translate(x, y);
  g.scale(Math.min(1.25, width / wide), 1);
  g.fillStyle = c; g.strokeStyle = c; g.lineWidth = size * 0.035; g.lineJoin = "round";
  g.fillText(text, 0, 0); g.strokeText(text, 0, 0);
  g.restore();
};

const CANDIDATES = 40, LEAVER = 21;
const pace = (() => { const r = seeded(8842); return Array.from({ length: CANDIDATES }, () => 0.45 + r() * 0.5); })();

export const SCENES = {
  /** The hall's light bulb, on. */
  bulb(g, w) {
    g.translate(w / 2, 0);
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (0.86 + i * 0.128), c = Math.cos(a), s = Math.sin(a), long = i % 2 ? 11 : 16;
      path(g, `M${c * 36} ${46 + s * 36}L${c * (36 + long)} ${46 + s * (36 + long)}`, undefined, LAMP, 3.6);
    }
    path(g, "M0 18C-17 18 -28 30 -28 45C-28 57 -20 62 -15 69C-13 72 -13 75 -13 78H13C13 75 13 72 15 69C20 62 28 57 28 45C28 30 17 18 0 18Z", LAMP);
    cut(g, () => soft(g, 0.6, () => path(g, "M-19 45C-19 36 -13 29 -5 27", undefined, "#000", 4.4)));
    path(g, "M-6 77V60L-10 48L-3 53L0 47L3 53L10 48L6 60V77", undefined, LEAD, 2.5);
    box(g, LEAD, -13.5, 80, 27, 4, 1.6); box(g, LEAD, -13.5, 86, 27, 4, 1.6); box(g, LEAD, -9, 92, 18, 5, 2);
  },
  /** A laptop on battery, the exam still open. */
  laptop(g, w, t) {
    g.translate(w / 2 - 65, 0);
    soft(g, 0.34, () => path(g, "M8 3H122L133 84H-3Z", LAMP));
    cut(g, () => box(g, "#000", 13, 9, 104, 70, 5));
    path(g, "M17 13H113V75H17Z", undefined, LEAD, 3.6);
    box(g, LEAD, 26, 21, 50, 5.5, 1);
    path(g, "M91 20.5H103V27H91Z", undefined, LEAD, 1.7); box(g, LAMP, 92, 21.5, 7, 4.5);
    const picked = Math.min(3, Math.floor(t * 4));
    [58, 40, 64, 48].forEach((long, i) => {
      const y = 36 + i * 9.6;
      dot(g, i === picked ? LAMP : LEAD, 30, y, 3.5);
      if (i !== picked) cut(g, () => dot(g, "#000", 30, y, 1.7));
      soft(g, i === picked ? 1 : 0.6, () => box(g, i === picked ? LAMP : LEAD, 39, y - 2.4, long, 4.8, 1));
    });
    path(g, "M1 84H129L122 93H8Z", LEAD);
  },
  /** The signal going, and the answers carrying on underneath. */
  network(g, w, t) {
    g.translate(w / 2, 0);
    const lost = clamp((t - 0.06) / 0.36);
    [44, 31, 18].forEach((r, i) => {
      const gone = clamp(lost * 3 - i);
      soft(g, 1 - gone * 0.8, () => { g.beginPath(); g.arc(0, 56, r, -Math.PI * 0.76, -Math.PI * 0.24); g.strokeStyle = LEAD; g.lineWidth = 7.4; g.lineCap = "butt"; g.stroke(); });
    });
    dot(g, LEAD, 0, 55, 6);
    if (lost > 0.9) path(g, "M25 40L43 58M43 40L25 58", undefined, RED, 6);
    const done = 2 + Math.round(t * 8);
    for (let i = 0; i < 10; i++) {
      const x = -49 + (i % 5) * 20, y = 70 + Math.floor(i / 5) * 15;
      if (i < done) box(g, VIOLET, x, y, 18, 11.5, 5.7);
      else path(g, `M${x + 5} ${y + 1}h8a4.7 4.7 0 0 1 0 9.5h-8a4.7 4.7 0 0 1 0 -9.5`, undefined, LEAD, 1.6);
    }
  },
  /** Three times out of the exam, and the paper locks. */
  lock(g, w, t) {
    g.translate(w / 2, 0);
    const shut = clamp((t - 0.55) / 0.16), out = Math.floor(clamp(t / 0.5) * 3.001);
    const up = (1 - shut) * 13;
    path(g, `M-18 ${51 + (shut < 1 ? -up : 0)}V${35 - up}a18 18 0 0 1 36 0V51`, undefined, LEAD, 8.4);
    box(g, shut === 1 ? RED : LEAD, -31, 47, 62, 49, 6);
    cut(g, () => { dot(g, "#000", 0, 66, 6.4); path(g, "M-3 67H3L5.5 83H-5.5Z", "#000"); });
    for (let i = 0; i < 3; i++) soft(g, i < out ? 1 : 0.3, () => path(g, `M${38 + i * 9} 24L${36 + i * 9} 46`, undefined, i < out ? RED : LEAD, 4.4));
  },
  /** The score, counted up as it is marked. */
  score(g, w, t) {
    const got = Math.round(clamp(t / 0.62) * 33), done = got === 33;
    word(g, LEAD, String(got), w * 0.29, 80, 98, w * (got > 9 ? 0.5 : 0.24));
    soft(g, 0.55, () => word(g, LEAD, "/40", w * 0.78, 80, 62, w * 0.36));
    if (done) path(g, `M${w * 0.63} 14L${w * 0.68} 25L${w * 0.8} 3`, undefined, RED, 6.5);
  },
  /** Forty candidates in their seats, seen by the invigilator. */
  hall(g, w, t) {
    const cols = w > 84 ? 8 : 5, rows = CANDIDATES / cols, dx = w / cols, dy = 100 / rows, s = Math.min(dx / 13.4, dy / 17);
    for (let i = 0; i < CANDIDATES; i++) {
      const done = t / pace[i], out = i === LEAVER && t > 0.45;
      g.save();
      g.translate((i % cols + 0.5) * dx, (Math.floor(i / cols) + 0.5) * dy);
      g.scale(s, s);
      const c = out ? RED : done >= 1 ? VIOLET : LEAD;
      soft(g, done >= 1 || out ? 1 : 0.22 + done * 0.6, () => { dot(g, c, 0, -3.6, 3.3); path(g, "M-5.8 7.6V5.4C-5.8 2.4 -4 1.2 -1.6 1.2H1.6C4 1.2 5.8 2.4 5.8 5.4V7.6Z", c); });
      g.restore();
    }
  },
} satisfies Record<string, Paint>;
export type SceneName = keyof typeof SCENES;

interface Shading { tone: Float32Array; pen: Uint8Array }

export function createSheet(canvas: HTMLCanvasElement, type: string, order: readonly SceneName[], nights: readonly SceneName[]) {
  const g = canvas.getContext("2d")!;
  const small = document.createElement("canvas");
  const sg = small.getContext("2d", { willReadFrequently: true })!;
  const FINE = 3; // samples across one bubble
  const rgb = PENS.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  family = type;

  let W = 1, H = 1, cw = 16, ch = 13, cols = 1, rows = 1, areas: Area[] = [];
  let blank: HTMLCanvasElement[] = [], marks: HTMLCanvasElement[] = [];
  let turn = new Float32Array(0), touched = new Float32Array(0);
  let kept = new Map<string, Shading>();
  let codeFrom: Shading | null = null, codeTo: Shading | null = null, codeAt = 0, code = "";
  let lastTouch = 0;

  const bubble = (p: Pen, x: number, y: number) => { p.beginPath(); p.roundRect(x + cw * 0.09, y + ch * 0.13, cw * 0.82, ch * 0.74, ch * 0.37); };
  const surface = (w: number, h: number, dpr: number) => {
    const c = document.createElement("canvas");
    c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
    const p = c.getContext("2d")!;
    p.scale(dpr, dpr);
    return [c, p] as const;
  };

  function layout(w: number, h: number, pictures: Area[]) {
    W = w; H = h; areas = pictures;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    cw = Math.max(9.4, Math.min(26, W / 90)); ch = cw * 0.84;
    cols = Math.ceil(W / cw); rows = Math.ceil(H / ch);
    small.width = cols * FINE; small.height = rows * FINE;
    kept = new Map(); codeFrom = codeTo = null;
    touched = new Float32Array(cols * rows);
    const rand = seeded(40);
    // Shaded roughly top to bottom, the way a hand works down a page
    turn = Float32Array.from({ length: cols * rows }, (_, i) => ((Math.floor(i / cols) / rows) * 0.66 + ((i % cols) / cols) * 0.12 + rand() * 0.22));

    blank = [[SHEET, PRINT], [NIGHT, NIGHT_PRINT]].map(([paper, ink]) => {
      const [c, p] = surface(W, H, dpr);
      p.fillStyle = paper; p.fillRect(0, 0, W, H);
      p.strokeStyle = p.fillStyle = ink;
      p.lineWidth = Math.max(0.7, cw * 0.055);
      p.font = `700 ${ch * 0.56}px ${type}`; p.textAlign = "center"; p.textBaseline = "middle";
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        bubble(p, x * cw, y * ch); p.stroke();
        p.fillText("ABCDE"[x % 5], (x + 0.5) * cw, (y + 0.53) * ch);
      }
      return c;
    });
    // One bubble shaded by each pencil, from a light touch to solid
    marks = [...PENS, ...AT_NIGHT].map((colour) => {
      const [c, p] = surface(cw * LEVELS * 2, ch * 1.3, dpr);
      p.strokeStyle = p.fillStyle = colour; p.lineCap = "round";
      for (let k = 0; k < LEVELS * 2; k++) {
        const level = (Math.floor(k / 2) + 1) / LEVELS;
        p.save();
        p.translate(k * cw, ch * 0.15);
        p.beginPath(); p.rect(0, -ch * 0.15, cw, ch * 1.3); p.clip();
        if (level > 0.7) { p.globalAlpha = level === 1 ? 0.93 : 0.62; bubble(p, 0, 0); p.fill(); }
        p.globalAlpha = 0.5 + level * 0.45;
        p.lineWidth = ch * (0.09 + level * 0.1);
        p.beginPath();
        const strokes = 3 + Math.round(level * 5);
        for (let s = 0; s <= strokes; s++) {
          const x = cw * (0.12 + (s / strokes) * 0.72), lean = cw * 0.1, jig = (rand() - 0.5) * ch * 0.16;
          p.moveTo(x - lean, ch * 0.84 + jig); p.lineTo(x + lean, ch * 0.16 + jig);
        }
        p.stroke();
        p.restore();
      }
      return c;
    });
  }

  function shade(area: Area, paint: (g: Pen, w: number) => void): Shading {
    sg.setTransform(1, 0, 0, 1, 0, 0);
    sg.clearRect(0, 0, small.width, small.height);
    const sx = FINE / cw, sy = FINE / ch, u = area.h / 100;
    sg.setTransform(u * sx, 0, 0, u * sy, area.x * sx, area.y * sy);
    sg.save(); paint(sg, area.w / u); sg.restore();
    const { data } = sg.getImageData(0, 0, small.width, small.height);
    const tone = new Float32Array(cols * rows), pen = new Uint8Array(cols * rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      // The pencil covering most of the bubble wins; mixing them would invent a colour between the two
      let a = 0;
      const share = [0, 0, 0, 0];
      for (let v = 0; v < FINE; v++) for (let u2 = 0; u2 < FINE; u2++) {
        const i = ((y * FINE + v) * small.width + x * FINE + u2) * 4, k = data[i + 3];
        if (k < 24) continue;
        a += k;
        let near = 0, least = Infinity;
        rgb.forEach(([R, G, B], n) => { const d = (data[i] - R) ** 2 + (data[i + 1] - G) ** 2 + (data[i + 2] - B) ** 2; if (d < least) { least = d; near = n; } });
        share[near] += k;
      }
      if (a < 180) continue;
      // Edges between yellow and grey can pass for red; only a real run of red counts
      if (share[3] < a * 0.6) share[3] = 0;
      pen[y * cols + x] = share.indexOf(Math.max(...share));
      tone[y * cols + x] = a / (255 * FINE * FINE);
    }
    return { tone, pen };
  }

  const MOVES: readonly SceneName[] = ["laptop", "network", "lock", "score", "hall"];
  function picture(i: number, t: number) {
    const name = order[i], moment = MOVES.includes(name) ? Math.round(clamp(t) * 60) / 60 : 0, key = `${name}${moment}`;
    let got = kept.get(key);
    if (!got) {
      if (kept.size > 90) kept.clear();
      kept.set(key, (got = shade(areas[i], (p, w) => (SCENES[name] as Paint)(p, w, moment))));
    }
    return got;
  }

  /** Shades the exam code across the sheet in place of the first picture. */
  function spell(text: string, now: number, still: boolean) {
    if (text === code) return;
    const before = codeTo ?? picture(0, 0);
    code = text;
    codeFrom = before;
    if (text) {
      const parts = text.split(/[^A-Z0-9]+/).filter(Boolean);
      const lines = parts.length > 1 ? parts.slice(0, 3) : text.length > 5 ? [text.slice(0, Math.ceil(text.length / 2)), text.slice(Math.ceil(text.length / 2))] : [text];
      codeTo = shade(areas[0], (p, w) => {
        const each = Math.min(46, 94 / lines.length), top = 50 - (each * lines.length) / 2;
        lines.forEach((l, i) => word(p, i % 2 ? VIOLET : LEAD, l.slice(0, 8), w / 2, top + each * (i + 0.88), each * 1.12, w * 0.96));
      });
    } else codeTo = picture(0, 0);
    codeAt = still ? now - 9999 : now;
  }

  const EMPTY = 0.04;
  function mark(i: number, tone: number, pen: number, night: number) {
    if (tone < EMPTY) return;
    const level = Math.min(LEVELS, Math.max(1, Math.ceil(tone * LEVELS - 0.15)));
    const src = marks[pen + night * PENS.length], k = (level - 1) * 2 + ((i * 7) % 3 ? 0 : 1);
    const sw = src.width / (LEVELS * 2);
    g.drawImage(src, k * sw, 0, sw, src.height, (i % cols) * cw, Math.floor(i / cols) * ch - ch * 0.15, cw, ch * 1.3);
  }

  /**
   * `at` counts scenes: 1.4 is 40% of the way from the second picture to the third. `t` is how far the
   * visitor is through the scene they are in. Returns true while something is moving by the clock.
   */
  function draw(at: number, t: number, now: number) {
    const i = Math.min(order.length - 1, Math.floor(at)), f = i === order.length - 1 ? 0 : at - i;
    const dark = (n: number) => nights.includes(order[n]);
    // The light goes in one flicker; it comes back the same way
    const night = Number(f > 0.1 && dark(i) !== dark(Math.min(order.length - 1, i + 1)) ? (f > 0.15 && f < 0.2 ? dark(i) : dark(i + 1)) : dark(i));
    g.drawImage(blank[night], 0, 0, W, H);

    const spelt = i === 0 ? clamp((now - codeAt) / 620) : 1;
    let a = picture(i, i ? t : 0);
    if (i === 0 && codeTo) a = codeTo;
    const from = i === 0 && codeFrom && spelt < 1 ? codeFrom : null;
    const b = f > 0 ? picture(i + 1, 0) : null;
    const lampOut = i === 0 && night === 1;

    const cool = lastTouch ? now - lastTouch : 0;
    for (let n = 0; n < turn.length; n++) {
      let tone = a.tone[n], pen = a.pen[n];
      if (from) {
        const s = clamp((spelt * 1.2 - turn[n]) / 0.2);
        if (s < 0.5) { tone = from.tone[n] * (1 - s * 2); pen = from.pen[n]; } else tone *= s * 2 - 1;
      }
      if (lampOut && pen === 1) tone = 0;
      if (b) {
        const s = clamp((f * 1.16 - turn[n]) / 0.16);
        if (tone >= EMPTY && b.tone[n] >= EMPTY && pen === b.pen[n]) tone += (b.tone[n] - tone) * s;
        else if (s < 0.5) tone *= 1 - s * 2;
        else { tone = b.tone[n] * (s * 2 - 1); pen = b.pen[n]; }
      }
      mark(n, tone, pen, night);
      if (touched[n] > 0) {
        const left = touched[n] - now;
        if (left <= 0) touched[n] = 0;
        else if (tone < EMPTY) mark(n, clamp(left / 700), 0, night);
      }
    }
    return Boolean(from) || cool > 0 && cool < 2600;
  }

  /** The visitor's own pencil: shades the bubble under the pointer for a couple of seconds. */
  function touch(x: number, y: number, now: number) {
    const c = Math.floor(x / cw), r = Math.floor(y / ch);
    if (c < 0 || r < 0 || c >= cols || r >= rows) return;
    touched[r * cols + c] = now + 2400;
    lastTouch = now;
  }

  return { layout, draw, spell, touch };
}
