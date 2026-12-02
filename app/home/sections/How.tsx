// Adapted: Sticky Scroll Reveal + Pointer Highlight (Aceternity UI, free tier) · SVG Draw On Scroll (SmoothUI, MIT, 2024 Eduardo Calvo) · Discrete Tabs (Watermelon UI, MIT, 2025-present Watermelon Contributors) · Marker Text (Kokonut UI, MIT) · Illustration Comment Bubble (Cult UI, MIT, 2023 Jordan-Gilliam) · Border Beam (Magic UI, MIT).
import { Check, Package, UserCheck } from "lucide-react";
import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/kit/Icon";
import { Label } from "@/components/kit/Label";
import { HOW_IT_WORKS } from "@/content/site";
import { useLenis } from "@/lib/lenis-context";
import { cn } from "@/lib/utils";
import { useDirector, useSectionBuild, type Director } from "./Cursors";
import { Beam, ScrollWords } from "./Flaps";
import { Letters, TypeWriter, useOnScreen } from "./Motion";
import { useStill } from "../lib/prefs";

const STEPS = HOW_IT_WORKS.steps;
const GATE = HOW_IT_WORKS.demos.scope;
const PARTS = HOW_IT_WORKS.demos.build;

/** The intro, split on its own sentences: "Four steps." / "You do the first one." / "One person does the other three." */
function introParts() {
  const s = HOW_IT_WORKS.intro.match(/[^.]+\./g) ?? [HOW_IT_WORKS.intro];
  return s.map((x) => x.trim());
}

/** Lime paint under a phrase, drawn on when `on` (paint's mark). */
function Marker({ children, on }: { children: ReactNode; on: boolean }) {
  return (
    <span className="b-mark">
      {children}
      <svg viewBox="0 0 300 20" preserveAspectRatio="none" className="-bottom-2 h-4" aria-hidden="true">
        <path
          d="M4 13 C 60 6, 120 16, 180 9 S 270 7, 296 12"
          fill="none"
          stroke="var(--color-lime)"
          strokeWidth="7"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1 1"
          strokeDashoffset={on ? 0 : 1}
          opacity="0.85"
        />
      </svg>
    </span>
  );
}

export function How() {
  const section = useRef<HTMLElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLSpanElement>(null);
  const frameRef = useRef<HTMLSpanElement>(null);
  const { cursors, run, stop } = useDirector(layer, ["layout", "paint"]);
  const [mark, setMark] = useState(false);
  const [frame, setFrame] = useState(false);
  const [intro0, intro1, intro2] = introParts();

  const finish = () => {
    setMark(true);
    setFrame(true);
  };
  const reset = () => {
    setMark(false);
    setFrame(false);
  };

  const script = async (d: Director) => {
    const W = layer.current?.clientWidth ?? 1200;
    d.show("layout", W * 0.1, -40);
    d.show("paint", W * 0.5, -40);
    const f = d.at(frameRef.current, 0, 0);
    const m = d.at(markRef.current, 0, 1);
    d.say("layout", "framing the promise");
    d.say("paint", "marking your part");
    await Promise.all([
      (async () => {
        await d.move("layout", f.x - 10, f.y - 6, 600);
        d.busy("layout", true);
        setFrame(true);
        const e = d.at(frameRef.current, 1, 1);
        await d.move("layout", e.x + 10, e.y + 6, 800);
        d.busy("layout", false);
      })(),
      (async () => {
        await d.move("paint", m.x, m.y, 700);
        d.busy("paint", true);
        setMark(true);
        await d.tween(800, (t) => {
          const q = d.at(markRef.current, t, 1);
          d.place("paint", q.x, q.y);
        });
        d.busy("paint", false);
      })(),
    ]);
    // Step off the words, then go.
    const rest = d.at(frameRef.current, 1, 0);
    d.move("paint", Math.max(rest.x + 60, W * 0.62), rest.y - 70, 500);
    d.move("layout", Math.max(rest.x + 60, W * 0.62), rest.y + 10, 500);
    d.say("paint", "");
    d.say("layout", "");
    await d.sleep(600);
    await Promise.all([d.leave("layout"), d.leave("paint")]);
  };

  useSectionBuild(section, run, stop, script, finish, reset);

  return (
    <section ref={section} id="how-it-works" aria-labelledby="b-how" className="section-pad relative">
      <div className="page-grid">
        <h2 id="b-how" className="hw-speed col-span-full font-display text-display display-optical">
          <Letters text="How it works" />
        </h2>
        <p className="col-span-full mt-6 font-display text-2xl text-balance lg:col-span-10">
          <ScrollWords>
            {[
              ...intro0.split(" "),
              <Marker key="m" on={mark}>
                <span ref={markRef}>{intro1}</span>
              </Marker>,
              <span key="f" ref={frameRef} className="b-frame" data-on={frame}>
                <i aria-hidden="true" />
                {intro2}
              </span>,
            ]}
          </ScrollWords>
        </p>
      </div>
      <Steps />
      <div ref={layer} className="b-cursors" aria-hidden="true">
        {cursors}
      </div>
    </section>
  );
}

/** The four steps, a lime brush line painting down beside them, and a sticky plate with a demo for each. */
function Steps() {
  const list = useRef<HTMLOListElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const lenis = useLenis();
  const { scrollYProgress } = useScroll({ target: list, offset: ["start 0.6", "end 0.6"] });
  const draw = useSpring(scrollYProgress, { stiffness: 200, damping: 40 });
  const [h, setH] = useState(0);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    items.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const go = (i: number) => {
    const el = items.current[i];
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: -window.innerHeight * 0.3 });
    else el.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  // Our own brush path down the gutter (not the logo): a slow S at every step.
  const path = h
    ? `M 20 0 ${STEPS.map((_, i) => {
        const y0 = (i / STEPS.length) * h;
        const y1 = ((i + 1) / STEPS.length) * h;
        const dx = i % 2 ? -10 : 10;
        return `C ${20 + dx} ${y0 + (y1 - y0) * 0.35}, ${20 - dx} ${y0 + (y1 - y0) * 0.65}, 20 ${y1}`;
      }).join(" ")}`
    : "";

  return (
    <div className="page-grid mt-24">
      <div className="relative col-span-full lg:col-span-6">
        {path ? (
          <svg className="pointer-events-none absolute top-0 left-0 hidden md:block" width="40" height={h} aria-hidden="true">
            <path d={path} fill="none" stroke="var(--color-rule)" strokeWidth="2" strokeDasharray="2 6" />
            <motion.path d={path} fill="none" stroke="var(--color-lime)" strokeWidth="6" strokeLinecap="round" style={{ pathLength: draw }} />
            <motion.path d={path} fill="none" stroke="var(--color-lime-2)" strokeWidth="1.5" strokeLinecap="round" style={{ pathLength: draw, x: -1.5 }} />
          </svg>
        ) : null}
        <ol ref={list} className="flex flex-col md:pl-16">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              ref={(el) => {
                items.current[i] = el;
              }}
              data-i={i}
              data-active={i === active}
              className="b-step relative flex flex-col gap-4 py-12 lg:min-h-svh lg:justify-center lg:py-24"
            >
              <span
                className={cn(
                  "absolute top-12 -left-16 hidden size-3 -translate-x-1 rounded-pill border border-ui-line transition-colors dur-3 md:block lg:top-1/2",
                  i <= active ? "border-lime bg-lime" : "bg-ink",
                )}
                aria-hidden="true"
              />
              <span className="b-step-num font-display" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <Label>
                step {i + 1} · {s.who}
              </Label>
              <h3 className="font-display text-3xl text-balance">{s.title}</h3>
              <p className="max-w-lead text-lg text-dim">{s.body}</p>
              <div className="mt-6 lg:hidden">
                <InlineDemo i={i} />
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="hidden lg:col-span-5 lg:col-start-8 lg:block">
        <div className="sticky top-1/4">
          <Plate active={active} onPick={go} />
        </div>
      </div>
    </div>
  );
}

function InlineDemo({ i }: { i: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const on = useOnScreen(ref);
  return (
    <div ref={ref} className="b-plate p-6">
      <Demo i={i} active={on} />
    </div>
  );
}

/** The sticky plate: pills you · we · we · you, and the active step's demo. */
function Plate({ active, onPick }: { active: number; onPick: (i: number) => void }) {
  const still = useStill();
  return (
    <div className="b-plate relative overflow-hidden p-6">
      <div role="group" aria-label="Steps" className="relative flex gap-1 rounded-pill bg-ink p-1">
        {/* One pill that slides between the steps. A plain transform, not a shared
            layout animation: those mis-measure inside a sticky box while you scroll. */}
        <span
          aria-hidden="true"
          className="absolute inset-y-1 left-1 rounded-pill bg-lime transition-transform dur-4 ease-enter"
          style={{
            width: `calc((100% - 8px - ${(STEPS.length - 1) * 4}px) / ${STEPS.length})`,
            transform: `translateX(calc(${active} * (100% + 4px)))`,
          }}
        />
        {STEPS.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onPick(i)}
            aria-current={i === active ? "step" : undefined}
            className={cn(
              "relative flex min-h-11 flex-1 items-center justify-center gap-2 rounded-pill px-3 text-sm transition-colors dur-2",
              i === active ? "text-on-lime" : "text-dim hover:text-paper",
            )}
          >
            <span className="relative mono text-label">{i + 1}</span>
            <span className="relative">{s.who}</span>
          </button>
        ))}
      </div>
      <div className="relative mt-6 min-h-96">
        {still ? (
          // Reduced motion or Pause motion: the step's demo, finished, with no cross-fade.
          <div key={active}>
            <Demo i={active} active />
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -12, filter: "blur(6px)" }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            >
              <Demo i={active} active />
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

function Demo({ i, active }: { i: number; active: boolean }) {
  if (i === 0) return <CommentDemo active={active} />;
  if (i === 1) return <GateDemo active={active} />;
  if (i === 2) return <BuildDemo active={active} />;
  return <ShipDemo active={active} />;
}

/** Step 1: a comment from "you", typed with a typo it fixes. */
function CommentDemo({ active }: { active: boolean }) {
  const body = STEPS[0].body;
  const at = body.indexOf("manual");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-pill bg-lime text-on-lime mono text-label">you</span>
        <div className="flex-1 rounded-lg rounded-tl-sm bg-ink p-6 shadow-float">
          <Label>step 1 · {STEPS[0].who}</Label>
          <p className="mt-3 font-display text-xl">
            <TypeWriter text={body} play={active} typos={at >= 0 ? { [at]: "mnau" } : {}} />
          </p>
        </div>
      </div>
      <p className="mono text-label text-dim">{STEPS[0].title.toLowerCase()}</p>
    </div>
  );
}

/** Step 2: light runs from what goes in to the gate, waits for a tick, carries on. */
function GateDemo({ active }: { active: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const a = useRef<HTMLDivElement>(null);
  const g = useRef<HTMLDivElement>(null);
  const b = useRef<HTMLDivElement>(null);
  const [pulse, setBeat] = useState({ one: 0, two: 0, tick: false });
  const still = useStill();
  // Still: the approved state, with no light running.
  const beat = still ? { one: 0, two: 0, tick: true } : pulse;
  useEffect(() => {
    if (!active || still) return;
    let n = 0;
    const timers: number[] = [];
    const cycle = () => {
      n += 1;
      setBeat((s) => ({ ...s, one: n, tick: false }));
      timers.push(window.setTimeout(() => setBeat((s) => ({ ...s, tick: true })), 1300));
      timers.push(window.setTimeout(() => setBeat((s) => ({ ...s, two: n })), 1900));
    };
    cycle();
    const id = window.setInterval(cycle, 4400);
    return () => {
      window.clearInterval(id);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [active, still]);
  const node = "rounded-md border border-ui-line bg-ink px-4 py-3 text-sm";
  return (
    <div ref={box} className="relative flex min-h-80 items-center justify-between gap-4">
      <div ref={a} className={node}>
        {GATE.input}
      </div>
      <div ref={g} className={cn("relative z-10 flex max-w-32 flex-col items-center gap-2 rounded-lg border bg-ink-3 p-4 text-center text-sm transition-colors dur-3", beat.tick ? "border-lime" : "border-ui-line")}>
        <span className={cn("grid size-8 place-items-center rounded-pill transition-colors dur-3", beat.tick ? "bg-lime text-on-lime" : "bg-ink text-dim")}>
          <Icon icon={beat.tick ? Check : UserCheck} size={16} />
        </span>
        {GATE.gate}
      </div>
      <div ref={b} className={node}>
        {GATE.output}
      </div>
      <Beam box={box} from={a} to={g} play={beat.one} curve={40} />
      <Beam box={box} from={g} to={b} play={beat.two} curve={-40} />
    </div>
  );
}

/** Step 3: the models drop into the app around them; the tests tick. */
function BuildDemo({ active }: { active: boolean }) {
  const [step, setK] = useState(0);
  const still = useStill();
  // Still: everything in place and every test ticked.
  const k = still ? 6 : step;
  useEffect(() => {
    if (!active || still) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restart the demo each time it becomes active
    setK(1);
    const id = window.setInterval(() => setK((v) => (v >= 6 ? 1 : v + 1)), 700);
    return () => window.clearInterval(id);
  }, [active, still]);
  const inApp = k >= 2;
  return (
    <div className="flex min-h-80 flex-col gap-6">
      <div className="relative rounded-lg border border-dashed border-ui-line p-6 pt-12">
        <Label className="absolute top-4 left-6">{PARTS.app}</Label>
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2].map((m) => (
            <motion.span
              key={m}
              animate={inApp ? { y: 0, opacity: 1, scale: 1 } : { y: -36, opacity: 0, scale: 0.9 }}
              transition={still ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 26, delay: m * 0.12 }}
              className={cn("inline-flex items-center gap-2 rounded-pill bg-lime py-2 text-sm text-on-lime", m === 0 ? "px-4" : "px-3")}
            >
              <Icon icon={Package} size={16} />
              {m === 0 ? PARTS.models : null}
            </motion.span>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <Label>{PARTS.tests}</Label>
        <div className="flex gap-3">
          {[0, 1, 2, 3, 4].map((t) => (
            <span
              key={t}
              className={cn(
                "grid size-8 place-items-center rounded-sm border",
                !still && "transition-colors dur-2",
                k >= 2 + t * 0.8 ? "border-lime bg-lime text-on-lime" : "border-ui-line text-transparent",
              )}
            >
              <Icon icon={Check} size={16} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Step 4: a window outline turns solid around "A working app.", and one lap of light seals it. */
function ShipDemo({ active }: { active: boolean }) {
  const [shown, setSolid] = useState(false);
  const still = useStill();
  const solid = shown || still;
  useEffect(() => {
    if (!active || still) return;
    const t = window.setTimeout(() => setSolid(true), 500);
    return () => {
      window.clearTimeout(t);
      setSolid(false);
    };
  }, [active, still]);
  const [first, ...rest] = STEPS[3].body.split(". ");
  return (
    <div className="flex min-h-80 flex-col justify-center gap-6">
      <div className={cn("relative rounded-lg border", !still && "transition-[border-color,border-style] dur-4", solid ? "border-solid border-paper" : "border-dashed border-ui-line")}>
        <div className="flex gap-2 border-b border-rule px-4 py-3" aria-hidden="true">
          <span className="size-2 rounded-pill bg-ui-line" />
          <span className="size-2 rounded-pill bg-ui-line" />
          <span className="size-2 rounded-pill bg-lime" />
        </div>
        <p className="px-6 py-12 font-display text-3xl">{first}.</p>
        {shown && !still ? <span className="b-beam" data-run="once" /> : null}
      </div>
      <p className="text-sm text-dim">{rest.join(". ")}</p>
    </div>
  );
}
