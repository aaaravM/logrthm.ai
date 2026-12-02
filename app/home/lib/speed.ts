import type Lenis from "lenis";

/**
 * Type that reacts to speed: the three big
 * headings (How it works, Who builds it, Let's build; class .hw-speed) lean
 * and stretch a little with how fast the page is scrolling, and settle when it
 * stops. One spring (stiffness 220, damping 24) follows the scroll's velocity:
 * Lenis' own where it runs, the scroll's px per frame at half strength where
 * it doesn't (touch). It runs only while there is something to settle, and
 * writes only the headings on screen, on their own style: never :root, which
 * would restyle the whole page.
 *   lean  = velocity × 0.12°, at most ±5° (back when scrolling down)
 *   taller = 1 + velocity × 0.0015, at most +6%
 * Off with reduced motion or Pause motion: the headings stay as they are.
 */
const STIFF = 220;
const DAMP = 24;
const MAX_SKEW = 5;
const MAX_STRETCH = 0.06;

export function startSpeed(lenis: Lenis | null) {
  const els = [...document.querySelectorAll<HTMLElement>(".hw-speed")];
  if (!els.length) return () => {};
  const onScreen = new Set<HTMLElement>();
  let v = 0;
  let vel = 0;
  let target = 0;
  let raf = 0;
  let last = performance.now();
  let lastEvent = 0;
  let lastY = window.scrollY;
  let lastNative = performance.now();
  let written = "";

  const clear = (el: HTMLElement) => {
    el.style.removeProperty("--hw-skew");
    el.style.removeProperty("--hw-stretch");
    delete el.dataset.moving;
  };
  const write = () => {
    const skew = Math.max(-MAX_SKEW, Math.min(MAX_SKEW, v * 0.12)).toFixed(2);
    const stretch = (1 + Math.min(MAX_STRETCH, Math.abs(v) * 0.0015)).toFixed(4);
    const key = `${skew}|${stretch}`;
    if (key === written) return;
    written = key;
    for (const el of onScreen) {
      el.style.setProperty("--hw-skew", skew);
      el.style.setProperty("--hw-stretch", stretch);
      el.dataset.moving = "";
    }
  };
  const loop = (now: number) => {
    const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
    last = now;
    // No scroll news for a moment: the page has stopped.
    if (now - lastEvent > 90 || (lenis && !lenis.isScrolling)) target = 0;
    vel += (STIFF * (target - v) - DAMP * vel) * dt;
    v += vel * dt;
    if (target === 0 && Math.abs(v) < 0.01 && Math.abs(vel) < 0.05) {
      v = vel = 0;
      raf = 0;
      written = "";
      onScreen.forEach(clear);
      return;
    }
    write();
    raf = requestAnimationFrame(loop);
  };
  const kick = () => {
    lastEvent = performance.now();
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };
  const onLenis = (l: Lenis) => {
    target = l.velocity;
    kick();
  };
  const onNative = () => {
    const now = performance.now();
    const frames = Math.max(1, (now - lastNative) / 16.67);
    target = (0.5 * (window.scrollY - lastY)) / frames;
    lastY = window.scrollY;
    lastNative = now;
    kick();
  };
  const offLenis = lenis ? lenis.on("scroll", onLenis) : null;
  if (!lenis) addEventListener("scroll", onNative, { passive: true });

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = e.target as HTMLElement;
      if (e.isIntersecting) {
        onScreen.add(el);
        written = "";
      } else {
        onScreen.delete(el);
        clear(el);
      }
    }
  });
  els.forEach((el) => io.observe(el));

  return () => {
    offLenis?.();
    if (!lenis) removeEventListener("scroll", onNative);
    io.disconnect();
    cancelAnimationFrame(raf);
    els.forEach(clear);
  };
}
