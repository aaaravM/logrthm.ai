import type Lenis from "lenis";
import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useLocation } from "react-router";
import { LenisContext } from "./lenis-context";
import { setScene } from "./scene-store";

const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeReduced(cb: () => void) {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/**
 * Lenis smooth scroll for fine pointers only. Touch keeps native scrolling, and
 * reduced motion keeps the browser default, including when it's switched on
 * mid-visit. Either way, scroll progress is written to the scene store so the
 * 3D camera can follow it.
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  const { pathname } = useLocation();

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const writeProgress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setScene({ scroll: max > 0 ? window.scrollY / max : 0 });
    };

    if (!fine || reduced) {
      window.addEventListener("scroll", writeProgress, { passive: true });
      writeProgress();
      return () => window.removeEventListener("scroll", writeProgress);
    }

    // Lenis is only downloaded where it runs (fine pointers, motion allowed).
    let instance: Lenis | null = null;
    let raf = 0;
    let cancelled = false;
    import("lenis").then(({ default: LenisCtor }) => {
      if (cancelled) return;
      // Anchor clearance comes from html's scroll-padding-top (Lenis reads it),
      // so native, router and Lenis anchor scrolls all land in the same place.
      instance = new LenisCtor({ lerp: 0.1, smoothWheel: true, anchors: true });
      instance.on("scroll", writeProgress);
      const loop = (t: number) => {
        instance?.raf(t);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      // Publish the instance (palette, menu and loader stop it while open).
      setLenis(instance);
      writeProgress();
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      instance?.destroy();
      setLenis(null);
    };
  }, [reduced]);

  // A page change mid-glide: stop the glide where it is, so its next frame
  // can't drag the new page away from where the router puts it. stop() and
  // start() both reset Lenis to the real scroll position without swallowing
  // the next native scroll event, so the router's scroll (it runs right after
  // this) syncs Lenis too. Skipped while something else holds Lenis stopped.
  useLayoutEffect(() => {
    if (!lenis || lenis.isStopped) return;
    lenis.stop();
    lenis.start();
  }, [pathname, lenis]);
  // And once more after the router has scrolled (passive effects run after
  // every layout effect, ScrollRestoration's included): if a glide had just
  // finished, Lenis swallows that one scroll event, so read the position here.
  useEffect(() => {
    if (!lenis || lenis.isStopped) return;
    lenis.stop();
    lenis.start();
  }, [pathname, lenis]);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}
