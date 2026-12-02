import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { setScene } from "@/lib/scene-store";
import { demoteTier, detectTier, type Tier } from "@/lib/device";

// three.js + R3F load only for the webgl tier, after the page has painted.
const Scene = lazy(() => import("./Scene"));

/**
 * The 3D layer is an enhancement: if its chunk fails to load (flaky network,
 * an old hash after a deploy) or anything inside it throws, the page keeps
 * going on the SVG loop instead of falling into the root "Something broke".
 */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    demoteTier();
    setScene({ sceneReady: false });
    const d = document.documentElement;
    delete d.dataset.sceneReady;
    d.dataset.tier = "static";
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * The persistent 3D layer. Mounted once in the root layout, outside <Outlet/>,
 * so the loop survives page changes (one continuous scene). Renders nothing on
 * the static tier; sections show their SVG fallbacks instead.
 */
export function SceneShell() {
  const [tier, setTier] = useState<Tier | null>(null);
  // The home page draws its own opening canvas and has no loop anchor for this
  // one, so it never mounts here (one WebGL context on that page, not two).
  const home = useLocation().pathname === "/";

  useEffect(() => {
    const decide = () => setTier(detectTier());
    // Let the first paint (and LCP) happen before deciding and loading 3D.
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(decide, { timeout: 600 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(decide, 200);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!tier) return;
    const d = document.documentElement;
    d.dataset.tier = tier;
  }, [tier]);

  if (tier !== "webgl" || home) return null;
  return (
    <div className="scene-shell" aria-hidden="true">
      <SceneBoundary>
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </SceneBoundary>
    </div>
  );
}
