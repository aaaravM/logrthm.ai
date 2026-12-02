import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Button } from "@/components/kit/Button";
import { LoopDraw } from "@/components/loop/LoopDraw";
import { HERO } from "@/content/site";
import { useLimeClaim } from "@/lib/lime";
import { useLenis } from "@/lib/lenis-context";
import { cn } from "@/lib/utils";
import { AgentLayer, type AgentLayerHandle } from "../ui/agents";
import { Aborted, Agents, type AgentId, type Pt } from "../ui/agents-engine";
import { BorderBeam } from "../ui/BorderBeam";
import { buildPlayed, forgetBuild, markBuildPlayed, trackProgress, usePrefs } from "../lib/prefs";
import { build, finishBuild, PRISM_COUNT, pushBurst, resetBuild } from "./build-store";
import { trackPointer } from "./pointer";
import { clearRise, curves, pinTime, writeOpeningVars, writeRise } from "./sequence";
import { StaticShards } from "./StaticShards";
import { Wave } from "./Wave";

type Phase = "draft" | "run" | "done";
type Steps = { grid: 0 | 1 | 2; title: boolean; loop: boolean; glass: boolean; yes: boolean };
const DRAFT: Steps = { grid: 0, title: false, loop: false, glass: false, yes: false };
/** The opening build's pace: 0.7 of the written timings (about 18 s down to about 12–13 s). */
const TEMPO = 0.7;

const DONE: Steps = { grid: 2, title: true, loop: true, glass: true, yes: true };

/** While the page is a draft, a held claim keeps the header CTA outlined too: the first lime fill on the page is the yes. */
function HoldLime() {
  const ref = useLimeClaim<HTMLSpanElement>(true);
  return <span ref={ref} aria-hidden="true" className="va-lime-hold" />;
}

/**
 * The opening (version A). The named cursors build the real first screen in
 * front of you, then the scroll plays the sequence: the logo turns away, the
 * glass slowly turns into plain ink, and the green wash goes over the title.
 * The title is the traced wordmark in an h1; everything drawn is decoration.
 * The cursors say what they're doing; they never report numbers.
 *
 * Its 3D (the prisms, the logo, the glass) is the first part of the page's
 * one world canvas (home/world, mounted by Home, which also picks the tier).
 * On the webgl tier the world's scroll clock writes the sequence's CSS
 * variables; on the static tier trackProgress does, and the flat logo
 * shatters in SVG (StaticShards).
 */
export function Opening({ tier }: { tier: "webgl" | "static" | null }) {
  const prefs = usePrefs();
  const lenis = useLenis();
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const layer = useRef<AgentLayerHandle>(null);
  const loopMask = useRef<SVGPathElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  // Keyboard focus follows the build: Replay puts it on Skip; when the build ends under it, it moves to the button.
  const focusSkip = useRef(false);
  const skipHadFocus = useRef(false);
  const run = useRef<AbortController | null>(null);
  const [phase, setPhase] = useState<Phase>("draft");
  const [steps, setSteps] = useState<Steps>(DRAFT);
  const [plays, setPlays] = useState(0);
  const still = prefs.reduced || prefs.paused;
  const stillRef = useRef(still);
  const pinned = !prefs.reduced;

  // Decide before paint: play the build, or show it finished.
  useLayoutEffect(() => {
    build.ready = false;
    const replay = new URLSearchParams(location.search).has("replay");
    if (!replay && (buildPlayed() || matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      finishBuild();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- decided once, before first paint
      setSteps(DONE);
      setPhase("done");
    } else {
      resetBuild();
      delete document.documentElement.dataset.homeBuild;
      setPhase("run");
      setPlays(1);
    }
  }, []);

  useEffect(() => {
    build.still = still;
    stillRef.current = still;
  }, [still]);

  // Pointer → prisms.
  useEffect(() => {
    if (!stage.current) return;
    return trackPointer(stage.current);
  }, []);

  // The scroll sequence on the static tier: CSS variables (no React renders).
  // On the webgl tier the world's scroll clock writes them (home/world/tick.ts),
  // in the same frame as the 3D.
  useEffect(() => {
    const el = section.current;
    const st = stage.current;
    if (!el || !st || tier !== "static") return;
    // The green section rises behind the wave (opening.css), placed by the same timeline: the headline follows the wave with no empty screen.
    const green = el.nextElementSibling instanceof HTMLElement && el.nextElementSibling.classList.contains("va-green") ? el.nextElementSibling : null;
    const stop = trackProgress(el, (raw) => {
      const t = pinTime(raw, Math.max(1, el.offsetHeight - innerHeight));
      build.scroll = t.p;
      writeOpeningVars(st, curves(t.p, stillRef.current));
      // Not pinned (reduced motion): the page as laid out.
      writeRise(green, el.classList.contains("va-pinned") ? t : { ...t, rising: false }, false);
    });
    return () => {
      stop();
      clearRise(green);
    };
  }, [tier]);

  const finish = useCallback(() => {
    run.current?.abort();
    run.current = null;
    finishBuild();
    if (loopMask.current) loopMask.current.setAttribute("stroke-dashoffset", "0");
    setSteps(DONE);
    setPhase("done");
    markBuildPlayed();
  }, []);

  // "Replay the build" (the page's controls): back to the top at once, then the draft and the build again.
  const replayCount = prefs.replay;
  const lastReplay = useRef(replayCount);
  useEffect(() => {
    if (replayCount === lastReplay.current) return;
    lastReplay.current = replayCount;
    run.current?.abort();
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);
    forgetBuild();
    resetBuild();
    build.scroll = 0;
    delete document.documentElement.dataset.homeBuild;
    if (loopMask.current) loopMask.current.setAttribute("stroke-dashoffset", "1");
    stage.current?.querySelector(".va-static-loop")?.removeAttribute("data-painting");
    focusSkip.current = true;
    setSteps(DRAFT);
    setPhase("run");
    setPlays((n) => n + 1);
  }, [replayCount, lenis]);

  useEffect(() => {
    if (phase === "run" && focusSkip.current) {
      focusSkip.current = false;
      skipRef.current?.focus({ preventScroll: true });
    } else if (phase === "done" && skipHadFocus.current) {
      skipHadFocus.current = false;
      if (document.activeElement === document.body || !document.activeElement) {
        ctaRef.current?.querySelector<HTMLElement>(".va-cta")?.focus({ preventScroll: true });
      }
    }
  }, [phase]);

  // Skip: the button, Esc, scrolling or a click finishes everything at once.
  useEffect(() => {
    if (phase !== "run") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && finish();
    const startY = scrollY;
    const onScroll = () => Math.abs(scrollY - startY) > 8 && finish();
    const onWheel = () => finish();
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.("[data-skip]")) return;
      finish();
    };
    addEventListener("keydown", onKey);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("wheel", onWheel, { passive: true });
    addEventListener("pointerdown", onDown);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("scroll", onScroll);
      removeEventListener("wheel", onWheel);
      removeEventListener("pointerdown", onDown);
    };
  }, [phase, finish]);

  // Click to burst: on the finished opening, a click or
  // tap on the glass (not on the button or a link) blows the nearest prisms
  // outward; they spin and come back together (world/OpeningLayer.tsx). During
  // the build a click still means Skip. Decorative: nothing for the keyboard.
  useEffect(() => {
    if (phase !== "done" || still || tier !== "webgl") return;
    const onDown = (e: PointerEvent) => {
      const st = stage.current;
      const t = e.target as Element | null;
      if (!st || !t || !st.contains(t) || t.closest("a, button, input, [data-skip]")) return;
      if (build.scroll >= 0.3) return;
      const r = st.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      pushBurst(x, y);
      // A ring of light runs out across the glass from the click (opening.css .va-ripple), then goes.
      const ring = document.createElement("span");
      ring.className = "va-ripple";
      ring.setAttribute("aria-hidden", "true");
      ring.style.left = `${x}px`;
      ring.style.top = `${y}px`;
      ring.addEventListener("animationend", () => ring.remove(), { once: true });
      st.append(ring);
      window.setTimeout(() => ring.remove(), 1500);
    };
    addEventListener("pointerdown", onDown, { passive: true });
    return () => removeEventListener("pointerdown", onDown);
  }, [phase, still, tier]);

  // The storyboard.
  useEffect(() => {
    if (phase !== "run" || !plays || !tier || !stage.current || !layer.current) return;
    const ctl = new AbortController();
    run.current = ctl;
    // Hide agents hides the cursors; the build itself still plays.
    const ag = new Agents(stage.current, layer.current.els, ctl.signal);
    // A first visit plays the storyboard about 30% faster.
    ag.tempo = TEMPO;
    const host = stage.current;
    const W = () => host.clientWidth;
    const H = () => host.clientHeight;
    const set = (patch: Partial<Steps>) => setSteps((s) => ({ ...s, ...patch }));
    const until = async (ok: () => boolean, ms: number) => {
      const t0 = performance.now();
      while (!ok() && performance.now() - t0 < ms) await ag.sleep(60);
      return ok();
    };
    const tween = (ms: number, fn: (t: number) => void) =>
      new Promise<void>((res, rej) => {
        if (ag.instant) {
          fn(1);
          return res();
        }
        const t0 = performance.now();
        const step = (now: number) => {
          if (ctl.signal.aborted) return rej(new Aborted());
          const t = Math.min(1, (now - t0) / (ms * TEMPO));
          fn(t);
          if (t < 1) requestAnimationFrame(step);
          else res();
        };
        requestAnimationFrame(step);
      });
    const title = titleRef.current!;
    const cta = ctaRef.current!;
    const start: Record<AgentId, Pt> = {
      layout: { x: W() * 0.14, y: H() + 30 },
      type: { x: W() * 0.38, y: H() + 30 },
      paint: { x: W() * 0.6, y: H() + 30 },
      check: { x: W() * 0.84, y: H() + 30 },
    };
    const gl = tier === "webgl";

    const layout = async () => {
      if (!gl) {
        // Phones: two cursors only; the columns draw themselves.
        set({ grid: 1 });
        return;
      }
      await ag.move("layout", { x: W() * 0.1, y: H() * 0.2 }, 650);
      ag.busy("layout", true);
      void ag.say("layout", "laying out the columns");
      set({ grid: 1 });
      await ag.move("layout", { x: W() * 0.88, y: H() * 0.16 }, 1100);
      ag.busy("layout", false);
      if (!gl) return;
      await ag.say("layout", "outlining prisms");
      ag.busy("layout", true);
      const order = [...Array(PRISM_COUNT).keys()].sort((a, b) => build.prismScreen[b].x - build.prismScreen[a].x);
      for (const i of order) {
        const p = build.prismScreen[i];
        if (p.x < -20 || p.x > W() + 20 || p.y < -20 || p.y > H() + 20) {
          build.prisms[i] = 1;
          continue;
        }
        await ag.move("layout", { x: p.x, y: p.y }, 210);
        build.prisms[i] = 1;
      }
      ag.busy("layout", false);
      void ag.say("layout", "");
      await ag.move("layout", { x: W() * 0.08, y: H() * 0.7 }, 600);
    };

    const type = async () => {
      await ag.sleep(250);
      await ag.move("type", ag.edge(title, 0.02, 0.15), 700);
      await ag.say("type", "setting the title");
      await Promise.race([document.fonts.ready, ag.sleep(1500)]);
      ag.busy("type", true);
      set({ title: true });
      await ag.move("type", ag.edge(title, 0.98, 0.15), gl ? 1200 : 900);
      ag.busy("type", false);
      void ag.say("type", "");
      await ag.move("type", { x: W() * 0.3, y: H() * 0.82 }, 600);
    };

    const paint = async () => {
      await ag.sleep(450);
      if (gl) {
        await ag.move("paint", { x: W() * 0.52, y: H() * 0.3 }, 700);
        await ag.say("paint", "mixing the paint");
        const ok = await until(() => build.ready, 4200);
        if (!ok) {
          await ag.say("paint", "painting a flat loop");
          set({ loop: true });
          return;
        }
        await ag.move("paint", () => build.tip, 500);
        void ag.say("paint", "painting the logo");
        ag.busy("paint", true);
        ag.follow("paint", () => build.tip);
        await tween(1900, (t) => {
          build.logo = t;
        });
        ag.unfollow("paint");
        ag.busy("paint", false);
      } else {
        const loop = host.querySelector(".va-static-loop");
        if (loop) await ag.move("paint", loop, 600);
        // Shown only once the brush starts: before that a round cap would float there as a dash.
        loop?.setAttribute("data-painting", "");
        void ag.say("paint", "painting the logo");
        ag.busy("paint", true);
        await tween(1300, (t) => loopMask.current?.setAttribute("stroke-dashoffset", String(1 - t)));
        ag.busy("paint", false);
        set({ loop: true });
      }
      void ag.say("paint", "");
      await ag.move("paint", { x: W() * 0.62, y: H() * 0.84 }, 600);
    };

    const check = async (after: Promise<unknown>) => {
      if (!gl) {
        await after;
        build.glass = 1;
        set({ glass: true });
        await ag.sleep(500);
        return;
      }
      await ag.sleep(700);
      await ag.move("check", { x: W() * 0.9, y: H() * 0.62 }, 800);
      await after;
      await ag.say("check", "pouring the glass");
      ag.busy("check", true);
      build.glass = 1;
      set({ glass: true });
      await ag.move("check", { x: W() * 0.1, y: H() * 0.5 }, 1000);
      ag.busy("check", false);
      if (gl) {
        void ag.say("check", "polishing prisms");
        ag.busy("check", true);
        const order = [...Array(PRISM_COUNT).keys()].sort((a, b) => build.prismScreen[a].x - build.prismScreen[b].x);
        for (const i of order) {
          const p = build.prismScreen[i];
          if (p.x < -20 || p.x > W() + 20 || p.y < -20 || p.y > H() + 20) {
            build.prisms[i] = 2;
            continue;
          }
          await ag.move("check", { x: p.x, y: p.y }, 150);
          build.prisms[i] = 2;
        }
        ag.busy("check", false);
      }
      await ag.move("check", cta, 500, { x: 120, y: 40 });
      await ag.say("check", "checking the button");
      await ag.sleep(600);
    };

    (async () => {
      try {
        const cast: AgentId[] = gl ? ["layout", "type", "paint", "check"] : ["type", "paint"];
        for (const a of cast) ag.show(a, start[a]);
        await ag.sleep(300);
        for (const a of cast) void ag.say(a, "on it");
        const lay = layout();
        const pai = paint();
        // check waits for these two; if it's stopped first (Skip), nothing else
        // ever awaits them, so their rejection is handled here.
        const both = Promise.all([lay, pai]);
        both.catch(() => undefined);
        await Promise.all([lay, type(), pai, check(both)]);
        // Everyone gathers at the button.
        const spots: Record<AgentId, Pt> = { layout: { x: -70, y: -46 }, type: { x: 40, y: -60 }, paint: { x: -90, y: 30 }, check: { x: 120, y: 34 } };
        await Promise.all(cast.map((a) => ag.move(a, cta, 600, spots[a])));
        await ag.say(gl ? "check" : "paint", "ready for a yes");
        await ag.sleep(350);
        set({ yes: true });
        await ag.sleep(500);
        set({ grid: 2 });
        await Promise.all(cast.map((a) => ag.leave(a, { x: start[a].x, y: H() + 60 })));
        build.awake = true;
        markBuildPlayed();
        setPhase("done");
      } catch (e) {
        if (!(e instanceof Aborted)) throw e;
      } finally {
        ag.dispose();
      }
    })();
    return () => {
      ctl.abort();
      ag.dispose();
    };
  }, [phase, plays, tier]);

  const style = { "--turn": 0, "--ink": 0, "--wave": 0, "--lift": 0, "--shatter": 0, "--pour": 0, "--broke": 0 } as CSSProperties;
  const built = phase === "done";

  return (
    <section
      ref={section}
      id="top"
      aria-labelledby="home-title"
      className={cn("va-opening relative", pinned && "va-pinned")}
    >
      <div
        ref={stage}
        className="va-stage"
        style={style}
        data-phase={phase}
        data-grid={steps.grid}
        data-title={steps.title ? 1 : 0}
        data-loop={steps.loop ? 1 : 0}
        data-glass={steps.glass ? 1 : 0}
        data-yes={steps.yes ? 1 : 0}
        data-tier={tier ?? "none"}
      >
        {/* Layer 1–3: the prisms, the logo and the glass are the world canvas under
            the stage (home/world; the stage turns see-through once it has drawn), or the flat fallback. */}
        {/* A slow, soft light band across the glass, so it reads as a surface. */}
        {tier === "webgl" ? <div className="va-sheen" aria-hidden="true" /> : null}
        {tier === "static" ? (
          <div className="va-static" aria-hidden="true">
            <div className="va-static-loop">
              <LoopDraw progress={built ? 1 : 0.0001} maskRef={loopMask} />
            </div>
            <div className="va-static-glass" />
          </div>
        ) : null}

        {/* layout's 12 columns: guides while the page is built, then gone. */}
        <div className="va-guides page-grid" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className="va-guide" style={{ "--i": i } as CSSProperties} />
          ))}
        </div>

        {/* The glass slowly turns into plain ink (on the webgl tier the ink is in the 3D scene instead). */}
        <div className="va-ink" aria-hidden="true" />

        {/* The flat logo breaks over the ink and pours down under the wave (static tier). */}
        {tier === "static" ? <StaticShards /> : null}

        {/* The glass under the title is tinted a little, so the wordmark keeps its contrast over the logo. */}
        <div className="va-scrim" aria-hidden="true" />

        {/* Layer 4: the title, on top of the glass. */}
        <div className="va-title-wrap">
          <h1 id="home-title" ref={titleRef} className="va-title">
            <span className="va-title-draft" aria-hidden="true">
              <img src="/media/wordmark.svg" alt="" width={1220} height={380} className="theme-dark-only" />
              <img src="/media/wordmark-light.svg" alt="" width={1220} height={380} className="theme-light-only" />
            </span>
            <span className="va-title-final">
              <img src="/media/wordmark.svg" alt="logrthm.ai" width={1220} height={380} className="theme-dark-only" />
              <img src="/media/wordmark-light.svg" alt="logrthm.ai" width={1220} height={380} className="theme-light-only" />
            </span>
          </h1>
          <div ref={ctaRef} className="va-yes">
            {/* The button's draft look (outlined) is CSS, keyed
                on data-yes or a return visit's html[data-home-build=done], so a return
                visit's first frame already has the lime button, before React runs. */}
            <BorderBeam play={steps.yes && !built} className="rounded-pill">
              <Button href="#ask" variant="primary" size="lg" className="va-cta" claimLime={steps.yes}>
                {HERO.cta}
              </Button>
            </BorderBeam>
          </div>
          {!steps.yes ? <HoldLime /> : null}
        </div>

        {/* The green wash goes over the title. */}
        <Wave still={still} />

        <AgentLayer ref={layer} ids={["layout", "type", "paint", "check"]} className={prefs.agentsHidden ? "hidden" : undefined} />

        {phase === "run" ? (
          <p className="va-skip">
            <span className="mono text-label text-dim">building this page ·</span>
            <button
              ref={skipRef}
              type="button"
              data-skip
              onClick={finish}
              onFocus={() => (skipHadFocus.current = true)}
              // Only a move to another control clears it; the button going away (the build ended) doesn't.
              onBlur={(e) => {
                if (e.relatedTarget) skipHadFocus.current = false;
              }}
              className="mono min-h-11 px-2 text-label text-paper underline underline-optical">
              Skip
            </button>
          </p>
        ) : null}
      </div>
      {!pinned ? <div className="va-fade" aria-hidden="true" /> : null}
    </section>
  );
}
