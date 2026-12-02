import "./opening.css";
import "./sections.css";
import { MotionConfig } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { demoteTier, detectTier } from "@/lib/device";
import { useLenis } from "@/lib/lenis-context";
import { BUILD_DONE_SCRIPT, requestReplay, syncHtml, usePrefs } from "./lib/prefs";
import { startSpeed } from "./lib/speed";
import { Headline } from "./opening/Headline";
import { Opening } from "./opening/Opening";
import { AskCard } from "./sections/AskCard";
import { BrandMarquee, GeminiLines } from "./sections/Bridges";
import { Build } from "./sections/Build";
import { Controls, Rail } from "./sections/Extras";
import { How } from "./sections/How";
import { Who } from "./sections/Who";
import { world } from "./world/store";
import { startWorld } from "./world/tick";
import { World } from "./world/World";

/**
 * The home page, made from the best parts of three versions (2026-12-01):
 *  - the opening, its first look, the scroll sequence, the green wave and the
 *    header turning into a glass pill: version A (the prisms a little more
 *    prismatic, toward B);
 *  - How it works, the brand line, Who builds it, the lines and Let's build:
 *    version B;
 *  - the glass card round the form: version C, without the light that
 *    followed the pointer, and with a touch more glass.
 * The cursors keep their names and say what they're doing; they leave no
 * readouts behind.
 *
 * On the webgl tier one 3D world sits behind the whole page (home/world): the
 * opening's scene, its logo shattering into the wave, and Let's build's glass
 * ring flying into the Ask card. (Prisms that travelled down the page came out
 * on 2026-12-01; the opening's prisms stay.)
 * Home picks the tier (the opening's old rule: WebGL2-class desktop, 768 px
 * and wider) and runs the world's scroll clock.
 */
export default function Home() {
  const green = useRef<HTMLDivElement>(null);
  const prefs = usePrefs();
  const lenis = useLenis();
  const [tier, setTier] = useState<"webgl" | "static" | null>(null);
  const still = prefs.reduced || prefs.paused;

  // Decide before paint (the opening's draft frame depends on it).
  useLayoutEffect(() => {
    const t = detectTier() === "webgl" && innerWidth >= 768 ? "webgl" : "static";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- decided once, before first paint
    setTier(t);
    if (t === "webgl") document.documentElement.dataset.homeWorld = "";
    return () => {
      delete document.documentElement.dataset.homeWorld;
    };
  }, []);

  // The world failed (its chunk, the GPU, a lost context): the flat opening for the rest of the session.
  const fail = useCallback(() => {
    demoteTier();
    delete document.documentElement.dataset.homeWorld;
    setTier("static");
  }, []);

  useEffect(() => {
    world.still = still;
    world.wake();
  }, [still]);

  // The big headings lean with the scroll's speed (every tier; never while still).
  useEffect(() => {
    if (still) return;
    return startSpeed(lenis);
  }, [still, lenis]);

  // The world's one scroll clock (in step with Lenis when there is one).
  useEffect(() => {
    if (tier !== "webgl") return;
    world.on = true;
    const stop = startWorld(lenis);
    return () => {
      stop();
      world.on = false;
    };
  }, [tier, lenis]);

  useEffect(() => {
    const d = document.documentElement;
    d.dataset.home = "";
    const unsync = syncHtml();
    // After the wave the page is on the green: the header turns to glass, the rail shows.
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = green.current?.getBoundingClientRect();
      // On the green: from when it reaches the top until its end has risen past
      // the middle of the screen (then the footer is coming, and the pill and the rail go).
      if (r && r.top <= 64 && r.bottom > innerHeight * 0.5) d.dataset.homeZone = "green";
      else delete d.dataset.homeZone;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      unsync();
      delete d.dataset.home;
      delete d.dataset.homeZone;
      delete d.dataset.homeBuild;
    };
  }, []);

  // reducedMotion="user": with the OS setting on, Motion skips every transform
  // and layout animation on the page; each section also draws its final state.
  return (
    <MotionConfig reducedMotion="user">
      <div className="home-root va-root">
        {/* Before the opening paints: a return visit shows it finished, with no draft frame.
            (Set as HTML so it runs while the server page parses; React never sees a script.
            scripts/postbuild.mjs hashes it into the CSP like every inline script.) */}
        <div hidden dangerouslySetInnerHTML={{ __html: `<script>${BUILD_DONE_SCRIPT}</script>` }} />
        {tier === "webgl" ? <World onFail={fail} /> : null}
        <Opening tier={tier} />
        <div ref={green} className="va-green">
          <div className="va-green-paint" aria-hidden="true" />
          <div className="va-grain" aria-hidden="true" />
          <Headline />
          <How />
          <BrandMarquee />
          <Who />
          <GeminiLines />
          <Build />
          <AskCard />
          <Controls onReplay={requestReplay} />
          {/* The green settles back into the page colour above the footer (as version C's world did). */}
          <div className="home-end" aria-hidden="true" />
        </div>
        <Rail />
      </div>
    </MotionConfig>
  );
}
