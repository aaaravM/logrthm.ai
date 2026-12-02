// Adapted: Magnetic (Motion Primitives, MIT, 2024 ibelick) · Letter Swap (Fancy Components, MIT, 2024 Daniel Petho) · Text Animate + Number Ticker (Magic UI, MIT, "Copyright (c) Magic UI") · Text Generate Effect + Layout Text Flip (Aceternity UI, free tier) · Type Writer (Kokonut UI, MIT, 2025 kokonutUI).
import { animate, AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { isStill, useStill } from "../lib/prefs";

/** True once the element has come into view (and stays true). */
export function useSeen<T extends Element>(ref: RefObject<T | null>, margin = "0px 0px -6% 0px") {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin, seen]);
  return seen;
}

/** True while the element is on screen (loops pause off-screen). */
export function useOnScreen<T extends Element>(ref: RefObject<T | null>) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return on;
}

/** Pulls its child toward the pointer by at most 8 px (mouse and trackpad only). */
export function Magnetic({ children, strength = 0.22, range = 90 }: { children: ReactNode; strength?: number; range?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const x = useSpring(0, { stiffness: 320, damping: 30 });
  const y = useSpring(0, { stiffness: 320, damping: 30 });
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || isStill()) return;
    const onMove = (e: PointerEvent) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const near = Math.hypot(dx, dy) < Math.max(r.width, r.height) / 2 + range;
      x.set(near ? Math.max(-8, Math.min(8, dx * strength)) : 0);
      y.set(near ? Math.max(-8, Math.min(8, dy * strength)) : 0);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [x, y, strength, range]);
  return (
    <motion.span ref={ref} className="inline-flex" style={{ x, y }}>
      {children}
    </motion.span>
  );
}

/** Letters roll up to a second copy on hover or focus of the parent control. */
export function LetterSwap({ text }: { text: string }) {
  const nbsp = String.fromCharCode(0xa0);
  return (
    <span className="b-swap">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="b-swap-row">
        {text.split("").map((ch, i) => (
<span key={i} className="b-swap-l" style={{ ["--i" as string]: i }}>
            <span data-ch={ch === " " ? nbsp : ch}>{ch === " " ? nbsp : ch}</span>
          </span>
        ))}
      </span>
    </span>
  );
}

/** Text Animate: the heading's letters rise into place once, in view. */
export function Letters({ text, className, as: Tag = "span" }: { text: string; className?: string; as?: "span" | "h2" | "p" }) {
  const ref = useRef<HTMLElement>(null);
  const seen = useSeen(ref);
  const words = text.split(" ");
  let i = 0;
  return (
    <Tag ref={ref as never} className={cn("b-letters", className)} data-on={seen}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((w, wi) => (
          <span key={wi} className="inline-block whitespace-nowrap">
            {w.split("").map((ch) => (
              <span key={i} className="b-ch" style={{ ["--i" as string]: i++ }}>
                {ch}
              </span>
            ))}
            {wi < words.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </Tag>
  );
}

/** Text Generate Effect: words go from dim to paper, one after another, when `on`. */
export function Generate({ text, on, className, wordClass }: { text: ReactNode[]; on: boolean; className?: string; wordClass?: string }) {
  return (
    <span className={className}>
      {text.map((w, i) => (
        <span
          key={i}
          className={cn("transition-colors dur-4", on ? "text-paper" : "text-dim", wordClass)}
          style={{ transitionDelay: on ? `${i * 45}ms` : "0ms" }}
        >
          {w}
          {i < text.length - 1 ? " " : null}
        </span>
      ))}
    </span>
  );
}

/** Number Ticker: counts to a value once (the real score, never a growth number). */
export function Ticker({ value, decimals = 2, className }: { value: number; decimals?: number; className?: string }) {
  const mv = useMotionValue(0);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (isStill()) {
      mv.set(value);
      return;
    }
    mv.set(0);
    const c = animate(mv, value, { duration: 1.1, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(v) });
    return () => c.stop();
  }, [value, mv]);
  return <span className={cn("mono tabular-nums", className)}>{shown.toFixed(decimals)}</span>;
}

/** Layout Text Flip: one word swaps for the next, the box springing to its width. */
export function Flip({ words, index, className }: { words: string[]; index: number; className?: string }) {
  return (
    <motion.span layout className={cn("relative inline-flex overflow-hidden align-bottom", className)} transition={{ type: "spring", stiffness: 320, damping: 30 }}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={words[index]}
          initial={{ y: "-100%", opacity: 0, filter: "blur(4px)" }}
          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          exit={{ y: "100%", opacity: 0, filter: "blur(4px)" }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block whitespace-nowrap"
        >
          {words[index]}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}

/**
 * Type Writer: types `text`, with optional typos it notices and fixes.
 * `play` starts it; reduced motion shows the finished line.
 */
export function TypeWriter({ text, play, typos = {}, className }: { text: string; play: boolean; typos?: Record<number, string>; className?: string }) {
  const [out, setOut] = useState("");
  // From the store, not matchMedia in render: the server and hydration see the same value.
  // Still (reduced motion or Pause motion): the finished line.
  const still = useStill();
  useEffect(() => {
    if (!play || isStill()) return;
    let cancelled = false;
    const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
    (async () => {
      let shown = "";
      await wait(0);
      setOut("");
      for (let i = 0; i < text.length && !cancelled; i++) {
        const wrong = typos[i];
        if (wrong) {
          for (const ch of wrong) {
            shown += ch;
            setOut(shown);
            await wait(70);
          }
          await wait(380);
          for (let k = 0; k < wrong.length; k++) {
            shown = shown.slice(0, -1);
            setOut(shown);
            await wait(45);
          }
        }
        shown += text[i];
        setOut(shown);
        await wait(text[i] === " " ? 55 : 38);
      }
    })();
    return () => {
      cancelled = true;
    };
    // typos is a literal per call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, text]);
  return (
    <span className={cn("inline-grid", className)}>
      <span className="invisible col-start-1 row-start-1" aria-hidden="true">
        {text}
      </span>
      <span className="col-start-1 row-start-1" aria-hidden="true">
        {still ? text : out}
        {play && !still && out.length < text.length ? <span className="b-caret" /> : null}
      </span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
