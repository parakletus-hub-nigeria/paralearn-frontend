"use client";

import { biro } from "./hands";
import { PlayButton } from "./Service";
import { span, useScene } from "./useScene";

export const WEEKS = 13;
const W = 1040;
const COL = W / WEEKS;
const x = (week: number) => (week - 1) * COL;

const tick = (cx: number, cy: number, s: number) => `M${cx - s} ${cy} l${s * 0.7} ${s} l${s * 1.3} ${-s * 2.2}`;
const weeks = Array.from({ length: WEEKS }, (_, i) => i + 1);

const ROWS = [
  {
    href: "#portal", name: "School portal", when: "Every day",
    art: <path d={weeks.flatMap((w) => [0, 1, 2, 3, 4].map((d) => tick(x(w) + 12 + d * 14, 34, 5))).join("")} />,
  },
  {
    href: "#sabinote", name: "SabiNote", when: "Every week",
    art: <path d={weeks.map((w) => [18, 30, 42].map((y, i) => `M${x(w) + 12} ${y} q12 -5 24 0 t${i === 2 ? 12 : 30} 0`).join("")).join("")} />,
  },
  {
    href: "#cbt", name: "ParaLearn CBT", when: "Tests and exams",
    art: (
      <>
        <path d={[[4, 1], [8, 1], [11, 2]].map(([w, n]) => `M${x(w) + 8} 12 h${n * COL - 16} v38 h${16 - n * COL} z`).join("")} />
        {[[4, "Test"], [8, "Test"], [11.5, "Exam"]].map(([w, label]) => (
          <text key={w} x={x(+w) + COL / 2} y={39} textAnchor="middle">{label}</text>
        ))}
      </>
    ),
  },
  {
    href: "#results", name: "ParaLearn Results", when: "The last week",
    art: <path d={[0, 1, 2, 3].map((i) => `M${x(13) + 12 + i * 9} ${8 + i * 4} h28 v36 h-28 z`).join("")} />,
  },
];
const END = 52;

/** One term on one page: which product does its work in which week. */
export default function TermMap() {
  const { ref, t, toggle, label } = useScene<HTMLDivElement>(END);
  const done = span(t, 0, END - 2);

  return (
    <section className="pl-plan" id="term">
      <h2>That was week 13. We built something for the other twelve too.</h2>
      <p>
        ParaLearn is four products that follow a school term. Use one on its own, or run the whole term on all of them.
      </p>
      <div ref={ref} className="pl-map" style={{ "--at": done } as React.CSSProperties}>
        <div className="pl-map-weeks" aria-hidden="true">
          <span>Week</span>
          <ol>{weeks.map((w) => <li key={w} data-on={done * WEEKS >= w - 0.5 ? "" : undefined}>{w}</li>)}</ol>
        </div>
        {ROWS.map((r) => (
          <a key={r.href} href={r.href}>
            <strong>{r.name}</strong>
            <span>{r.when}</span>
            <svg viewBox={`0 0 ${W} 62`} className={biro.className} aria-hidden="true">{r.art}</svg>
          </a>
        ))}
      </div>
      <PlayButton label={label} what="term" onClick={toggle} />
    </section>
  );
}
