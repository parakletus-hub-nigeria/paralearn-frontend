"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AMINA, CLASS, MARKS, SLIP, STUDENTS, SUBJECTS, aminaPosition, averageOf, gradeOf, ordinal } from "./classData";
import { biro, marker } from "./hands";
import { between, clamp01, glide, place, shot, useZoom, type Rect } from "./useZoom";

/** One report card, and the wall of all of them, in the same units. */
const CARD = { w: 620, h: 850 };
const GAP = 64;
const COLS = 9;
const HOME = 22; // Amina's place in the middle of the wall
const spot = (i: number) => ({ x: ((i % COLS) - (HOME % COLS)) * (CARD.w + GAP), y: (Math.floor(i / COLS) - Math.floor(HOME / COLS)) * (CARD.h + GAP) });
const OTHERS = CLASS.filter((_, i) => i !== AMINA).map((s, i) => ({ ...s, i, ...spot(i < HOME ? i : i + 1) }));

const amina = CLASS[AMINA];
const right = amina.totals[0];
const wrongSum = amina.sum - right + SLIP;
const was = ordinal(amina.rank + 1);
const now = ordinal(aminaPosition(SLIP));

const ROW = 38;
const rowY = (i: number) => 214 + i * ROW;
const FIXED = 6; // the row with a crossed-out exam score
const COL = [340, 398, 456, 520, 572];

const STOPS: { title: string; text: string; look: Rect }[] = [
  { title: `${right} was copied as ${SLIP}.`, text: `${amina.scores[0].join(", ").replace(/, (\d+)$/, " and $1")} make ${right}. Late at night, the digits swapped, and an A became an F.`, look: { x: 4, y: 116, w: 612, h: 250 } },
  { title: `So Amina fell from ${was} to ${now}.`, text: `One wrong total also changes the average, and ${aminaPosition(SLIP) - amina.rank - 1} classmates who scored less are now above Amina.`, look: { x: 10, y: 440, w: 600, h: 410 } },
  { title: "And the comment never got written.", text: "It was one line on one card. There were still others to finish.", look: { x: 10, y: 470, w: 600, h: 380 } },
  { title: `Now do all ${STUDENTS}.`, text: `${MARKS.toLocaleString("en")} scores to copy and add up for one class, with a red pen and a calculator.`, look: { x: 0, y: 0, w: 0, h: 0 } },
  { title: "Or open the score sheet.", text: `ParaLearn Results reads the Excel file and makes all ${STUDENTS} cards. It works out the totals, grades and positions, and fills in any comment left blank.`, look: { x: 0, y: 0, w: 0, h: 0 } },
  { title: `${right}, and ${was}.`, text: "The same scores, on the card Amina should have taken home.", look: { x: 0, y: 0, w: CARD.w, h: CARD.h } },
];
const WALL: Rect = { ...spot(0), w: COLS * CARD.w + (COLS - 1) * GAP, h: 5 * CARD.h + 4 * GAP };
const PRINTED = 5; // the step at which the wall is printed
const EACH = 1.25; // screens per stop
const HOLD = 0.42; // share of that spent standing still

/** A line gone round something with a red pen, a little past where it started. */
const ring = (x: number, y: number, rx: number, ry: number) =>
  `M${x - rx * 0.7} ${y - ry * 0.8}C${x - rx * 0.1} ${y - ry * 1.35} ${x + rx * 1.1} ${y - ry * 1.1} ${x + rx} ${y + ry * 0.05}C${x + rx * 0.9} ${y + ry * 1.2} ${x - rx * 0.9} ${y + ry * 1.3} ${x - rx} ${y + ry * 0.1}C${x - rx * 1.05} ${y - ry * 0.7} ${x - rx * 0.3} ${y - ry * 1.15} ${x + rx * 0.35} ${y - ry * 1.02}`;
const Ring = ({ step, d }: { step: number; d: string }) => <path className="rs-ring" data-step={step} pathLength={1} d={d} />;

/** Amina's card. `print` is how ParaLearn Results makes it; otherwise it is filled in by hand. */
function Card({ print }: { print?: boolean }) {
  const totals = print ? amina.totals : [SLIP, ...amina.totals.slice(1)];
  const sum = print ? amina.sum : wrongSum;
  const hand = print ? undefined : biro.className;
  const size = print ? 18 : 31;
  return (
    <>
      <rect width={CARD.w} height={CARD.h} fill="#fdfcff" />
      {print && <rect width={CARD.w} height="12" fill="#210748" />}
      <g fill="#1b1430">
        <text x="28" y="56" fontSize="25" fontWeight="800" letterSpacing="-0.8">Oakfield Model College</text>
        <text x="592" y="55" fontSize="16" fontWeight="700" textAnchor="end">First term report</text>
        <g fontSize="14" fontWeight="600">
          <text x="28" y="108">Name</text><text x="430" y="108">Class</text>
          <text x="28" y="166">Subject</text>
          {["1st CA", "2nd CA", "Exam", "Total", "Grade"].map((h, i) => <text key={h} x={COL[i]} y="166" textAnchor="middle">{h}</text>)}
          <text x="28" y="705">Average</text><text x="330" y="705">Position in class</text>
          <text x="28" y="775">Class teacher’s comment</text>
        </g>
        {SUBJECTS.map(([name], i) => <text key={name} x="28" y={rowY(i)} fontSize="17" fontWeight="600">{name}</text>)}
      </g>
      <path d="M28 178H592M28 662H592" stroke="#1b1430" strokeWidth="2" />
      <path d={`${SUBJECTS.slice(1).map((_, i) => `M28 ${rowY(i) + 12}H592`).join("")}M80 118H400M480 118H592M96 716H290M460 716H592M28 822H592`} stroke="#d5cdea" strokeWidth="1.2" />

      <g className={hand} fill={print ? "#1b1430" : "#2546c8"} fontSize={size} fontWeight={print ? 700 : 400}>
        <text x="90" y="109">{amina.name}</text><text x="486" y="109">JSS 2A</text>
        {totals.map((total, i) => [...amina.scores[i], total, gradeOf(total)].map((v, j) => (
          <text key={`${i}-${j}`} x={COL[j] + (!print && i === FIXED && j === 2 ? 14 : 0)} y={rowY(i) + (print ? 0 : 3)} textAnchor="middle" fill={print && j < 3 ? "#524a6b" : undefined}>{v}</text>
        )))}
        <text x="104" y="708" fontSize={print ? 24 : 40}>{averageOf(sum)}</text>
        <text x="470" y="708" fontSize={print ? 24 : 40}>{print ? was : now}</text>
        {print && <text x="28" y="808" fontWeight="600">A very good result. Aim even higher next term.</text>}
      </g>
      {/* A score crossed out and written again */}
      {!print && (
        <g className={biro.className} fill="#2546c8">
          <text x={COL[2] - 16} y={rowY(FIXED) + 3} fontSize="31" textAnchor="middle">47</text>
          <path d={`M${COL[2] - 30} ${rowY(FIXED) - 12}l28 12m-29 0l27 -11`} stroke="#2546c8" strokeWidth="2.4" fill="none" />
        </g>
      )}
      {!print && (
        <g className="rs-red">
          <Ring step={1} d={ring(COL[3] + 26, rowY(0) - 6, 58, 24)} />
          <Ring step={2} d={ring(497, 698, 46, 27)} />
          <Ring step={3} d={ring(310, 804, 286, 23)} />
          <g className={marker.className} fontSize="36" fill="#cf1f30">
            <text data-step="1" x={COL[3] - 2} y={rowY(0) - 66}>{right}!</text>
            <text data-step="2" x="582" y="706" fontSize="30" textAnchor="middle">{was}?</text>
            <text data-step="3" x="310" y="814" fontSize="30" textAnchor="middle">Nothing here</text>
          </g>
        </g>
      )}
    </>
  );
}

/** Squiggles for numbers too far away to read: one stroke across each row, broken into marks. */
const scrawl = (seed: number) => SUBJECTS.map((_, r) => `M${COL[0] - 12} ${rowY(r) - 8 + ((seed * 7 + r * 5) % 5)}${COL.map((_, c) => `l12 ${-7 + ((seed + r + c * 3) % 5) * 3}l12 ${6 - ((seed + r * 2 + c) % 4) * 3}m34 0`).join("")}`).join("");

/** Everyone else's card, only ever seen from across the room. */
function FarCard({ s, print }: { s: (typeof OTHERS)[number]; print?: boolean }) {
  return (
    <>
      <use href={print ? "#rs-print" : "#rs-blank"} />
      <g className={print ? undefined : biro.className} fill={print ? "#1b1430" : "#2546c8"} fontWeight={print ? 700 : 400}>
        <text x="90" y="110" fontSize={print ? 26 : 42}>{s.name}</text>
        <text x="470" y="712" fontSize={print ? 34 : 54}>{ordinal(s.rank + 1)}</text>
      </g>
      {!print && <use href={`#rs-ink-${s.i % 3}`} />}
      {!print && s.i % 5 === 2 && <path d={ring(COL[3], rowY((s.i * 3) % 12) - 6, 50, 26)} fill="none" stroke="#cf1f30" strokeWidth="7" />}
    </>
  );
}

// Built once, so moving from step to step never touches the cards themselves
const SHAPES = (
            <defs>
              <g id="rs-blank">
                <rect width={CARD.w} height={CARD.h} fill="#fdfcff" />
                <path d="M28 46H320M28 160H592" stroke="#1b1430" strokeWidth="14" />
                <path d={SUBJECTS.map((_, i) => `M28 ${rowY(i) - 6}h${120 + ((i * 47) % 90)}`).join("")} stroke="#a9a1c0" strokeWidth="9" />
              </g>
              <g id="rs-print">
                <rect width={CARD.w} height={CARD.h} fill="#fdfcff" />
                <path d="M0 14H620" stroke="#210748" strokeWidth="28" />
                <path d="M28 62H320M28 160H592" stroke="#1b1430" strokeWidth="14" />
                <path d={SUBJECTS.map((_, i) => `M28 ${rowY(i) - 6}h${120 + ((i * 47) % 90)}${COL.map((x) => `M${x - 12} ${rowY(i) - 6}h24`).join("")}`).join("")} stroke="#6d6487" strokeWidth="11" />
                <path d="M28 700h180M28 800h440" stroke="#6d6487" strokeWidth="11" />
              </g>
              {[0, 1, 2].map((n) => <path key={n} id={`rs-ink-${n}`} d={`${scrawl(n)}M100 704q14 -26 24 0t24 -4t22 2M34 806q20 -24 34 0t30 -6t44 4t30 -6t${40 + n * 40} 6`} fill="none" stroke="#2546c8" strokeWidth="5" strokeLinecap="round" />)}
            </defs>
);
const CLASSMATES = OTHERS.map((s) => (
                  <g key={s.name} transform={`translate(${s.x} ${s.y})`} style={{ "--i": s.i } as CSSProperties}>
                    <g className="rs-hand"><FarCard s={s} /></g>
                    <g className="rs-print"><FarCard s={s} print /></g>
                  </g>
                ));
const AMINAS = (
  <>
                <g className="rs-hand"><Card /></g>
                <g className="rs-print"><Card print /></g>
  </>
);

/** One report card, filled in by hand, gone over with a red pen; then the class; then the class printed. */
export default function ResultsStory({ children }: { children: ReactNode }) {
  const camera = useRef<SVGGElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [live, setLive] = useState(false);

  const root = useZoom<HTMLElement>((p, el, still) => {
    const { clientWidth: W, clientHeight: H } = room.current!;
    const nav = document.querySelector<HTMLElement>("[data-pl-nav]");
    const top = nav?.offsetHeight ?? 76;
    const narrow = W < 820 || W / H < 1.05;
    const text = front.current!.firstElementChild!.getBoundingClientRect().height;
    // The card starts beside the headline, cut off by the bottom of the screen on a phone
    const first: Rect = narrow ? { x: W * 0.06, y: top + text + 44, w: W * 0.88, h: W * 0.88 * (CARD.h / CARD.w) } : { x: W * 0.52, y: top + 28, w: W * 0.46, h: H - top - 56 };
    const beside: Rect = narrow ? { x: 12, y: H * 0.36, w: W - 24, h: H * 0.6 } : { x: W * 0.37, y: 24, w: W * 0.61, h: H - 48 };
    const shots = [shot({ x: 0, y: 0, ...CARD }, first), ...STOPS.map((s) => shot(s.look.w ? s.look : WALL, beside))];

    const along = still ? 0 : Math.min(STOPS.length, p / EACH);
    const i = Math.min(STOPS.length - 1, Math.floor(along));
    const f = glide((along - i - HOLD) / (1 - HOLD));
    camera.current!.setAttribute("transform", place(between(shots[i], shots[i + 1], f)));
    camera.current!.ownerSVGElement!.dataset.ready = "";
    if (still) return;
    front.current!.style.opacity = String(1 - clamp01((along - 0.42) / 0.2));
    front.current!.toggleAttribute("inert", along > 0.6);
    nav?.toggleAttribute("data-away", along > 0.62 && el.getBoundingClientRect().bottom > H * 0.4);
    // Cards sweep across the caption on the way out to the wall and back in; keep it off until they have passed
    el.toggleAttribute("data-sweeping", !narrow && f > 0.02 && ((i === 3 && f < 0.93) || (i === 5 && f < 0.52)));
    setStep(i + (f > 0.5 ? 1 : 0));
  });
  useEffect(() => { setLive(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);

  const wall = step === 4 || step === 5;
  return (
    <section ref={root} className="sv-hero rs" data-live={live ? "" : undefined} data-step={step} data-printed={step >= PRINTED ? "" : undefined}
      style={{ "--screens": 1 + STOPS.length * EACH + 0.55 } as CSSProperties}>
      <div className="sv-view">
        <div ref={room} className="rs-room">
          <svg aria-hidden="true">
            {SHAPES}
            <g ref={camera}>
              <g className="rs-wall" data-on={wall ? "" : undefined}>
                {CLASSMATES}
              </g>
              <g style={{ "--i": HOME } as CSSProperties}>
                {AMINAS}
              </g>
            </g>
          </svg>
          <div ref={front} className="sv-front"><div>{children}</div></div>
        </div>
        <div className="rs-says">
          {STOPS.map(({ title, text }, i) => (
            <div key={title} data-on={i + 1 === step ? "" : undefined}><h2>{title}</h2><p>{text}</p></div>
          ))}
        </div>
      </div>
    </section>
  );
}
