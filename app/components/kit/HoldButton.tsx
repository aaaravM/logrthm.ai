import { animate, useMotionValue, useMotionValueEvent } from "motion/react";
import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type Ref } from "react";
import { LoopDraw } from "@/components/loop/LoopDraw";
import { prefersReducedMotion } from "@/lib/device";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  /** Shown after a plain click/tap (screen readers, voice control, switch access). */
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  /** Hold time; 800ms (dqnamo's is 1600ms; sending a form isn't destructive). */
  ms?: number;
  describedBy?: string;
  /** Told when a press arms the second "confirm" press, so the page can announce it. */
  onArm?: (armed: boolean) => void;
  ref?: Ref<HTMLButtonElement>;
};

const SPRING_BACK = { type: "spring" as const, stiffness: 320, damping: 30 };

/**
 * Hold to confirm (DESIGN.md §9, composed from Button). Holding paints the
 * loop inside the button in its own lime; letting go early springs it back.
 * Keyboard holds (Space/Enter) show the same progress. A plain click that
 * isn't a hold falls back to a second "confirm" press, so nobody is locked out.
 */
export function HoldButton({ label, confirmLabel, onConfirm, disabled, ms = 800, describedBy, onArm, ref }: Props) {
  const progress = useMotionValue(0);
  const [p, setP] = useState(0);
  const [armed, setArmed] = useState(false);
  const holding = useRef(false);
  const completed = useRef(false);
  // One send per press: the hold's animation and a click can never both fire.
  const fired = useRef(false);
  const confirm = () => {
    if (fired.current) return;
    fired.current = true;
    onConfirm();
  };

  useMotionValueEvent(progress, "change", (v) => setP(v));

  const start = () => {
    if (disabled || holding.current) return;
    holding.current = true;
    completed.current = false;
    fired.current = false;
    // After a finished hold the value sits at 1; animating 1 → 1 would resolve at once and send on a tap.
    progress.set(0);
    animate(progress, 1, { duration: ms / 1000, ease: "linear" }).then(() => {
      if (!holding.current) return;
      completed.current = true;
      holding.current = false;
      confirm();
    });
  };
  const cancel = () => {
    if (!holding.current) return;
    holding.current = false;
    if (!completed.current) {
      if (prefersReducedMotion()) progress.set(0);
      else animate(progress, 0, SPRING_BACK);
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    start();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== " " && e.key !== "Enter") return;
    // Every keydown, auto-repeats included: an unprevented repeat would click.
    e.preventDefault();
    if (!e.repeat) start();
  };
  const pressed = () => {
    if (armed) {
      setArmed(false);
      onArm?.(false);
      confirm();
    } else {
      fired.current = false;
      setArmed(true);
      onArm?.(true);
    }
  };
  const onKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== " " && e.key !== "Enter") return;
    // No browser click for keys (Enter clicks on keydown, Space on keyup; both are
    // prevented), so a short key press is handled here, exactly once.
    e.preventDefault();
    const short = holding.current && !completed.current;
    cancel();
    if (short) pressed();
  };
  // A click that wasn't a completed hold (a mouse tap, assistive tech) arms a second press.
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (completed.current) return;
    if (e.detail === 0 || !holding.current) pressed();
  };

  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled}
      aria-describedby={describedBy}
      aria-busy={p > 0 && p < 1}
      onPointerDown={onPointerDown}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onBlur={cancel}
      onClick={onClick}
      className={cn(
        // A dark pill: the lime is the loop itself, painting as you hold (never recoloured).
        "inline-flex h-14 touch-none select-none items-center gap-3 rounded-pill border border-ui-line bg-ink-2 px-8 text-lg font-medium text-paper",
        "transition-[border-color,transform] dur-2 ease-enter hover:border-paper active:scale-98",
        "disabled:pointer-events-none disabled:opacity-50",
      )}
    >
      <span className="hold-loop size-6 shrink-0" aria-hidden="true">
        <LoopDraw progress={Math.max(p, 0.001)} />
      </span>
      <span>{armed ? confirmLabel : label}</span>
    </button>
  );
}
