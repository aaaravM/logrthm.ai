// Adapted: Draggable Card + Text Generate Effect + Layout Text Flip (Aceternity UI, free tier) · Split Flap Text (React Bits, MIT + Commons Clause) · Animated Background (Motion Primitives, MIT, 2024 ibelick) · Interactive Hover Button (Magic UI, MIT) · Underline Animation (Fancy Components, MIT).
import { ArrowUpRight } from "lucide-react";
import { animate, motion, useMotionValue, useSpring } from "motion/react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type Ref } from "react";
import { Icon } from "@/components/kit/Icon";
import { Label } from "@/components/kit/Label";
import { LoopDraw } from "@/components/loop/LoopDraw";
import { FOUNDER, PROOF, proofNotes, type Source } from "@/content/site";
import { keepCompounds } from "@/lib/text";
import { cn } from "@/lib/utils";
import { useDirector, useSectionBuild, type Director } from "./Cursors";
import { SplitFlap } from "./Flaps";
import { Flip, Generate, Letters, useOnScreen, useSeen } from "./Motion";
import { isStill, useStill } from "../lib/prefs";

/** FOUNDER.opening as words, with "one person." kept together so the lime ring can circle it. */
function openingWords(circleOn: boolean): ReactNode[] {
  const words = FOUNDER.opening.split(" ");
  const out: ReactNode[] = [];
  for (let i = 0; i < words.length; i++) {
    if (words[i] === "one" && words[i + 1]?.startsWith("person")) {
      out.push(
        <span key={i} className="relative inline-block whitespace-nowrap">
          {words[i]} {words[i + 1]}
          <svg viewBox="0 0 200 70" preserveAspectRatio="none" className="pointer-events-none absolute -inset-x-3 -inset-y-2 overflow-visible" aria-hidden="true">
            <path
              d="M 112 6 C 40 2, 4 18, 6 38 C 8 60, 70 68, 130 62 C 186 56, 198 30, 180 16 C 160 2, 110 4, 84 10"
              fill="none"
              stroke="var(--color-lime)"
              strokeWidth="3"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={circleOn ? 0 : 1}
              className="transition-[stroke-dashoffset] dur-4 ease-enter"
            />
          </svg>
        </span>,
      );
      i++;
    } else out.push(words[i]);
  }
  return out;
}

export function Who() {
  const section = useRef<HTMLElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const ledger = useRef<HTMLUListElement>(null);
  const { run, stop } = useDirector(layer, []);
  const [lit, setLit] = useState(false);
  const [ringed, setRinged] = useState(false);

  const finish = () => {
    setLit(true);
    setRinged(true);
  };
  const reset = () => {
    setLit(false);
    setRinged(false);
  };

  // No cursors here: the words set themselves, then the lime ring draws.
  const script = async (d: Director) => {
    setLit(true);
    await d.sleep(1100);
    setRinged(true);
    await d.sleep(800);
  };

  useSectionBuild(section, run, stop, script, finish, reset);

  return (
    <section ref={section} id="who" aria-labelledby="b-who" className="section-pad relative">
      <div className="page-grid gap-y-12">
        <h2 id="b-who" className="hw-speed col-span-full font-display text-display display-optical">
          <Letters text="Who builds it" />
        </h2>
        <div className="col-span-full lg:col-span-7">
          <p ref={textRef} className="font-display text-2xl text-balance">
            <Generate
              on={lit}
              text={openingWords(ringed)}
            />
          </p>
          <p className="mt-6 max-w-measure text-lg text-dim">{FOUNDER.paragraph}</p>
          <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-4">
            <a href="#ask" className="b-hover-btn inline-flex h-11 items-center rounded-pill border border-ui-line px-6 text-base font-medium text-paper">
              {FOUNDER.cta}
            </a>
            {FOUNDER.links.map((l) => (
              <a key={l.href} href={l.href} className="b-uline inline-flex min-h-11 items-center gap-1">
                {l.label}
                <Icon icon={ArrowUpRight} size={16} className="icon-optical" />
              </a>
            ))}
          </div>
        </div>
        <div className="col-span-full grid gap-4 sm:grid-cols-2 lg:col-span-5">
          <RoleCard label={FOUNDER.dated[0].when} text={FOUNDER.dated[0].what} source={FOUNDER.dated[0].source}>
            {(on) => <LoopFact on={on} />}
          </RoleCard>
          <RoleCard label={FOUNDER.dated[1].when} text={FOUNDER.dated[1].what} source={FOUNDER.dated[1].source}>
            {(on) => <MonthsFact on={on} />}
          </RoleCard>
          <RoleCard label={FOUNDER.cards.apex.tag} text={FOUNDER.undated[0].what} source={FOUNDER.undated[0].source}>
            {(on) => <TeamFact on={on} />}
          </RoleCard>
          <RoleCard label={FOUNDER.cards.tedx.tag} text={FOUNDER.undated[1].what} source={FOUNDER.undated[1].source}>
            {(on) => <TalkFact on={on} />}
          </RoleCard>
        </div>
      </div>
      <Ledger ref={ledger} />
      <div ref={layer} aria-hidden="true" />
    </section>
  );
}

/** A role card you can tilt (with a glare), throw, and watch spring back. Mouse and trackpad only. */
function RoleCard({ label, text, source, children }: { label: string; text: string; source: Source; children: (on: boolean) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useSeen(ref);
  const [fine, setFine] = useState(false);
  const still = useStill();
  const rx = useSpring(0, { stiffness: 320, damping: 30 });
  const ry = useSpring(0, { stiffness: 320, damping: 30 });
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the pointer type once on the client
    setFine(window.matchMedia("(hover: hover) and (pointer: fine)").matches && !isStill());
  }, []);
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!fine) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    rx.set((0.5 - py) * 14);
    ry.set((px - 0.5) * 14);
    e.currentTarget.style.setProperty("--gx", `${px * 100}%`);
    e.currentTarget.style.setProperty("--gy", `${py * 100}%`);
    e.currentTarget.style.setProperty("--go", "1");
  };
  const onLeave = (e: PointerEvent<HTMLDivElement>) => {
    rx.set(0);
    ry.set(0);
    e.currentTarget.style.setProperty("--go", "0");
  };
  return (
    <motion.div
      ref={ref}
      className={cn("b-card flex min-h-64 flex-col justify-between gap-6 p-6", fine && "cursor-grab active:cursor-grabbing")}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      drag={fine}
      dragSnapToOrigin
      dragElastic={0.6}
      dragTransition={{ bounceStiffness: 320, bounceDamping: 18 }}
      whileDrag={{ scale: 1.05, rotate: -3, zIndex: 20 }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      initial={{ opacity: 0, y: 24 }}
      animate={seen ? { opacity: 1, y: 0 } : undefined}
      transition={still ? { duration: 0 } : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="b-card-glare" aria-hidden="true" />
      <div className="flex items-start justify-between gap-4">
        {/* A date keeps its case. */}
        <span className="mono text-label text-paper">{label}</span>
        {source.href ? (
          <a href={source.href} className="mono text-label text-dim underline underline-optical hover:text-paper" onPointerDown={(e) => e.stopPropagation()}>
            {source.label}
          </a>
        ) : null}
      </div>
      <div className="min-h-24" aria-hidden="true">
        {children(seen)}
      </div>
      <p className="text-base text-balance">{keepCompounds(text)}</p>
    </motion.div>
  );
}

function LoopFact({ on }: { on: boolean }) {
  const [p, setP] = useState(0);
  const still = useStill();
  useEffect(() => {
    if (!on || still) return;
    const c = animate(0, 1, { duration: 1.4, ease: "linear", onUpdate: setP });
    return () => c.stop();
  }, [on, still]);
  const shown = on && still ? 1 : p;
  return <LoopDraw progress={Math.max(0.001, shown)} className="size-24" />;
}

function MonthsFact({ on }: { on: boolean }) {
  const still = useStill();
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-1">
        {FOUNDER.cards.months.map((m) => (
          <span key={m} className="mono text-label text-dim">
            {m}
          </span>
        ))}
      </div>
      <div className="h-3 overflow-hidden rounded-pill bg-ink-3">
        <motion.div className="h-full rounded-pill bg-lime" initial={{ width: "0%" }} animate={{ width: on ? "100%" : "0%" }} transition={still ? { duration: 0 } : { duration: 1.6, ease: [0.22, 1, 0.36, 1], delay: 0.2 }} />
      </div>
    </div>
  );
}

function TeamFact({ on }: { on: boolean }) {
  const [run, setRun] = useState(0);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- flip once when it comes into view
    if (on) setRun(1);
  }, [on]);
  return (
    <span className="font-display text-2xl" onPointerEnter={() => setRun((r) => r + 1)}>
      <SplitFlap text={FOUNDER.cards.apex.team} run={run} />
    </span>
  );
}

function TalkFact({ on }: { on: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useOnScreen(ref);
  const still = useStill();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!on || !visible || still) return;
    const id = window.setInterval(() => setI((v) => (v + 1) % 2), 2200);
    return () => window.clearInterval(id);
  }, [on, visible, still]);
  return (
    <div ref={ref} className="font-display text-3xl italic">
      <Flip words={FOUNDER.cards.tedx.roles} index={i} />
    </div>
  );
}

/** The ledger: values clack in on split flaps; hovering a row slides a bar to it and flips it again. */
function Ledger({ ref }: { ref: Ref<HTMLUListElement> }) {
  const wrap = useRef<HTMLDivElement>(null);
  const seen = useSeen(wrap);
  const [runs, setRuns] = useState(() => PROOF.map(() => 0));
  const [hover, setHover] = useState<number | null>(null);
  const top = useMotionValue(0);
  const height = useMotionValue(0);
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    if (!seen) return;
    const timers = PROOF.map((_, i) => window.setTimeout(() => setRuns((r) => r.map((v, j) => (j === i ? v + 1 : v))), i * 240));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [seen]);
  const enter = (i: number) => {
    const li = rows.current[i];
    if (!li) return;
    setHover(i);
    if (isStill()) {
      top.set(li.offsetTop);
      height.set(li.offsetHeight);
    } else {
      animate(top, li.offsetTop, { type: "spring", stiffness: 320, damping: 30 });
      animate(height, li.offsetHeight, { type: "spring", stiffness: 320, damping: 30 });
    }
    setRuns((r) => r.map((v, j) => (j === i ? v + 1 : v)));
  };
  const source = PROOF[0].source;
  return (
    <div ref={wrap} className="page-grid mt-24">
      <div className="col-span-full lg:col-span-10">
        <Label as="h3">the record</Label>
        <ul ref={ref} className="relative mt-6 border-t border-rule" onPointerLeave={() => setHover(null)}>
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 rounded-sm bg-ink-3 transition-opacity dur-2"
            style={{ top, height, opacity: hover === null ? 0 : 1 }}
          />
          {PROOF.map((row, i) => (
            <li
              key={row.label}
              ref={(el) => {
                rows.current[i] = el;
              }}
              onPointerEnter={() => enter(i)}
              className="relative grid grid-cols-1 items-center gap-x-6 gap-y-2 border-b border-rule px-4 py-6 md:grid-cols-12"
            >
              <span className="font-display text-2xl md:col-span-5 lg:col-span-4">
                <SplitFlap text={row.value} run={runs[i]} />
              </span>
              <span className="text-lg md:col-span-7 lg:col-span-8">{keepCompounds(row.label)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-dim">
          Source for every row:{" "}
          <a href={source.href} className="b-uline inline-flex items-center gap-1 text-paper">
            {source.label}
            <Icon icon={ArrowUpRight} size={16} className="icon-optical" />
          </a>
          {proofNotes().length ? <span className="mt-1 block">{proofNotes().join(" ")}</span> : null}
        </p>
      </div>
    </div>
  );
}
