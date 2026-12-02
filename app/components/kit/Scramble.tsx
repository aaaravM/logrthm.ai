import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/device";

const CHARS = "abcdefghijklmnopqrstuvwxyz";
const MS = 260; // short labels: about a quarter second (dqnamo's runs to 1.5s)

/**
 * Scramble on hover/focus for nav labels: letters resolve left
 * to right. The real word sits invisibly in the same grid cell, so the width
 * never jitters, and it stays the accessible name (the scramble is aria-hidden).
 */
export function Scramble({ text, active }: { text: string; active: boolean }) {
  const [shown, setShown] = useState(text);
  const raf = useRef(0);

  useEffect(() => {
    if (!active || prefersReducedMotion()) return;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / MS);
      const settled = Math.floor(p * text.length);
      setShown(
        text
          .split("")
          .map((ch, i) => (i < settled || ch === " " ? ch : CHARS[(i * 7 + Math.floor(now / 40)) % CHARS.length]))
          .join(""),
      );
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf.current);
      setShown(text);
    };
  }, [active, text]);

  return (
    <span className="inline-grid">
      {/* visibility:hidden also hides from assistive tech, so the name gets its own copy. */}
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {text}
      </span>
      <span aria-hidden="true" className="col-start-1 row-start-1">
        {shown}
      </span>
    </span>
  );
}
