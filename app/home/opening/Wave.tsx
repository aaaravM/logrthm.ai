import { useEffect, useRef } from "react";

/**
 * The green wash: a liquid wave rises from the
 * bottom edge, lime-2 at the crest, deepening through lime to the dark green,
 * and goes over the title. Its height comes from --wave on the stage (scroll);
 * the crest itself moves (sines) only while it's on screen and motion is on.
 */
export function Wave({ still }: { still: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const crest = useRef<SVGPathElement>(null);
  const shine = useRef<SVGPathElement>(null);
  const back = useRef<SVGPathElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let raf = 0;
    let on = false;
    const shape = (t: number, lift: number) => {
      let d = "M0 120 ";
      let b = "M0 120 ";
      let s = "";
      for (let x = 0; x <= 1000; x += 20) {
        const y = 70 + Math.sin(x * 0.0105 + t * 1.25) * 14 + Math.sin(x * 0.029 - t * 0.85) * 5 + Math.sin(x * 0.004 + t * 0.35) * 10;
        const yb = 52 + Math.sin(x * 0.0082 - t * 0.95 + 1.7) * 18 + Math.sin(x * 0.021 + t * 0.6) * 7;
        d += `L${x} ${y.toFixed(1)} `;
        b += `L${x} ${yb.toFixed(1)} `;
        s += `${x === 0 ? "M" : "L"}${x} ${(y + 4 + lift).toFixed(1)} `;
      }
      crest.current?.setAttribute("d", `${d}L1000 120 Z`);
      back.current?.setAttribute("d", `${b}L1000 120 Z`);
      shine.current?.setAttribute("d", s);
    };
    const tick = (now: number) => {
      shape(now / 1000, 0);
      if (on) raf = requestAnimationFrame(tick);
    };
    shape(0, 0);
    if (still) return;
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      on = false;
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [still]);

  return (
    <div ref={host} className="va-wave" aria-hidden="true">
      <svg className="va-wave-crest" viewBox="0 0 1000 120" preserveAspectRatio="none">
        <defs>
          <linearGradient id="va-wave-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.45" className="va-wave-stop-1" />
            <stop offset="0.8" className="va-wave-stop-2" />
          </linearGradient>
        </defs>
        <path ref={back} className="va-wave-back" />
        <path ref={crest} className="va-wave-fill" />
        <path ref={shine} className="va-wave-shine" />
      </svg>
      <div className="va-wave-body" />
    </div>
  );
}
