// Version C's glass slab (our own CSS: .c-glass and .c-glass-sheen in home/sections.css). The lime light that followed the pointer behind it (after Signup Form, Aceternity UI, free tier) is gone.
import { useEffect, useRef } from "react";
import { Ask } from "@/components/home/Ask";
import { useDirector, useSectionBuild, type Director } from "./Cursors";

/**
 * Ask for an app: the real form (components/home/Ask.tsx, unchanged, so it
 * submits to Netlify exactly as before) set on a slab of glass. `check` looks
 * the form over once and leaves; it leaves nothing behind.
 */
export function AskCard() {
  const wrap = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const sheen = useRef<HTMLDivElement>(null);
  const { cursors, run, stop } = useDirector(layer, ["check"]);

  // The sheen's endless animation pauses off screen (no compositor frames at the footer or above).
  useEffect(() => {
    const el = sheen.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) delete el.dataset.offscreen;
      else el.dataset.offscreen = "";
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const script = async (d: Director) => {
    const W = layer.current?.clientWidth ?? 1200;
    d.show("check", W * 0.9, -40);
    d.say("check", "checking the form");
    // Down the form's right edge and beside the send button, not over the
    // labels and helper text (its chip flips left near the edge).
    const form = wrap.current?.querySelector("#ask form");
    const top = d.at(form, 1, 0.04);
    await d.move("check", top.x + 16, top.y, 700);
    d.busy("check", true);
    const end = d.at(wrap.current?.querySelector("#ask button[type=submit]"), 1, 0.5);
    await d.move("check", end.x + 16, end.y, 1100);
    d.busy("check", false);
    d.say("check", "");
    await d.sleep(500);
    await d.leave("check");
  };
  useSectionBuild(wrap, run, stop, script, () => undefined);

  return (
    <div ref={wrap} className="relative pb-24">
      <div className="page-width relative">
        <div className="c-glass c-ask-slab overflow-hidden rounded-lg">
          <div ref={sheen} className="c-glass-sheen" aria-hidden="true" />
          <Ask />
        </div>
      </div>
      <div ref={layer} className="b-cursors" aria-hidden="true">
        {cursors}
      </div>
    </div>
  );
}
