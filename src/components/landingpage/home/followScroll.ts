export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
/** Slow at both ends. */
export const smooth = (t: number) => { const c = clamp(t); return c * c * c * (c * (c * 6 - 15) + 10); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Drives a sticky scene. `draw` gets the number of screens scrolled into `root`, trailing the wheel a
 * little so moves stay smooth; return true from it to be called again on the next frame. With reduced
 * motion the position jumps straight to `rest(p)`. Nothing runs while nothing moves.
 */
export function followScroll(root: HTMLElement, view: HTMLElement, o: {
  max: number; rest: (p: number) => number; draw: (p: number, now: number, still: boolean) => boolean | void; resize: () => void;
}) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0, shown = NaN, last = 0, size = "";
  const frame = (now: number) => {
    raf = 0;
    let goal = clamp(-root.getBoundingClientRect().top / (view.clientHeight || 1), 0, o.max);
    if (still.matches) goal = o.rest(goal);
    const dt = Math.min(64, now - (last || now));
    last = now;
    const gap = goal - shown;
    const settled = still.matches || !(Math.abs(gap) > 0.0006) || Math.abs(gap) > 2;
    shown = settled ? goal : shown + gap * (1 - Math.exp(-dt / 85));
    const more = o.draw(shown, now, still.matches);
    if (!settled || more) wake(); else last = 0;
  };
  const wake = () => { raf ||= requestAnimationFrame(frame); };
  const watch = new ResizeObserver(() => {
    const next = `${view.clientWidth}x${view.clientHeight}`;
    if (next === size) return;
    size = next;
    o.resize();
    wake();
  });
  watch.observe(view);
  window.addEventListener("scroll", wake, { passive: true });
  still.addEventListener("change", wake);
  return {
    wake,
    stop() {
      cancelAnimationFrame(raf);
      watch.disconnect();
      window.removeEventListener("scroll", wake);
      still.removeEventListener("change", wake);
    },
  };
}
