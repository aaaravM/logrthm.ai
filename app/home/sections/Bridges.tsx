// Adapted: Marquee Along SVG Path (Fancy Components, MIT, 2024 Daniel Petho) · Google Gemini Effect (Aceternity UI, free tier; its demo copy removed).
import { motion, useScroll, useSpring, useTransform, useVelocity } from "motion/react";
import { useEffect, useId, useRef } from "react";
import { HERO } from "@/content/site";
import { useOnScreen } from "./Motion";
import { getPrefs, isStill } from "../lib/prefs";

/**
 * Into Who builds it: the brand line rides a wave-shaped path and speeds up
 * with your scroll. Decorative (the line is already on the page as text).
 */
export function BrandMarquee() {
  const id = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const tp = useRef<SVGTextPathElement>(null);
  const on = useOnScreen(wrap);
  const { scrollY } = useScroll();
  const vel = useVelocity(scrollY);
  const boost = useSpring(vel, { stiffness: 60, damping: 30 });
  const gap = String.fromCharCode(0x2003);
  // The line ends in a full stop already; a wide gap is the only separator it needs.
  const unit = `${HERO.brandLine}${gap}${gap}${gap}`;
  const reps = 8;

  useEffect(() => {
    if (!on || getPrefs().reduced) return;
    const el = tp.current;
    if (!el) return;
    let raf = 0;
    let x = 0;
    let last = performance.now();
    const textEl = el.parentElement as unknown as SVGTextElement | null;
    const total = textEl?.getComputedTextLength?.() ?? 4000;
    const one = total / reps;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!isStill()) x -= (60 + Math.abs(boost.get()) * 0.35) * dt;
      if (x < -one) x += one;
      el.setAttribute("startOffset", String(x));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, boost]);

  return (
    <div ref={wrap} className="relative overflow-hidden py-12" aria-hidden="true">
      <svg viewBox="0 0 1440 260" className="block h-auto w-full" preserveAspectRatio="xMidYMid slice">
        <path id={`${id}-p`} d="M -40 170 C 200 40, 420 40, 640 140 S 1060 250, 1260 120 S 1480 60, 1600 110" fill="none" />
        <path d="M -40 170 C 200 40, 420 40, 640 140 S 1060 250, 1260 120 S 1480 60, 1600 110" fill="none" stroke="var(--color-rule)" strokeWidth="1" strokeDasharray="2 8" transform="translate(0 26)" />
        <text className="font-display italic" fontSize="54" fill="var(--color-paper)">
          <textPath ref={tp} href={`#${id}-p`} startOffset="0">
            {Array.from({ length: reps }, (_, i) => (
              <tspan key={i} fill={i % 2 ? "var(--home-marquee-alt)" : "var(--color-paper)"}>
                {unit}
              </tspan>
            ))}
          </textPath>
        </text>
      </svg>
    </div>
  );
}

/**
 * Into Let's build: four hairlines and one lime brush stroke draw themselves
 * as you scroll and meet at the headline below.
 */
export function GeminiLines() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const a = useTransform(scrollYProgress, [0.1, 0.9], [0, 1]);
  const b = useTransform(scrollYProgress, [0.15, 0.95], [0, 1]);
  const c = useTransform(scrollYProgress, [0.05, 0.85], [0, 1]);
  const d = useTransform(scrollYProgress, [0.2, 1], [0, 1]);
  const e = useTransform(scrollYProgress, [0.12, 1], [0, 1]);
  const lines = [
    { d: "M -20 120 C 300 140, 520 380, 90 690", p: a, w: 1.5, s: "var(--color-paper)" },
    { d: "M -20 330 C 260 330, 560 420, 90 690", p: b, w: 1.5, s: "var(--color-paper)" },
    { d: "M 1460 160 C 1140 170, 920 380, 90 690", p: c, w: 1.5, s: "var(--color-paper)" },
    { d: "M 1460 420 C 1180 410, 860 470, 90 690", p: d, w: 1.5, s: "var(--color-paper)" },
  ];
  return (
    <div ref={ref} className="relative h-svh" aria-hidden="true">
      <svg viewBox="0 0 1440 700" preserveAspectRatio="none" className="absolute inset-0 size-full">
        {lines.map((l, i) => (
          <motion.path key={i} d={l.d} fill="none" stroke={l.s} strokeOpacity={0.45} strokeWidth={l.w} vectorEffect="non-scaling-stroke" style={{ pathLength: l.p }} />
        ))}
        <motion.path
          d="M -20 560 C 240 520, 420 260, 640 360 S 700 640, 90 690"
          fill="none"
          stroke="var(--color-lime)"
          strokeWidth="9"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          style={{ pathLength: e }}
        />
        <motion.circle cx="90" cy="690" r="6" fill="var(--color-lime-2)" style={{ opacity: e }} />
      </svg>
    </div>
  );
}
