import { animate, useMotionValue, useMotionValueEvent } from "motion/react";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { prefersReducedMotion } from "@/lib/device";
import { cn } from "@/lib/utils";

type Props = {
  /** Notch labels, in order. The first should be "Not sure yet". */
  bands: readonly string[];
  name: string;
  value: number;
  onChange: (index: number) => void;
  id?: string;
  describedBy?: string;
};

const SWEEP = 270; // degrees of travel, ±135°
const SPRING = { type: "spring" as const, stiffness: 520, damping: 30 };

/**
 * Detent knob for the budget range (an idea from dqnamo's lab,
 * rebuilt): turn it and it holds on each notch, then clicks into the next.
 * role="slider" with value text; arrows, PageUp/PageDown, Home/End; no sound;
 * a hidden input carries the value into the form. Wheel input is not captured.
 */
export function DetentKnob({ bands, name, value, onChange, id, describedBy }: Props) {
  const step = SWEEP / Math.max(1, bands.length - 1);
  const angle = useMotionValue(-SWEEP / 2 + value * step);
  const [deg, setDeg] = useState(angle.get());
  const knob = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; a0: number } | null>(null);

  useMotionValueEvent(angle, "change", setDeg);

  const settle = (i: number) => {
    const clamped = Math.max(0, Math.min(bands.length - 1, i));
    onChange(clamped);
    const target = -SWEEP / 2 + clamped * step;
    if (prefersReducedMotion()) angle.set(target);
    else animate(angle, target, SPRING);
  };

  const pointerAngle = (e: PointerEvent) => {
    const r = knob.current!.getBoundingClientRect();
    return (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI;
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { start: pointerAngle(e), a0: angle.get() };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    let delta = pointerAngle(e) - d.start;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const raw = Math.max(-SWEEP / 2 - 7, Math.min(SWEEP / 2 + 7, d.a0 + delta));
    // Sticky notches: hang on to the nearest notch, then fall into the next.
    const pos = (raw + SWEEP / 2) / step;
    const nearest = Math.round(pos);
    const off = pos - nearest;
    angle.set(-SWEEP / 2 + (nearest + Math.sign(off) * Math.abs(off * 2) ** 2.2 * 0.5) * step);
    if (nearest !== value && nearest >= 0 && nearest < bands.length) onChange(nearest);
  };
  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    settle(Math.round((angle.get() + SWEEP / 2) / step));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const map: Record<string, number> = {
      ArrowRight: value + 1,
      ArrowUp: value + 1,
      ArrowLeft: value - 1,
      ArrowDown: value - 1,
      PageUp: value + 2,
      PageDown: value - 2,
      Home: 0,
      End: bands.length - 1,
    };
    if (!(e.key in map)) return;
    e.preventDefault();
    settle(map[e.key]);
  };

  return (
    <div className="flex items-center gap-6">
      <div
        ref={knob}
        id={id}
        role="slider"
        tabIndex={0}
        aria-valuemin={0}
        aria-valuemax={bands.length - 1}
        aria-valuenow={value}
        aria-valuetext={bands[value]}
        aria-describedby={describedBy}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
        className="knob relative size-24 shrink-0 cursor-grab touch-none select-none rounded-pill border border-ui-line bg-ink-2 active:cursor-grabbing"
      >
        {bands.map((_, i) => (
          <span
            key={i}
            aria-hidden="true"
            className={cn("knob-notch", i === value && "is-on")}
            style={{ transform: `rotate(${-SWEEP / 2 + i * step}deg) translateY(-56px)` }}
          />
        ))}
        <span aria-hidden="true" className="knob-pointer" style={{ transform: `rotate(${deg}deg)` }} />
      </div>
      <output className="font-display text-2xl" aria-hidden="true">
        {bands[value]}
      </output>
      <input type="hidden" name={name} value={bands[value]} />
    </div>
  );
}
