import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { useTheme } from "@/lib/theme";
import { token } from "../lib/prefs";
import { world, type WorldColors } from "./store";

const WorldCanvas = lazy(() => import("./WorldCanvas"));

/** A failed chunk or a broken GPU: the page carries on with the flat opening. */
class Boundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * The world behind the whole home page (webgl tier only; Home decides). An
 * absolute layer the height of the page with a sticky, screen-sized view in
 * it: the canvas stays on screen for the whole page and scrolls away by itself
 * at the end, before the footer. Decorative: hidden from assistive tech, never
 * takes the pointer.
 */
export function World({ onFail }: { onFail: () => void }) {
  const theme = useTheme();
  const [colors, setColors] = useState<WorldColors | null>(null);

  useEffect(() => {
    const light = theme === "light";
    const c: WorldColors = {
      ink: token("--color-ink"),
      paper: token("--color-paper"),
      lime: token("--color-lime"),
      lime2: token("--color-lime-2"),
      green: token("--home-green"),
      glow: token(light ? "--color-lime-2" : "--color-paper"),
      light,
    };
    world.colors = c;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tokens are only readable from the live page
    setColors(c);
    world.wake();
  }, [theme]);

  useEffect(() => {
    const lost = () => onFail();
    window.addEventListener("hw-world-lost", lost);
    return () => window.removeEventListener("hw-world-lost", lost);
  }, [onFail]);

  return (
    <div className="hw-world" aria-hidden="true">
      <div className="hw-world-view">
        {colors ? (
          <Boundary onFail={onFail}>
            <Suspense fallback={null}>
              <WorldCanvas colors={colors} />
            </Suspense>
          </Boundary>
        ) : null}
      </div>
    </div>
  );
}
