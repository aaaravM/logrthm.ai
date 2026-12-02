import { useEffect, useRef } from "react";
import { setScene } from "./scene-store";

/**
 * One lime fill on screen at a time (DESIGN.md §1). Every primary Button
 * reports whether it is in view; the header CTA turns secondary while any of
 * them is. The count lives in the scene store as `limeOnScreen` (null until
 * the first measurement, so the prerendered header can make a safe guess).
 */
let visible = 0;

export function useLimeClaim<T extends Element>(enabled: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    let counted = false;
    let live = true;
    const io = new IntersectionObserver(
      (entries) => {
        // Entries queue up during long tasks: only the latest one is the truth.
        const e = entries[entries.length - 1];
        if (!live) return;
        if (e.isIntersecting !== counted) {
          counted = e.isIntersecting;
          visible += counted ? 1 : -1;
        }
        setScene({ limeOnScreen: visible });
      },
      // Any visible pixel counts: a sliver of lime at the screen's edge is
      // still a second fill beside the header's. A threshold of 0 also fires
      // when a late layout change (a font swap) moves a button into view.
      { threshold: 0 },
    );
    io.observe(el);
    return () => {
      live = false;
      io.disconnect();
      if (counted) visible -= 1;
      setScene({ limeOnScreen: visible });
    };
  }, [enabled]);
  return ref;
}
