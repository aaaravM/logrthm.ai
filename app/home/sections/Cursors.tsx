// Smooth Cursor (springs) and Typing Animation, Magic UI, MIT ("Copyright (c) Magic UI"); Following Pointer chip, Aceternity UI, free tier.
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from "motion/react";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { getPrefs, subscribePrefs } from "../lib/prefs";
import { CursorFace, type AgentId } from "../ui/CursorFace";

export type Agent = AgentId;
const AGENTS: Agent[] = ["layout", "type", "paint", "check"];
const SPRING = { type: "spring" as const, stiffness: 120, damping: 20, mass: 0.9 };

type Talk = { text: string; busy: boolean; shown: boolean };

/** Typed at about 45 characters a second (the bubble rules in ui/agents-engine.ts). */
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setN(i);
      if (i >= text.length) window.clearInterval(id);
    }, 1000 / 45);
    return () => {
      window.clearInterval(id);
      setN(0);
    };
  }, [text]);
  return (
    <span className="inline-grid">
      <span className="invisible col-start-1 row-start-1">{text}</span>
      <span className="col-start-1 row-start-1">{text.slice(0, n)}</span>
    </span>
  );
}

/** One named cursor of a section: the shared face (ui/CursorFace), moved on springs. */
function AgentCursor({ agent, x, y, talk }: { agent: Agent; x: MotionValue<number>; y: MotionValue<number>; talk: Talk }) {
  const ref = useRef<HTMLDivElement>(null);
  // Near the right edge the chip sits to the left of the pointer, so it never runs off screen.
  const [flip, setFlip] = useState(false);
  // Never past the layer's edges, whatever moves it (a phone is narrower than any script expects).
  const cx = useTransform(x, (v) => {
    const w = ref.current?.parentElement?.clientWidth ?? 0;
    return w > 0 ? Math.min(Math.max(v, 8), w - 28) : v;
  });
  useMotionValueEvent(cx, "change", (v) => {
    const w = ref.current?.parentElement?.clientWidth ?? 0;
    // Flip only when the right side is short of room and the left side has more.
    setFlip(w > 0 && v + 280 > w && v > w - v);
  });
  return (
    <motion.div ref={ref} className="b-cursor" style={{ x: cx, y }} data-shown={talk.shown} data-flip={flip} data-busy={talk.busy}>
      <CursorFace agent={agent}>
        {talk.text ? (
          <span className="hc-say mono text-label">
            <Typed key={talk.text} text={talk.text} />
          </span>
        ) : null}
      </CursorFace>
    </motion.div>
  );
}

class Aborted extends Error {}

export type Director = {
  /** Spring the cursor to a point (layer px); resolves when it has about arrived. */
  move: (a: Agent, x: number, y: number, ms?: number) => Promise<void>;
  /** Put the cursor exactly here (brush tips, I-beams). */
  place: (a: Agent, x: number, y: number) => void;
  say: (a: Agent, text: string) => void;
  busy: (a: Agent, on: boolean) => void;
  show: (a: Agent, x: number, y: number) => void;
  leave: (a: Agent) => Promise<void>;
  sleep: (ms: number) => Promise<void>;
  /** Run fn every frame for ms, with t going 0 → 1. */
  tween: (ms: number, fn: (t: number) => void) => Promise<void>;
  /** A point inside an element, in layer px. */
  at: (el: Element | null | undefined, fx?: number, fy?: number) => { x: number; y: number };
  signal: AbortSignal;
};

/**
 * Plays a cursor script on a layer. Returns the cursors to render and a
 * `run` that starts a script; `stop` aborts it (the caller finishes the work).
 */
export function useDirector(layer: RefObject<HTMLElement | null>, agents: Agent[] = AGENTS) {
  const xs = {
    layout: useMotionValue(-200),
    type: useMotionValue(-200),
    paint: useMotionValue(-200),
    check: useMotionValue(-200),
  };
  const ys = {
    layout: useMotionValue(-200),
    type: useMotionValue(-200),
    paint: useMotionValue(-200),
    check: useMotionValue(-200),
  };
  const [talk, setTalk] = useState<Record<Agent, Talk>>(() =>
    Object.fromEntries(AGENTS.map((a) => [a, { text: "", busy: false, shown: false }])) as Record<Agent, Talk>,
  );
  const ctl = useRef<AbortController | null>(null);

  const api = useMemo(() => {
    const patch = (a: Agent, p: Partial<Talk>) => setTalk((t) => ({ ...t, [a]: { ...t[a], ...p } }));
    const make = (signal: AbortSignal): Director => {
      const sleep = (ms: number) =>
        new Promise<void>((res, rej) => {
          if (signal.aborted) return rej(new Aborted());
          const t = window.setTimeout(res, ms);
          signal.addEventListener("abort", () => {
            window.clearTimeout(t);
            rej(new Aborted());
          });
        });
      const tween = (ms: number, fn: (t: number) => void) =>
        new Promise<void>((res, rej) => {
          const start = performance.now();
          let raf = 0;
          const tick = (now: number) => {
            if (signal.aborted) return rej(new Aborted());
            const t = Math.min(1, (now - start) / ms);
            fn(t);
            if (t < 1) raf = requestAnimationFrame(tick);
            else res();
          };
          raf = requestAnimationFrame(tick);
          signal.addEventListener("abort", () => {
            cancelAnimationFrame(raf);
            rej(new Aborted());
          });
        });
      // Keep the arrow on the layer: on a phone a target near the right edge would
      // park the cursor past it, clipped. (Its chip flips left near the edge.)
      const clampX = (x: number) => {
        const w = layer.current?.clientWidth ?? 0;
        return w > 0 ? Math.min(Math.max(x, 8), w - 28) : x;
      };
      const at = (el: Element | null | undefined, fx = 0.5, fy = 0.5) => {
        const box = layer.current?.getBoundingClientRect();
        const r = el?.getBoundingClientRect();
        if (!box || !r) return { x: 0, y: 0 };
        return { x: r.left - box.left + r.width * fx, y: r.top - box.top + r.height * fy };
      };
      return {
        signal,
        sleep,
        tween,
        at,
        move: (a, x, y, ms = 650) => {
          if (!signal.aborted) {
            animate(xs[a], clampX(x), SPRING);
            animate(ys[a], y, SPRING);
          }
          // Callers may fire and forget a move: never leave its rejection unhandled.
          const done = sleep(ms);
          done.catch(() => undefined);
          return done;
        },
        place: (a, x, y) => {
          xs[a].set(clampX(x));
          ys[a].set(y);
        },
        say: (a, text) => patch(a, { text }),
        busy: (a, on) => patch(a, { busy: on }),
        show: (a, x, y) => {
          xs[a].set(clampX(x));
          ys[a].set(y);
          patch(a, { shown: true });
        },
        leave: async (a) => {
          const h = layer.current?.clientHeight ?? 800;
          patch(a, { busy: false });
          animate(ys[a], h + 80, { duration: 0.6, ease: [0.55, 0, 1, 0.45] });
          await sleep(620);
          patch(a, { shown: false, text: "" });
        },
      };
    };
    return {
      run: (script: (d: Director) => Promise<void>) => {
        ctl.current?.abort();
        const c = new AbortController();
        ctl.current = c;
        return script(make(c.signal)).then(
          () => true,
          (e) => {
            if (e instanceof Aborted) return false;
            throw e;
          },
        );
      },
      stop: () => {
        ctl.current?.abort();
        setTalk(Object.fromEntries(AGENTS.map((a) => [a, { text: "", busy: false, shown: false }])) as Record<Agent, Talk>);
      },
    };
    // The motion values are stable for the component's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer]);

  useEffect(() => () => ctl.current?.abort(), []);

  const cursors = (
    <>
      {agents.map((a) => (
        <AgentCursor key={a} agent={a} x={xs[a]} y={ys[a]} talk={talk[a]} />
      ))}
    </>
  );
  return { cursors, ...api };
}

/**
 * A section is built the first time it comes into view: at most two cursors
 * finish it, then `finish` makes it final. Reduced motion, Hide cursors and
 * scrolling past it all finish at once (the finishes themselves still play).
 * "Replay the build" calls `reset` and arms it again for its next view.
 */
export function useSectionBuild(
  section: RefObject<HTMLElement | null>,
  run: (script: (d: Director) => Promise<void>) => Promise<boolean>,
  stop: () => void,
  script: (d: Director) => Promise<void>,
  finish: () => void,
  reset?: () => void,
) {
  const state = useRef<"idle" | "running" | "done">("idle");
  const latest = useRef({ script, finish, reset });
  useEffect(() => {
    latest.current = { script, finish, reset };
  });
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const done = () => {
      if (state.current === "done") return;
      state.current = "done";
      stop();
      latest.current.finish();
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (state.current === "done") return;
        if (e.isIntersecting && state.current === "idle") {
          const p = getPrefs();
          if (p.reduced || p.agentsHidden) return done();
          state.current = "running";
          run(latest.current.script).then((completed) => {
            if (completed) done();
          });
        } else if (!e.isIntersecting && state.current === "running") {
          // Scrolled past before it finished: complete it instantly.
          done();
        }
      },
      { rootMargin: "-25% 0px -25% 0px" },
    );
    io.observe(el);
    // Replay: back to the draft, and play again the next time it comes into view.
    let replay = getPrefs().replay;
    const off = subscribePrefs(() => {
      const r = getPrefs().replay;
      if (r === replay) return;
      replay = r;
      stop();
      state.current = "idle";
      latest.current.reset?.();
      io.unobserve(el);
      io.observe(el);
    });
    return () => {
      io.disconnect();
      off();
    };
  }, [section, run, stop]);
}
