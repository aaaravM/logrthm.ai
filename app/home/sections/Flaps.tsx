// Adapted: Split Flap Text (React Bits, MIT + Commons Clause; never republish as a kit) · Animated Beam (Magic UI, MIT, "Copyright (c) Magic UI") · Text Reveal (Magic UI, MIT).
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { isStill } from "../lib/prefs";

const FLAP = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/**
 * Split flap: each character clacks through a few others before it lands,
 * left to right, keeping its own case. `run` changes start it again.
 */
export function SplitFlap({ text, run, className }: { text: string; run: number; className?: string }) {
  const [anim, setAnim] = useState<{ chars: string[]; flipping: boolean[] } | null>(null);
  useEffect(() => {
    if (!run || isStill()) return;
    const timers: number[] = [];
    const base = text.split("");
    text.split("").forEach((target, i) => {
      if (target === " ") return;
      const steps = 4 + ((i * 7 + run * 3) % 6);
      for (let s = 0; s <= steps; s++) {
        timers.push(
          window.setTimeout(() => {
            const ch = s === steps ? target : FLAP[(i * 13 + s * 7 + run) % FLAP.length];
            setAnim((prev) => {
              const chars = [...(prev?.chars ?? base)];
              const flipping = [...(prev?.flipping ?? base.map(() => false))];
              chars[i] = ch;
              flipping[i] = s < steps;
              return { chars, flipping };
            });
          }, i * 70 + s * 65),
        );
      }
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [run, text]);
  const chars = anim?.chars ?? text.split("");
  return (
    <span className={cn("b-flap", className)}>
      <span className="sr-only">{text}</span>
      {chars.map((c, i) =>
        text[i] === " " ? (
          <span key={i} aria-hidden="true" className="b-flap-gap" />
        ) : (
          <span key={i} aria-hidden="true" data-flip={anim?.flipping[i] ?? false}>
            {c}
          </span>
        ),
      )}
    </span>
  );
}

/**
 * Animated beam: a curved line between two boxes, with light travelling along
 * it. `play` sends one pulse; the line itself always shows the connection.
 */
export function Beam({
  box,
  from,
  to,
  play,
  curve = 0,
  duration = 1.2,
  delay = 0,
}: {
  box: RefObject<HTMLElement | null>;
  from: RefObject<HTMLElement | null>;
  to: RefObject<HTMLElement | null>;
  play: number;
  curve?: number;
  duration?: number;
  delay?: number;
}) {
  const id = useId();
  const [d, setD] = useState("");
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const measure = () => {
      const b = box.current?.getBoundingClientRect();
      const a = from.current?.getBoundingClientRect();
      const c = to.current?.getBoundingClientRect();
      if (!b || !a || !c) return;
      const x1 = a.right - b.left;
      const y1 = a.top + a.height / 2 - b.top;
      const x2 = c.left - b.left;
      const y2 = c.top + c.height / 2 - b.top;
      const mx = (x1 + x2) / 2;
      setSize({ w: b.width, h: b.height });
      setD(`M${x1},${y1} Q${mx},${(y1 + y2) / 2 - curve} ${x2},${y2}`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [box, from, to, curve]);
  if (!d) return null;
  return (
    <svg className="pointer-events-none absolute inset-0 overflow-visible" width={size.w} height={size.h} aria-hidden="true">
      <path d={d} fill="none" stroke="var(--color-ui-line)" strokeWidth="1.5" strokeDasharray="3 5" />
      <defs>
        <linearGradient id={`${id}-b`} gradientUnits="objectBoundingBox">
          <stop offset="0" stopColor="var(--color-lime-2)" stopOpacity="0" />
          <stop offset="0.5" stopColor="var(--color-lime-2)" />
          <stop offset="1" stopColor="var(--color-paper)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {play ? (
        <motion.path
          key={play}
          d={d}
          fill="none"
          stroke={`url(#${id}-b)`}
          strokeWidth="3"
          strokeLinecap="round"
          initial={{ pathLength: 0.25, pathOffset: -0.25, opacity: 1 }}
          animate={{ pathOffset: 1, opacity: [1, 1, 0] }}
          transition={{ duration, delay, ease: "easeInOut" }}
        />
      ) : null}
    </svg>
  );
}

/** Text Reveal: words go from dim to paper as you scroll past (not pinned). */
export function ScrollWords({ children, className }: { children: ReactNode[]; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.92", "end 0.45"] });
  const n = children.length;
  return (
    <span ref={ref} className={className}>
      {children.map((w, i) => (
        <Word key={i} progress={scrollYProgress} range={[i / n, (i + 1) / n]}>
          {w}
          {i < n - 1 ? " " : null}
        </Word>
      ))}
    </span>
  );
}

function Word({ progress, range, children }: { progress: MotionValue<number>; range: [number, number]; children: ReactNode }) {
  const opacity = useTransform(progress, range, [0.3, 1]);
  return <motion.span style={{ opacity }}>{children}</motion.span>;
}
