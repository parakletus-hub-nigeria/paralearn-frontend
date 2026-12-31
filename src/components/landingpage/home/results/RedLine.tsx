"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { AMINA, CLASS, MARKS, SLIP, STUDENTS, SUBJECTS, aminaPosition, averageOf, gradeOf, ordinal } from "../classData";
import { biro, marker } from "../hands";

/**
 * A red pen that never leaves the paper. It rings a mistake on a report card, then runs from picture to
 * picture: the swapped digits, the fall in position, the tangle of doing 45 by hand, the laptop, the ticks.
 * Each picture is drawn in a 1000 unit square; the squares sit in a row and the camera follows the line.
 */
const amina = CLASS[AMINA];
const right = amina.totals[0];
const wrongSum = amina.sum - right + SLIP;
const was = amina.rank + 1, now = aminaPosition(SLIP);

const STOPS: { title: string; text: string }[] = [
  { title: `${right} was copied as ${SLIP}.`, text: `${amina.scores[0].join(", ").replace(/, (\d+)$/, " and $1")} make ${right}. Late at night, the digits swapped, and an A became an F.` },
  { title: `So Amina fell from ${ordinal(was)} to ${ordinal(now)}.`, text: `One wrong total changes the average too, and ${now - was - 1} classmates who scored less are now above Amina.` },
  { title: `Now do all ${STUDENTS}.`, text: `${MARKS.toLocaleString("en")} scores to copy and add up for one class, with a red pen and a calculator.` },
  { title: "Or open the score sheet.", text: "ParaLearn Results reads your Excel file on the school’s own laptop. It works without internet, so the light and the network can go." },
  { title: `All ${STUDENTS}, added up.`, text: "Totals, grades and positions are worked out, and any comment left blank is filled in. You print one PDF booklet for each class." },
  { title: `${right}, and ${ordinal(was)}.`, text: "The same scores, on the card Amina should have taken home. It carries your school’s name, logo and colour." },
];
const FRAMES = STOPS.length + 1;
const APART = 1800;

/* ── The pictures ───────────────────────────────────────────────────────── */
const CARD = { w: 620, h: 850 };
const ROW = 38;
const rowY = (i: number) => 214 + i * ROW;
const COL = [340, 398, 456, 520, 572];

/** Amina's report card: filled in by hand with the slip in it, or printed. */
function Card({ print }: { print?: boolean }) {
  const totals = print ? amina.totals : [SLIP, ...amina.totals.slice(1)];
  const size = print ? 18 : 31;
  return (
    <g transform="translate(135 0) scale(1.17)">
      <rect x="9" y="11" width={CARD.w} height={CARD.h} fill="#12301f" opacity="0.16" />
      <rect width={CARD.w} height={CARD.h} fill="#fdfffb" />
      {print && <path d="M0 0H620V12H0Z" fill="#641bc4" />}
      <g fill="#12301f">
        <text x="28" y="56" fontSize="25" fontWeight="800" letterSpacing="-0.8">Oakfield Model College</text>
        <text x="592" y="55" fontSize="16" fontWeight="700" textAnchor="end">First term report</text>
        <g fontSize="14" fontWeight="600">
          <text x="28" y="108">Name</text><text x="430" y="108">Class</text><text x="28" y="166">Subject</text>
          {["1st CA", "2nd CA", "Exam", "Total", "Grade"].map((h, i) => <text key={h} x={COL[i]} y="166" textAnchor="middle">{h}</text>)}
          <text x="28" y="705">Average</text><text x="330" y="705">Position in class</text><text x="28" y="775">Class teacher’s comment</text>
        </g>
        {SUBJECTS.map(([name], i) => <text key={name} x="28" y={rowY(i)} fontSize="17" fontWeight="600">{name}</text>)}
      </g>
      <path d="M28 178H592M28 662H592" stroke="#12301f" strokeWidth="2" />
      <path d={`${SUBJECTS.slice(1).map((_, i) => `M28 ${rowY(i) + 12}H592`).join("")}M80 118H400M480 118H592M96 716H290M460 716H592M28 822H592`} stroke="#b9dcb6" strokeWidth="1.4" />
      <g className={print ? undefined : biro.className} fill={print ? "#12301f" : "#2546c8"} fontSize={size} fontWeight={print ? 700 : 400}>
        <text x="90" y="109">{amina.name}</text><text x="486" y="109">JSS 2A</text>
        {totals.map((total, i) => [...amina.scores[i], total, gradeOf(total)].map((v, j) => (
          <text key={`${i}-${j}`} x={COL[j]} y={rowY(i) + (print ? 0 : 3)} textAnchor="middle">{v}</text>
        )))}
        <text x="104" y="708" fontSize={print ? 24 : 40}>{averageOf(print ? amina.sum : wrongSum)}</text>
        <text x="470" y="708" fontSize={print ? 24 : 40}>{ordinal(print ? was : now)}</text>
        {print && <text x="28" y="808" fontWeight="600">A very good result. Aim even higher next term.</text>}
      </g>
    </g>
  );
}

/** A curve through points, as one path. */
const through = (p: [number, number][]) => p.slice(1).reduce((d, [x, y], i) => {
  const [x0, y0] = p[i], a = p[i - 1] ?? p[i], b = p[i + 2] ?? p[i + 1], k = 5.4;
  return `${d}C${(x0 + (x - a[0]) / k).toFixed(1)} ${(y0 + (y - a[1]) / k).toFixed(1)} ${(x - (b[0] - x0) / k).toFixed(1)} ${(y - (b[1] - y0) / k).toFixed(1)} ${x} ${y}`;
}, `M${p[0][0]} ${p[0][1]}`);

/** Everything one hand has to copy and add up. */
const TANGLE = (() => {
  const at: [number, number][] = [[0, 985]];
  for (let i = 0; i < 118; i++) {
    const a = i * 2.399 + Math.sin(i * 1.7) * 0.9, r = 150 + 300 * Math.abs(Math.sin(i * 0.73 + 0.4));
    at.push([Math.round(500 + Math.cos(a) * r * 1.02), Math.round(470 + Math.sin(a) * r * 0.98)]);
  }
  return through([...at, [820, 900], [1000, 985]]);
})();

const FALL = now - was;
const tread = 860 / (FALL + 1), drop = 640 / FALL;
const stair = (i: number) => ({ x: 70 + i * tread, y: 200 + i * drop });
const STAIRS = `M0 985C40 985 70 960 70 900V${stair(0).y}${Array.from({ length: FALL + 1 }, (_, i) => `H${(stair(i).x + tread).toFixed(1)}${i < FALL ? `V${stair(i + 1).y.toFixed(1)}` : ""}`).join("")}V940Q930 985 1000 985`;

const PILE = { cols: 9, w: 92, h: 132, dx: 107, dy: 184, x: 26, y: 30 };
const pileAt = (i: number) => ({ x: PILE.x + (i % PILE.cols) * PILE.dx, y: PILE.y + Math.floor(i / PILE.cols) * PILE.dy });
/** Forty-five ticks without lifting the pen: along one row, back along the next. */
const TICKS = (() => {
  let d = "M0 985C-70 985 -60 300 6 120";
  for (let r = 0; r < STUDENTS / PILE.cols; r++) for (let k = 0; k < PILE.cols; k++) {
    const { x, y } = pileAt(r * PILE.cols + (r % 2 ? PILE.cols - 1 - k : k));
    const tick = [[x + 18, y + 84], [x + 40, y + 114], [x + 82, y + 36]];
    if (r % 2) tick.reverse();
    if (k === 0 && r) d += r % 2 ? `C1060 ${y - 60} 1050 ${y + 10} ${tick[0]}` : `C-50 ${y - 40} -40 ${y + 40} ${tick[0]}`;
    else d += `L${tick[0]}`;
    d += `L${tick[1]}L${tick[2]}`;
  }
  return `${d}C1030 860 940 985 1000 985`;
})();

const ART: string[] = [
  // Round the wrong total, twice, and away down the card
  "M690 168C742 150 838 158 842 218C846 282 700 300 688 238C680 186 760 150 822 176C872 200 866 282 800 292C840 286 868 256 890 290C950 400 930 700 930 880Q930 985 1000 985",
  // Strike out 38, come back, and write 83
  "M0 985C70 985 20 640 40 470C48 380 60 350 110 336L930 190C1010 180 1030 400 880 462C700 520 300 420 130 500C60 560 330 520 415 610C300 520 180 620 290 725C420 830 300 960 215 905C120 830 290 760 350 700C400 650 420 610 415 610C520 540 560 600 590 600C680 540 800 590 750 680C730 725 680 735 650 735C790 730 840 860 740 915C690 940 620 930 580 890C640 1000 860 985 1000 985",
  STAIRS,
  TANGLE,
  // The laptop
  "M0 985H20C40 985 40 900 60 880H940Q925 940 880 940H120Q75 940 60 880L130 800V160Q130 120 170 120H830Q870 120 870 160V800L940 880C960 900 960 985 1000 985",
  TICKS,
  // The ring again, this time round the right total
  "M0 985C240 1014 720 1044 880 1006C1010 970 960 560 930 400C912 300 890 262 850 238C846 160 690 156 686 232C684 306 852 312 854 236C852 168 740 146 700 186C660 232 700 300 774 300",
];
/** From one picture to the next. */
const LINK = `M1000 985C1200 985 1240 940 1400 940S1600 985 ${APART} 985`;

const PICTURES: ReactNode[] = [
  <Card key="c" />,
  <text key="t" className={biro.className} x="500" y="425" textAnchor="middle" fontSize="720" fill="#2546c8" textLength="700" lengthAdjust="spacingAndGlyphs">{SLIP}</text>,
  <g key="s" className={biro.className} fill="#2546c8" textAnchor="middle">
    {Array.from({ length: FALL + 1 }, (_, i) => {
      const { x, y } = stair(i), end = i === 0 || i === FALL;
      return <text key={i} x={x + tread / 2 + (i === FALL ? 62 : 0)} y={y - 18} fontSize={end ? 118 : 58} className={end ? marker.className : undefined} fill={i === FALL ? "#cf1f30" : undefined}>{ordinal(was + i)}</text>;
    })}
  </g>,
  null,
  <g key="l">
    <rect x="130" y="120" width="740" height="680" rx="40" fill="#fdfffb" />
    <path d="M165 158H835V222H165Z" fill="#641bc4" />
    <g fontSize="27" fontWeight="700" fill="#fdfffb"><text x="190" y="200">JSS 2A.xlsx</text></g>
    <g fontSize="24" fontWeight="600" fill="#12301f">
      {["Name", "1st CA", "2nd CA", "Exam"].map((h, i) => <text key={h} x={[190, 540, 660, 780][i]} y="266" fontWeight="800" textAnchor={i ? "middle" : undefined}>{h}</text>)}
      {CLASS.slice(-9).map((s, r) => (
        <g key={s.name}><text x="190" y={320 + r * 54}>{s.name}</text>{s.scores[0].map((v, j) => <text key={j} x={[540, 660, 780][j]} y={320 + r * 54} textAnchor="middle">{v}</text>)}</g>
      ))}
    </g>
    <path d={`${Array.from({ length: 9 }, (_, r) => `M165 ${284 + r * 54}H835`).join("")}M480 236V770M600 236V770M720 236V770`} stroke="#b9dcb6" strokeWidth="2.5" />
  </g>,
  <g key="p" data-pile="">
    {CLASS.map((s, i) => {
      const { x, y } = pileAt(i), [first, last] = s.name.split(" ");
      return (
        <g key={s.name} transform={`translate(${x} ${y})`} fill="#12301f">
          <rect width={PILE.w} height={PILE.h} fill="#fdfffb" /><path d={`M0 0H${PILE.w}V7H0Z`} fill="#641bc4" />
          <text x="8" y="26" fontSize="14.5" fontWeight="800">{first}</text><text x="8" y="41" fontSize="12" fontWeight="600">{last}</text>
          <path d="M8 54h40M8 65h40M8 76h40M8 87h40M58 54h12M58 65h12M58 76h12M58 87h12" stroke="#8fb893" strokeWidth="4" />
          <text x={PILE.w - 8} y={PILE.h - 9} fontSize="19" fontWeight="800" textAnchor="end">{ordinal(s.rank + 1)}</text>
        </g>
      );
    })}
  </g>,
  <g key="d">
    <Card print />
    <g className="rp-stamp" data-stamp=""><g transform="translate(405 868) rotate(-13) scale(0.86)" fill="none" stroke="#641bc4">
      <circle r="128" strokeWidth="9" /><circle r="94" strokeWidth="4" />
      <path id="rp-round" d="M-103 0A103 103 0 0 1 103 0M103 0" stroke="none" /><path id="rp-under" d="M-119 0A119 119 0 0 0 119 0" stroke="none" />
      <g fill="#641bc4" stroke="none" fontWeight="800" textAnchor="middle">
        <text fontSize="21" letterSpacing="1.5"><textPath href="#rp-round" startOffset="50%">Oakfield Model College</textPath></text>
        <text fontSize="21" letterSpacing="1.5"><textPath href="#rp-under" startOffset="50%">First term</textPath></text>
        <text y="26" fontSize="72" letterSpacing="-3">{ordinal(was)}</text>
      </g>
    </g></g>
  </g>,
];

// Timeline, in screens of scroll.
const START = 0.25, MOVE = 0.8, HOLD = 0.75, LAP = MOVE + HOLD;
const SCREENS = 1 + START + STOPS.length * LAP;
const arrived = (i: number) => START + (i - 1) * LAP + MOVE + HOLD * 0.75;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => { const c = clamp(v); return c * c * (3 - 2 * c); };

export default function RedLine({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const camera = useRef<SVGGElement>(null);
  const words = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const rootEl = root.current!, viewEl = view.current!, cam = camera.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const frames = [...cam.querySelectorAll<SVGGElement>("[data-frame]")];
    const arts = [...cam.querySelectorAll<SVGPathElement>("[data-art]")];
    const links = [...cam.querySelectorAll<SVGPathElement>("[data-link]")];
    const pile = [...cam.querySelectorAll<SVGGElement>("[data-pile] > g")];
    const stamp = cam.querySelector<SVGGElement>("[data-stamp]")!;
    let raf = 0, shown = NaN, last = 0, H = 1;
    let spots: { x: number; y: number; s: number }[] = [];

    const measure = () => {
      const W = viewEl.clientWidth;
      H = viewEl.clientHeight;
      const top = document.querySelector<HTMLElement>("[data-pl-nav]")?.offsetHeight ?? 64;
      const narrow = W < 820 || W / H < 1.05;
      spots = words.current.map((el, i) => {
        const y = el!.offsetTop, h = el!.offsetHeight, edge = narrow ? 14 : 40;
        const room = narrow
          ? i ? { x: edge, y: top + 14, w: W - edge * 2, h: y - top - 30 } : { x: edge, y: y + h + 20, w: W - edge * 2, h: Math.max(W * 1.02, H - y - h) }
          : { x: el!.offsetLeft + el!.offsetWidth + edge, y: top + 18, w: W - el!.offsetLeft - el!.offsetWidth - edge * 2, h: H - top - 40 };
        const s = Math.min(room.w, narrow && !i ? 1e9 : room.h) / 1000;
        // On a phone the first card starts under the headline and runs off the bottom
        return { s, x: room.x + (room.w - 1000 * s) / 2, y: narrow && !i ? room.y : room.y + (room.h - 1000 * s) / 2 };
      });
    };
    const ink = (el: SVGPathElement, v: number) => {
      const c = clamp(v);
      el.style.strokeDashoffset = String(1.001 - c * 1.001);
      el.style.visibility = c > 0.002 ? "visible" : "hidden";
    };

    const frame = (time: number) => {
      raf = 0;
      let goal = Math.min(SCREENS - 1, Math.max(0, -rootEl.getBoundingClientRect().top / H));
      if (still.matches) goal = goal < START ? 0 : arrived(Math.min(STOPS.length, Math.floor((goal - START) / LAP) + 1));
      const dt = Math.min(64, time - (last || time));
      last = time;
      const gap = goal - shown;
      const settled = still.matches || !(Math.abs(gap) > 0.0006) || Math.abs(gap) > 2;
      shown = settled ? goal : shown + gap * (1 - Math.exp(-dt / 85));

      const lap = Math.max(0, Math.floor((shown - START) / LAP));
      const into = Math.max(0, shown - START - lap * LAP);
      const from = Math.min(STOPS.length, lap), move = from === STOPS.length ? 0 : clamp(into / MOVE);
      const f = ease((move - 0.12) / 0.76), next = Math.min(STOPS.length, from + 1);
      const a = spots[from], b = spots[next];
      const s = a.s + (b.s - a.s) * f, at = from + f;
      cam.setAttribute("transform", `translate(${(a.x + (b.x - a.x) * f - at * APART * s).toFixed(2)} ${(a.y + (b.y - a.y) * f).toFixed(2)}) scale(${s.toFixed(4)})`);

      frames.forEach((el, i) => {
        // How much of picture i the pen has drawn: it starts as the picture comes in, and ends while it stands still
        const done = i === 0 ? 1 : clamp((shown - (START + (i - 1) * LAP + MOVE * 0.55)) / (MOVE * 0.45 + HOLD * 0.5));
        const seen = i === from || (i === next && move > 0.1);
        el.style.visibility = seen ? "visible" : "hidden";
        el.style.opacity = i === from ? String(1 - clamp((move - 0.62) / 0.3)) : "1";
        if (!seen) return;
        if (i) ink(arts[i], done);
        if (i === 5) pile.forEach((card, n) => { card.style.opacity = done * 47 > (Math.floor(n / 9) % 2 ? Math.floor(n / 9) * 9 + 8 - (n % 9) : n) + 1 ? "1" : "0.16"; });
        if (i === 6) { const down = ease((done - 0.8) / 0.2); stamp.style.opacity = String(clamp(down * 2)); stamp.style.transform = `scale(${1.5 - down * 0.5})`; }
      });
      links.forEach((el, i) => {
        ink(el, i < from ? 1 : i === from ? move / 0.6 : 0);
        el.style.opacity = i < from - 1 || (i === from - 1 && move > 0.6) ? "0" : "1";
      });
      words.current.forEach((el, i) => {
        if (!el) return;
        const start = START + (i - 1) * LAP + MOVE * 0.72, leave = START + i * LAP + MOVE * 0.02;
        const inn = !i ? 1 : still.matches ? Number(shown >= start) : clamp((shown - start) / 0.2);
        const out = i === STOPS.length ? 0 : still.matches ? Number(shown > leave) : clamp((shown - leave) / 0.14);
        const seen = inn * (1 - out);
        el.style.opacity = seen.toFixed(3);
        el.style.visibility = seen > 0.01 ? "visible" : "hidden";
        el.style.transform = `translate3d(0, ${((1 - inn) ** 3 * 30 - out * 20).toFixed(1)}px, 0)`;
      });
      if (!settled) wake(); else last = 0;
    };
    const wake = () => { raf ||= requestAnimationFrame(frame); };
    const watch = new ResizeObserver(() => { measure(); rootEl.dataset.ready = ""; wake(); });
    watch.observe(viewEl);
    watch.observe(words.current[0]!);
    window.addEventListener("scroll", wake, { passive: true });
    still.addEventListener("change", wake);
    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      window.removeEventListener("scroll", wake);
      still.removeEventListener("change", wake);
    };
  }, []);

  return (
    <section ref={root} className="rp" style={{ "--screens": SCREENS } as CSSProperties}>
      <div ref={view} className="rp-view">
        <svg aria-hidden="true">
          <g ref={camera}>
            {PICTURES.map((picture, i) => (
              <g key={i} data-frame="" transform={`translate(${i * APART} 0)`}>
                {picture}
                <path data-art="" className={i ? "rp-line" : "rp-line rp-ring"} pathLength={1} d={ART[i]} />
              </g>
            ))}
            {STOPS.map((s, i) => <path key={s.title} data-link="" className="rp-line" pathLength={1} d={LINK} transform={`translate(${i * APART} 0)`} />)}
          </g>
        </svg>
        <div ref={(el) => { words.current[0] = el; }} className="rp-words rp-first">{children}</div>
        {STOPS.map((s, i) => (
          <div key={s.title} ref={(el) => { words.current[i + 1] = el; }} className="rp-words"><h2>{s.title}</h2><p>{s.text}</p></div>
        ))}
      </div>
    </section>
  );
}
