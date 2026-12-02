/**
 * The visitor's pointer over the opening, -1..1 on both axes (y up), eased.
 * Written from window events (the title and cursors sit above the canvas, so
 * the canvas never sees the pointer itself). Touch: the last touch, and a slow
 * drift of its own when nobody touches.
 */
export const pointer = { x: 0, y: 0 };

export function trackPointer(stage: HTMLElement) {
  const target = { x: 0, y: 0 };
  let touch = false;
  let raf = 0;
  let last = performance.now();
  const onMove = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    touch = e.pointerType === "touch";
    target.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    target.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const tick = (t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    const k = 1 - Math.exp(-6 * dt);
    pointer.x += (target.x - pointer.x) * k;
    pointer.y += (target.y - pointer.y) * k;
    if (touch) {
      // Lean toward the last touch, then let it wander back slowly.
      target.x *= 1 - dt * 0.15;
      target.y *= 1 - dt * 0.15;
    }
    raf = requestAnimationFrame(tick);
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onMove, { passive: true });
  raf = requestAnimationFrame(tick);
  return () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onMove);
    cancelAnimationFrame(raf);
  };
}
