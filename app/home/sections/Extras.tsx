// Adapted: Scroll Index (Kokonut UI, MIT) · Halo Switch look on a native role="switch" (Cult UI, MIT, 2023 Jordan-Gilliam).
import { RotateCcw } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Icon } from "@/components/kit/Icon";
import { useLenis } from "@/lib/lenis-context";
import { cn } from "@/lib/utils";
import { setAgentsHidden, setPaused, usePrefs } from "../lib/prefs";

const SECTIONS = [
  { id: "how-it-works", label: "How it works" },
  { id: "who", label: "Who builds it" },
  { id: "lets-build", label: "Let’s build" },
  { id: "ask", label: "Ask for an app" },
];

/** One tick per section on the right edge, a lime dot on the current one. Desktop, after the wave. */
export function Rail() {
  const lenis = useLenis();
  const [current, setCurrent] = useState<string | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCurrent(e.target.id);
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    });
    // Shown once the green has reached the top (Home sets data-home-zone).
    const read = () => setOn(document.documentElement.dataset.homeZone === "green");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-home-zone"] });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);
  return (
    // Off (before the green reaches the top, and over the footer): inert, so it is
    // out of the tab order and the accessibility tree, not just transparent.
    <nav aria-label="Sections" className="b-rail" data-on={on} inert={!on}>
      {SECTIONS.map((s) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          aria-current={current === s.id ? "true" : undefined}
          onClick={(e) => {
            const el = document.getElementById(s.id);
            if (!lenis || !el) return;
            e.preventDefault();
            lenis.scrollTo(el, { offset: -24 });
          }}
        >
          <span className="text-sm">{s.label}</span>
          <i aria-hidden="true" />
        </a>
      ))}
    </nav>
  );
}

function Switch({ label, checked, onChange, locked }: { label: string; checked: boolean; onChange: (v: boolean) => void; locked?: string }) {
  const noteId = useId();
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-disabled={locked ? true : undefined}
        aria-describedby={locked ? noteId : undefined}
        onClick={() => {
          if (!locked) onChange(!checked);
        }}
        className={cn("group inline-flex min-h-11 items-center gap-3 text-sm text-paper", locked && "cursor-not-allowed")}
      >
        <span className={cn("relative h-6 w-11 rounded-pill border transition-colors dur-2", checked ? "border-lime bg-lime" : "border-ui-line bg-ink")}>
          <span
            className={cn(
              "absolute top-1 left-1 size-4 rounded-pill transition-[transform,background-color,box-shadow] dur-3 ease-enter",
              checked ? "translate-x-5 bg-ink" : "bg-paper",
              "group-hover:shadow-float",
            )}
          />
        </span>
        {label}
      </button>
      {locked ? (
        <span id={noteId} className="text-sm text-dim">
          {locked}
        </span>
      ) : null}
    </span>
  );
}

/** Replay the build, Hide cursors, Pause motion (the footer's switches, kept on this page). */
export function Controls({ onReplay }: { onReplay: () => void }) {
  const prefs = usePrefs();
  return (
    <div className="page-width flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-rule py-6">
      <button type="button" onClick={onReplay} className="inline-flex min-h-11 items-center gap-2 text-sm text-paper underline-optical hover:underline">
        <Icon icon={RotateCcw} size={16} />
        Replay the build
      </button>
      <Switch label="Hide cursors" checked={prefs.agentsHidden} onChange={setAgentsHidden} />
      {/* Reduced motion keeps the page still whatever this says, so the switch shows it on and says why. */}
      <Switch
        label="Pause motion"
        checked={prefs.paused || prefs.reduced}
        onChange={setPaused}
        locked={prefs.reduced ? "Your device asks for less motion, so it stays paused." : undefined}
      />
    </div>
  );
}
