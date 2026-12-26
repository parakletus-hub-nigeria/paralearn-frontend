import type { ReactNode } from "react";
import studentLine from "./sketch/student-line.webp";
import studentShade from "./sketch/student-shade.webp";
import teacherLine from "./sketch/teacher-line.webp";
import teacherShade from "./sketch/teacher-shade.webp";
import { biro } from "./hands";
import type { Rect } from "./useZoom";

/**
 * Two ballpoint drawings, in units of a 1600 × 900 sheet. Each is a pair of
 * transparent ink layers, so the outline can be drawn first and shaded after.
 * `paper` lies under the ink: ruling, and anything that has to stay sharp close up.
 */
export interface Sketch {
  line: string; shade: string;
  /** Where the ink layers sit */
  box: Rect;
  /** What the camera flies into */
  target: Rect;
  paper: ReactNode;
}

const FAR = { x: -4000, y: -4000, width: 9600, height: 9600 };
const PX = 1.5;
const at = (x: number, y: number, art: { width: number; height: number }): Rect => ({ x, y, w: art.width / PX, h: art.height / PX });

/** A student writing the exam, on squared maths paper. */
export const STUDENT: Sketch = {
  line: studentLine.src, shade: studentShade.src,
  box: at(530, 205, studentLine),
  target: { x: 1142, y: 260, w: 395, h: 288 },
  paper: (
    <>
      <defs>
        <pattern id="sv-squares" width="25" height="25" patternUnits="userSpaceOnUse">
          <path d="M25 0H0V25" fill="none" stroke="#dcd8f0" strokeWidth="0.9" />
        </pattern>
      </defs>
      <rect {...FAR} fill="url(#sv-squares)" />
      <g className={biro.className} fill="#2546c8" fontSize="26" transform="rotate(-4 900 330)">
        <text x="906" y="296">2x² − 6x − x + 3 = 0</text>
        <text x="906" y="326">(2x − 1)(x − 3) = 0</text>
      </g>
      <path d="M1117 239H1561V590H1117Z" fill="#fdfcff" />
      <g fill="#1b1430" fontWeight="800">
        <path d="M1142 292H1537" stroke="#1b1430" strokeWidth="1.4" />
        <text x="1156" y="282" fontSize="13">SS 2 Mathematics</text>
        <text x="1523" y="282" fontSize="13" textAnchor="end">24:10</text>
        <text x="1156" y="330" fontSize="23" letterSpacing="-0.7">Solve 2x² − 7x + 3 = 0</text>
        <path d="M1142 350H1537V389H1142Z" fill="#641bc4" />
        <g fontSize="16" fontWeight="600">
          <text x="1156" y="375" fill="#fdfcff">A&#8195;x = 3 or 1/2</text>
          <text x="1156" y="414">B&#8195;x = −3 or −1/2</text>
          <text x="1156" y="453">C&#8195;x = 2 or 3/2</text>
          <text x="1156" y="492">D&#8195;x = 7 or 1/3</text>
        </g>
        <path d="M1142 428H1537M1142 467H1537" stroke="#d5cdea" />
        <path d="M1156 520h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12z" fill="#d9c6f7" />
        <path d="M1275 520h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12zm17 0h12v12h-12z" fill="#ece7f7" />
      </g>
    </>
  ),
};

/** A teacher starting next week's note, on a ruled exercise book page. */
export const TEACHER: Sketch = {
  line: teacherLine.src, shade: teacherShade.src,
  box: at(1044, 38, teacherLine),
  target: { x: 1192, y: 806, w: 178, h: 92 },
  paper: (
    <>
      <defs>
        <pattern id="sv-lines" width="60" height="44" patternUnits="userSpaceOnUse">
          <path d="M0 43.5H60" stroke="#cfd4f2" strokeWidth="1.1" />
        </pattern>
      </defs>
      <rect {...FAR} fill="url(#sv-lines)" />
      <path d="M1180 794L1262 806L1384 722L1520 736L1571 736V900H1140Z" fill="#fdfcff" />
      <path d="M1178 836H1381M1168 858H1380M1160 880H1379" stroke="#cfd4f2" strokeWidth="0.9" />
      <g className={biro.className} fill="#2546c8">
        <text x="1206" y="834" fontSize="27">Simple interest</text>
        <text x="1206" y="857" fontSize="19">JSS 2, week 5</text>
      </g>
    </>
  ),
};
