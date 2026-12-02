import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Label } from "@/components/kit/Label";
import { prefersReducedMotion } from "@/lib/device";
import { setScene } from "@/lib/scene-store";
import { LoopDraw } from "./LoopDraw";

const DAMPING = 1.5; // 1/s: how fast a spin dies down
const STOP = 0.06; // rad/s: below this the loop has come to rest

/**
 * The 404's throwable loop: drag or flick it and it spins with real inertia
 * and damping. Same physics on every tier (the SVG turns; the 3D loop sitting
 * here takes the same angle).
 */
export function ThrowableLoop() {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const state = useRef({ angle: 0, v: 0, last: 0, t: 0, dragging: false, raf: 0 });
  const [degrees, setDegrees] = useState(0);

  const apply = () => {
    const s = state.current;
    if (inner.current) inner.current.style.transform = `rotate(${s.angle}rad)`;
    setScene({ toyAngle: s.angle });
  };

  const settle = () => {
    const deg = Math.round(((((state.current.angle * 180) / Math.PI) % 360) + 360) % 360);
    setDegrees(deg);
  };

  const spin = () => {
    const s = state.current;
    cancelAnimationFrame(s.raf);
    let prev = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      s.angle += s.v * dt;
      s.v *= Math.exp(-DAMPING * dt);
      apply();
      if (Math.abs(s.v) > STOP) s.raf = requestAnimationFrame(step);
      else settle();
    };
    s.raf = requestAnimationFrame(step);
  };

  const angleAt = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    const s = state.current;
    cancelAnimationFrame(s.raf);
    s.dragging = true;
    s.last = angleAt(e);
    s.t = e.timeStamp;
    s.v = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = state.current;
    if (!s.dragging) return;
    const a = angleAt(e);
    let d = a - s.last;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    const dt = Math.max(0.001, (e.timeStamp - s.t) / 1000);
    s.angle += d;
    s.v = s.v * 0.6 + (d / dt) * 0.4; // smoothed angular velocity
    s.last = a;
    s.t = e.timeStamp;
    apply();
  };
  const onUp = () => {
    const s = state.current;
    if (!s.dragging) return;
    s.dragging = false;
    if (prefersReducedMotion()) {
      s.v = 0;
      settle();
    } else spin();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const dir = e.key === "ArrowRight" ? 1 : -1;
    const s = state.current;
    if (prefersReducedMotion()) {
      s.angle += (dir * Math.PI) / 4;
      apply();
      settle();
    } else {
      s.v += dir * 7;
      spin();
    }
  };

  useEffect(() => {
    const s = state.current;
    setScene({ loopProgress: 0.93, toyAngle: 0 });
    return () => {
      cancelAnimationFrame(s.raf);
      setScene({ loopProgress: 1, toyAngle: 0 });
    };
  }, []);

  return (
    <figure className="flex flex-col gap-4">
      <div
        ref={box}
        data-loop-anchor="toy"
        // A rotary control: value = its angle.
        role="slider"
        tabIndex={0}
        aria-label="The logrthm.ai loop, left open. Drag or flick it to spin it; arrow keys spin it too."
        aria-valuemin={0}
        aria-valuemax={359}
        aria-valuenow={degrees}
        aria-valuetext={`${degrees} degrees`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
        className="relative aspect-square w-full max-w-loop cursor-grab touch-none select-none rounded-lg active:cursor-grabbing"
      >
        <div ref={inner} className="loop-fallback size-full">
          <LoopDraw progress={0.93} />
        </div>
      </div>
      <figcaption className="flex flex-col gap-2">
        <Label tone="paper">flick the loop</Label>
      </figcaption>
    </figure>
  );
}
