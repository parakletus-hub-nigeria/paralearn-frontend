import type { ReactNode } from "react";

/** The plain facts under each product name: who it is for, what goes in, what comes out. */
export function Facts({ who, give, get }: { who: ReactNode; give: ReactNode; get: ReactNode }) {
  return (
    <dl className="pl-spec">
      <div><dt>For</dt><dd>{who}</dd></div>
      <div><dt>You put in</dt><dd>{give}</dd></div>
      <div><dt>You get</dt><dd>{get}</dd></div>
    </dl>
  );
}

export function PlayButton({ label, what, onClick }: { label: string; what: string; onClick: () => void }) {
  return (
    <button type="button" className="pl-play" onClick={onClick}>
      {label}<span className="pl-sr"> the {what} animation</span>
    </button>
  );
}
