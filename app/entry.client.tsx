import { startTransition, StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { HydratedRouter } from "react-router/dom";

function hydrate() {
  startTransition(() => {
    hydrateRoot(
      document,
      <StrictMode>
        <HydratedRouter />
      </StrictMode>,
    );
  });
}

// The page is prerendered, so it can paint before React takes over. Hydrating
// after the first frame keeps that work out of the way of the first paint and
// the headline (LCP); the page looks the same either way.
requestAnimationFrame(() => setTimeout(hydrate, 0));
