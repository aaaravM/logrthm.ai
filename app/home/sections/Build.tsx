// Adapted: Text Hover Effect (Aceternity UI, free tier) · Matrix (ElevenLabs UI, MIT, 2025 Eleven Labs Inc.) · Morphing Discovery Bar + Run Action Button + Labeled Progress Indicator (Watermelon UI, MIT) · Number Ticker + Dia Text Reveal + Animated Theme Toggler's circle wipe (Magic UI, MIT) · Animated Background (Motion Primitives, MIT).
import { ArrowDown, Brush, LoaderCircle, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type MouseEvent, type RefObject } from "react";
import { Button } from "@/components/kit/Button";
import { Icon } from "@/components/kit/Icon";
import { Label } from "@/components/kit/Label";
import { HERO } from "@/content/site";
import { setBrief } from "@/lib/brief-store";
import { prefersReducedMotion } from "@/lib/device";
import { useLenis } from "@/lib/lenis-context";
import { cn } from "@/lib/utils";
import { isStill, usePrefs } from "../lib/prefs";
import { ringFly, ringRelease, ringRequest } from "../world/ring-state";
import { useDirector, useSectionBuild, type Director } from "./Cursors";
import { cosine, DEFAULT, EXAMPLES, shapeOf, type Shape, type Vec } from "./loop-math";
import { LetterSwap, Magnetic, Ticker } from "./Motion";

type Stage = "idle" | "loading" | "reading" | "painting" | "done" | "error";
type Result = { v: Vec; best: { text: string; score: number }; ms: number };

const MATCH = 0.35;

export function Build() {
  const section = useRef<HTMLElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const headline = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const loopPath = useRef<SVGPathElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const worker = useRef<Worker | null>(null);
  const job = useRef(0);
  const inputId = useId();
  const hintId = useId();
  const { cursors, run, stop } = useDirector(layer, ["type", "paint"]);
  const lenis = useLenis();
  const prefs = usePrefs();
  const still = prefs.reduced || prefs.paused;

  const [drawn, setDrawn] = useState(false);
  const [on, setOn] = useState(false);
  const [source, setSource] = useState<{ kind: "default" | "example" | "yours"; i?: number }>({ kind: "default" });
  const [vec, setVec] = useState<Vec>(DEFAULT.v);
  const [traces, setTraces] = useState<Shape[]>([]);
  const [paintKey, setPaintKey] = useState(0);
  const [text, setText] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [bytes, setBytes] = useState<{ loaded: number; total: number }>({ loaded: 0, total: 0 });
  const [firstRun, setFirstRun] = useState(true);
  const [result, setResult] = useState<Result | null>(null);
  const [empty, setEmpty] = useState(false);
  const shape = useMemo(() => shapeOf(vec), [vec]);

  // The climax: once a painting is finished it lifts off
  // its plate into a 3D glass ring in the world behind the page (world/Ring.tsx);
  // a repaint puts the SVG back first. Still, phones or no 3D: the SVG stays.
  const painted = useRef<{ key: number; v: Vec } | null>(null);
  // The visitor's own words are on their way (the model loading, reading): a painting that
  // finishes meanwhile (the default's) stays flat, so only their result lifts (2026-12-01 review).
  const waiting = useRef(false);
  const onPainted = (key: number, v: Vec) => {
    painted.current = { key, v };
    if (!isStill() && !waiting.current) ringRequest(v, plate.current);
  };
  /** The wait is over without a new painting (cancelled, an error): lift what's there. */
  const stopWaiting = () => {
    if (!waiting.current) return;
    waiting.current = false;
    if (painted.current && !isStill()) ringRequest(painted.current.v, plate.current);
  };
  const repaint = () => {
    painted.current = null;
    ringRelease();
  };
  useEffect(() => {
    if (still) ringRelease(true);
    else if (painted.current && !waiting.current) ringRequest(painted.current.v, plate.current);
  }, [still]);
  useEffect(() => () => ringRelease(true), []);

  const finish = () => {
    setOn(true);
    setDrawn(true);
  };
  // Replay: the headline and the default loop are set again (a visitor's own painting stays).
  const reset = () => {
    setOn(false);
    if (source.kind === "default") {
      repaint();
      setDrawn(false);
    }
  };

  const script = async (d: Director) => {
    const W = layer.current?.clientWidth ?? 1200;
    d.show("type", W * 0.02, -40);
    d.show("paint", W * 0.8, -40);
    d.say("type", "setting “Let’s build”");
    const a = d.at(headline.current, 0.02, 0.5);
    await d.move("type", a.x, a.y, 650);
    d.busy("type", true);
    setOn(true);
    await d.tween(1600, (t) => {
      const q = d.at(headline.current, 0.02 + t * 0.9, 0.5 + Math.sin(t * 9) * 0.15);
      d.place("type", q.x, q.y);
    });
    d.busy("type", false);
    d.say("type", "");
    // `paint` paints the default loop, its cursor riding the brush tip.
    d.say("paint", "painting the default loop");
    const path = loopPath.current;
    const len = path?.getTotalLength() ?? 0;
    const tip = (t: number) => {
      const m = path?.getScreenCTM();
      const box = layer.current?.getBoundingClientRect();
      if (!path || !m || !box) return { x: W * 0.5, y: 0 };
      const q = path.getPointAtLength(t * len);
      const s = new DOMPoint(q.x, q.y).matrixTransform(m);
      return { x: s.x - box.left, y: s.y - box.top };
    };
    const a0 = tip(0);
    await d.move("paint", a0.x, a0.y, 650);
    d.busy("paint", true);
    setDrawn(true);
    await d.tween(1600, (t) => {
      // The same ease as the stroke, so the cursor stays on the wet tip.
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const q = tip(e);
      d.place("paint", q.x, q.y);
    });
    d.busy("paint", false);
    await d.sleep(900);
    await Promise.all([d.leave("type"), d.leave("paint")]);
  };
  useSectionBuild(section, run, stop, script, finish, reset);

  useEffect(() => () => worker.current?.terminate(), []);

  /** Repaint from a stored vector (an example: nothing downloads). */
  const pick = (i: number) => {
    repaint();
    setTraces((t) => [shape, ...t].slice(0, 3));
    setVec(EXAMPLES[i].v);
    setSource({ kind: "example", i });
    setPaintKey((k) => k + 1);
    setDrawn(true);
  };

  const cancel = () => {
    worker.current?.terminate();
    worker.current = null;
    job.current += 1;
    setStage("idle");
    setBytes({ loaded: 0, total: 0 });
    stopWaiting();
  };

  const paint = (e: FormEvent) => {
    e.preventDefault();
    const words = text.trim();
    if (!words) {
      setEmpty(true);
      input.current?.focus();
      return;
    }
    setEmpty(false);
    // Your words are in the form below whatever happens next.
    setBrief(words);
    const id = ++job.current;
    waiting.current = true;
    setStage("loading");
    setResult(null);
    if (!worker.current) {
      worker.current = new Worker(new URL("./embed.worker.ts", import.meta.url), { type: "module" });
    }
    const files = new Map<string, { loaded: number; total: number }>();
    worker.current.onmessage = (m) => {
      const msg = m.data;
      if (msg.id !== id) return;
      if (msg.type === "progress") {
        files.set(msg.file ?? "model", { loaded: msg.loaded, total: msg.total });
        const sum = [...files.values()].reduce((s, f) => ({ loaded: s.loaded + f.loaded, total: s.total + f.total }), { loaded: 0, total: 0 });
        setBytes(sum);
      } else if (msg.type === "reading") {
        setStage("reading");
      } else if (msg.type === "done") {
        setStage("painting");
        setFirstRun(false);
        const v = msg.v as Vec;
        const scored = EXAMPLES.map((x) => ({ text: x.text, score: cosine(v, x.v) })).sort((a, b) => b.score - a.score);
        window.setTimeout(() => {
          if (job.current !== id) return;
          waiting.current = false;
          repaint();
          setTraces((t) => [shape, ...t].slice(0, 3));
          setVec(v);
          setSource({ kind: "yours" });
          setPaintKey((k) => k + 1);
          setResult({ v, best: scored[0], ms: Math.round(msg.runMs) });
          setStage("done");
        }, 350);
      } else if (msg.type === "error") {
        setStage("error");
        stopWaiting();
      }
    };
    worker.current.postMessage({ id, text: words });
  };

  /** Hand-off: a circle wipes in the form, already filled, with focus on "Your name". */
  const handoff = (e: MouseEvent<HTMLElement>) => {
    e.preventDefault();
    const words = text.trim();
    if (words) setBrief(words);
    const x = e.clientX || window.innerWidth / 2;
    const y = e.clientY || window.innerHeight / 2;
    const go = () => {
      const ask = document.getElementById("ask");
      if (!ask) return;
      if (lenis) lenis.scrollTo(ask, { immediate: true, force: true });
      else ask.scrollIntoView();
    };
    const focusName = () => document.querySelector<HTMLElement>('#ask [data-field="name"] input')?.focus({ preventScroll: true });
    // The climax: the ring flies down into the Ask card with the scroll, and the card catches it.
    const ask = document.getElementById("ask");
    if (ask && !isStill() && !prefersReducedMotion()) {
      let landed = false;
      const land = () => {
        if (landed) return;
        landed = true;
        focusName();
      };
      if (ringFly(land)) {
        // The ring lifts off in the clear first; the page glides to the form a beat later.
        window.setTimeout(() => {
          if (lenis) lenis.scrollTo(ask, { duration: 1.1, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), force: true });
          else ask.scrollIntoView({ behavior: "smooth" });
        }, 220);
        // Whatever happens on the way (a wheel, a resize), the form has focus by then.
        window.setTimeout(land, 1600);
        return;
      }
    }
    const vt = (document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } }).startViewTransition;
    if (!vt || prefersReducedMotion()) {
      go();
      window.setTimeout(focusName, 60);
      return;
    }
    const t = vt.call(document, go);
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    t.ready
      .then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          { duration: 760, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => undefined);
    t.finished.then(focusName, focusName);
  };

  const busy = stage === "loading" || stage === "reading" || stage === "painting";
  const label =
    stage === "loading" ? "loading the model" : stage === "reading" ? "reading your words" : stage === "painting" ? "painting" : stage === "done" ? "Paint again" : "Paint yours";
  const matched = result && result.best.score >= MATCH;
  const sourceLine =
    source.kind === "default"
      ? `painted from “${DEFAULT.text}”`
      : source.kind === "example"
        ? "example · stored numbers, nothing downloaded"
        : "painted from your words, on this device";

  return (
    <section ref={section} id="lets-build" aria-labelledby="b-build" className="section-pad relative">
      <h2 id="b-build" className="sr-only">
        Let’s build something for your business.
      </h2>
      <div className="page-grid gap-y-12">
        <div className="col-span-full" aria-hidden="true">
          <div ref={headline} className="hw-speed">
            <HoverHeadline on={on} />
          </div>
          <p className="mt-2 font-display text-2xl italic text-dim">something for your business.</p>
        </div>

        {/* Examples: they repaint from stored numbers, so nothing downloads. */}
        <div className="col-span-full flex flex-col gap-4 lg:col-span-4">
          <Label as="h3">examples</Label>
          <Chips active={source.kind === "example" ? source.i : undefined} onPick={pick} />
          <p className="text-sm text-dim">Examples, turned into numbers ahead of time by the same model.</p>
        </div>

        {/* The painting, with the glass input bar over its foot. */}
        <div className="col-span-full lg:col-span-5">
          <figure className="relative">
            <div ref={plate} className="b-plate b-paint-plate relative mx-auto aspect-square w-full max-w-loop overflow-hidden lg:max-w-none">
              <Painting shape={shape} traces={traces} drawn={drawn} paintKey={paintKey} pathRef={loopPath} onPainted={() => onPainted(paintKey, vec)} />
              <Label className="absolute top-4 left-4">{sourceLine}</Label>
            </div>
            <form
              onSubmit={paint}
              className="b-glass-bar relative z-10 mx-auto -mt-8 flex w-full max-w-lead flex-col items-stretch gap-2 rounded-lg p-2 sm:flex-row sm:items-center sm:rounded-pill lg:w-11/12"
            >
              <label htmlFor={inputId} className="sr-only">
                Your problem, in your own words
              </label>
              <input
                ref={input}
                id={inputId}
                value={text}
                maxLength={240}
                onChange={(e) => {
                  setText(e.target.value);
                  if (empty) setEmpty(false);
                }}
                placeholder="What’s slow, manual or missing?"
                aria-invalid={empty || undefined}
                aria-describedby={hintId}
                // Its ring is drawn on the glass bar round it (.b-glass-bar:has(input:focus-visible)).
                // In a column (phones) flex-1 would squash it to 22 px: it keeps 44 px there.
                className="h-11 min-w-0 flex-none bg-transparent sm:flex-1 px-4 text-base text-paper placeholder:text-dim focus-visible:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className={cn(
                  "relative inline-flex h-11 shrink-0 items-center justify-center gap-2 overflow-hidden rounded-pill px-6 text-base font-medium transition-[background-color,color,width] dur-3 ease-enter",
                  busy ? "bg-ink-3 text-paper" : "bg-paper text-ink hover:bg-lime-2 hover:text-on-lime",
                )}
              >
                <Icon icon={busy ? LoaderCircle : Brush} size={16} className={cn(busy && "b-spin")} />
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={label} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }} transition={{ duration: 0.22 }}>
                    {label}
                  </motion.span>
                </AnimatePresence>
              </button>
            </form>
            <div id={hintId} className="mx-auto mt-4 flex max-w-lead flex-col gap-3 text-sm text-dim lg:w-11/12">
              {/* One live region, always in the page; only its words change. */}
              <p role="status" className="text-paper empty:sr-only">
                {empty ? "Type a sentence first." : stage === "error" ? "The model didn’t load here, so nothing was painted. Your words are already in the form below." : ""}
              </p>
              {firstRun && !busy && stage !== "error" ? (
                <p>
                  Downloads under 30 MB once, then it’s cached.<span className="md:hidden"> Wi‑Fi recommended.</span>
                </p>
              ) : null}
              {stage === "loading" ? <Progress loaded={bytes.loaded} total={bytes.total} onCancel={cancel} /> : null}
            </div>
          </figure>
        </div>

        {/* The 384 numbers behind whatever is painted. */}
        <div className="col-span-full flex flex-col gap-4 lg:col-span-3">
          <Label as="h3">384 numbers</Label>
          <Matrix v={vec} />
          <p className="text-sm text-dim">Each dot is one of the numbers the painting comes from. Lime is above zero.</p>
        </div>

        <div className="col-span-full flex flex-col gap-6 lg:col-span-8 lg:col-start-5">
          <div aria-live="polite" className="min-h-16">
            {result ? (
              matched ? (
                <p className="font-display text-2xl text-balance">
                  <span className="b-dia" key={paintKey}>
                    Closest example: {result.best.text}
                  </span>
                </p>
              ) : (
                <p className="font-display text-2xl text-balance">Nothing here matched closely. Tell Aarav about it below.</p>
              )
            ) : null}
          </div>
          {result ? (
            <details className="group rounded-md border border-rule p-4">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-paper">
                Why this?
                <Icon icon={ArrowDown} size={16} className="transition-transform dur-2 group-open:rotate-180" />
              </summary>
              <p className="mt-3 max-w-lead text-sm text-dim">
                Your words became 384 numbers. Each example was turned into numbers the same way, ahead of time. The closest example scored{" "}
                <Ticker value={result.best.score} className="text-paper" /> (1 would mean identical numbers). The model picked the example; it didn’t write it.
                all-MiniLM-L6-v2 · {result.ms} ms on this device.
              </p>
            </details>
          ) : null}
          <p className="max-w-lead text-sm text-dim">
            Runs on your device. A small AI model turns your words into 384 numbers, and our code paints the loop from them. Close problems paint close loops.
            Nothing you type leaves this page unless you send the form.
          </p>
          <div>
            <Magnetic>
              <Button href="#ask" variant="primary" size="lg" onClick={handoff} className="b-swap-host">
                <LetterSwap text={HERO.cta} />
              </Button>
            </Magnetic>
          </div>
        </div>
      </div>
      <div ref={layer} className="b-cursors" aria-hidden="true">
        {cursors}
      </div>
    </section>
  );
}

/** "Let's build": drawn in outline, filled with paper, a lime stroke following the pointer inside the letters. */
function HoverHeadline({ on }: { on: boolean }) {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const text = useRef<SVGTextElement>(null);
  const [bb, setBb] = useState({ x: 0, y: 0, w: 900, h: 190 });
  const box = `${bb.x - 6} ${bb.y - 6} ${bb.w + 12} ${bb.h + 12}`;
  const [ptr, setPtr] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const measure = () => {
      const b = text.current?.getBBox();
      if (b && b.width) setBb({ x: b.x, y: b.y, w: b.width, h: b.height });
    };
    measure();
    document.fonts?.ready.then(measure);
  }, []);
  const move = (e: { clientX: number; clientY: number }) => {
    const s = svg.current;
    const m = s?.getScreenCTM();
    if (!s || !m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    setPtr({ x: p.x, y: p.y });
  };
  return (
    <svg ref={svg} viewBox={box} className="b-hover-text block h-auto w-full" data-on={on} onPointerMove={move} onPointerLeave={() => setPtr(null)}>
      <defs>
        <radialGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" cx={ptr?.x ?? -999} cy={ptr?.y ?? -999} r="170">
          <stop offset="0" stopColor="white" />
          <stop offset="1" stopColor="black" />
        </radialGradient>
        <mask id={`${id}-m`}>
          <rect x="-2000" y="-2000" width="6000" height="6000" fill={`url(#${id}-g)`} />
        </mask>
        {/* `type` sets it left to right: a clip that opens behind the I-beam. */}
        <clipPath id={`${id}-c`}>
          <rect className="b-ol-clip" x={bb.x - 12} y={bb.y - 40} width={bb.w + 24} height={bb.h + 80} />
        </clipPath>
      </defs>
      {/* Strokes sit under the fill (paint-order), so the variable font's
          overlapping contours never show; only the outer edge glows. */}
      <g clipPath={`url(#${id}-c)`}>
        <text ref={text} x="0" y="150" className="b-ol">
          Let’s build
        </text>
        <text x="0" y="150" fill="var(--color-paper)" stroke="var(--color-lime)" strokeWidth="9" strokeLinejoin="round" paintOrder="stroke" mask={`url(#${id}-m)`}>
          Let’s build
        </text>
      </g>
    </svg>
  );
}

/** The example chips, with a highlight that slides to the one under the pointer. */
function Chips({ active, onPick }: { active?: number; onPick: (i: number) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? active ?? null;
  return (
    <ul className="flex flex-col gap-1" onPointerLeave={() => setHover(null)}>
      {EXAMPLES.map((x, i) => (
        <li key={x.text}>
          <button
            type="button"
            onClick={() => onPick(i)}
            onPointerEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            aria-pressed={active === i}
            className={cn(
              "relative flex min-h-11 w-full items-center gap-3 rounded-md px-4 py-3 text-left text-base transition-colors dur-2",
              active === i ? "text-paper" : "text-dim hover:text-paper",
            )}
          >
            {shown === i ? (
              <motion.span layoutId="b-chip" className="absolute inset-0 rounded-md bg-ink-3" transition={{ type: "spring", stiffness: 320, damping: 30 }} />
            ) : null}
            <span className={cn("relative size-2 shrink-0 rounded-pill", active === i ? "bg-lime" : "bg-ui-line")} />
            <span className="relative">{x.text}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The loop itself: paper, painted at brush speed, the previous shapes left as 1 px dim traces. */
function Painting({
  shape,
  traces,
  drawn,
  paintKey,
  pathRef,
  onPainted,
}: {
  shape: Shape;
  traces: Shape[];
  drawn: boolean;
  paintKey: number;
  pathRef: RefObject<SVGPathElement | null>;
  /** The stroke has finished painting. */
  onPainted: () => void;
}) {
  const reduce = usePrefs().reduced;
  const dur = reduce ? 0 : 1.6;
  // Hidden until painting starts: a zero-length round-capped path would show as a dot.
  const draw = drawn
    ? {
        initial: { pathLength: 0, opacity: 0 },
        animate: { pathLength: 1, opacity: 1 },
        transition: { duration: dur, ease: [0.45, 0, 0.25, 1] as const, opacity: { duration: 0.08 } },
      }
    : { initial: { pathLength: 0, opacity: 0 }, animate: { pathLength: 0, opacity: 0 } };
  return (
    <svg viewBox="0 0 400 400" className="absolute inset-0 size-full" aria-hidden="true">
      {traces.map((t, i) => (
        <path key={`${i}-${t.d.length}`} d={t.d} fill="none" stroke="var(--color-dim)" strokeWidth="1" opacity={0.5 - i * 0.14} />
      ))}
      {/* b-paint-main: hidden while the painting is lifted into the world's ring (sections.css). */}
      <g key={paintKey} className="b-paint-main">
        <motion.path
          ref={pathRef}
          d={shape.d}
          fill="none"
          stroke="var(--color-paper)"
          strokeWidth={shape.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          {...draw}
          onAnimationComplete={() => {
            if (drawn) onPainted();
          }}
        />
        {/* Bristle streaks: thin strokes riding the wide one. */}
        {[-0.3, 0.28].map((o, i) => (
          <motion.path
            key={i}
            d={shape.d}
            fill="none"
            stroke="var(--color-ink)"
            strokeOpacity={0.06 + shape.bristle * 0.08}
            strokeWidth={0.8}
            transform={`translate(${o * shape.width * 0.45} ${o * shape.width * 0.25})`}
            {...draw}
          />
        ))}
      </g>
    </svg>
  );
}

/** Matrix: 384 dots, 16 rows of 24, lit in a sweep. */
function Matrix({ v }: { v: Vec }) {
  return (
    <div className="b-matrix" aria-hidden="true">
      {v.map((x, i) => {
        const o = Math.min(1, 0.14 + Math.abs(x) * 9);
        const row = Math.floor(i / 24);
        const col = i % 24;
        return (
          <i
            key={i}
            style={{
              ["--o" as string]: o,
              ["--k" as string]: 0.35 + 0.65 * o,
              ["--c" as string]: x > 0 ? "var(--color-lime)" : "var(--color-paper)",
              ["--d" as string]: `${(row + col) * 9}ms`,
            }}
          />
        );
      })}
    </div>
  );
}

/** Real bytes of the model files, with Cancel. */
function Progress({ loaded, total, onCancel }: { loaded: number; total: number; onCancel: () => void }) {
  const pct = total ? Math.min(100, (loaded / total) * 100) : 0;
  const mb = (b: number) => (b / 1048576).toFixed(1);
  return (
    <div className="flex flex-col gap-2" role="status">
      <div className="flex items-center justify-between gap-4">
        <span className="mono text-label text-paper">{total ? `${mb(loaded)} of ${mb(total)} MB` : "starting"}</span>
        <button type="button" onClick={onCancel} className="inline-flex min-h-11 items-center gap-1 text-paper underline underline-optical">
          <Icon icon={X} size={16} />
          Cancel
        </button>
      </div>
      <div className="h-2 overflow-hidden rounded-pill bg-ink-3">
        <motion.div className="h-full rounded-pill bg-lime" animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 120, damping: 24 }} />
      </div>
    </div>
  );
}
