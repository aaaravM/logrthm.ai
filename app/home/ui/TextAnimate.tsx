// Text Animate (Magic UI, MIT): a line sets itself word by word or letter by letter, once.
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ElementType } from "react";
import { cn } from "@/lib/utils";

type Props = {
  text: string;
  as?: ElementType;
  by?: "word" | "letter";
  className?: string;
  id?: string;
  /** Seconds between units. */
  stagger?: number;
  /** Start now (for lines a cursor sets), instead of on first view. */
  play?: boolean;
  /** How far inside the bottom edge it must come before it sets itself (an IntersectionObserver rootMargin). */
  margin?: string;
};

/**
 * The words are real text for assistive tech (one sr-only copy); the split
 * copy is aria-hidden. Anything already on screen at hydration stays as
 * painted; without JS it is simply visible.
 */
export function TextAnimate({ text, as: Tag = "p", by = "word", className, id, stagger, play, margin = "0px 0px -12% 0px" }: Props) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<"idle" | "armed" | "play">("idle");
  const controlled = play !== undefined;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (!controlled && r.top < innerHeight && r.bottom > 0) return;
    setState("armed");
    if (controlled) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setState("play");
        io.disconnect();
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [controlled, margin]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- driven by the caller
    if (controlled && play) setState("play");
  }, [controlled, play]);

  const units = by === "word" ? text.split(" ") : [...text];
  const step = stagger ?? (by === "word" ? 0.045 : 0.022);
  return (
    <Tag ref={ref} id={id} className={cn("va-ta", className)} data-state={state}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {units.map((u, i) => (
          <Fragment key={i}>
            <span className="va-ta-u" style={{ "--d": `${(i * step).toFixed(3)}s` } as CSSProperties}>
              {u === " " ? " " : u}
            </span>
            {by === "word" && i < units.length - 1 ? " " : null}
          </Fragment>
        ))}
      </span>
    </Tag>
  );
}
