import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";
import type { Route } from "./+types/root";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { Menu } from "@/components/layout/Menu";
import { SceneShell } from "@/components/scene/SceneShell";
import { COLORS, STUDIO } from "@/lib/brand";
import { THEME_SCRIPT } from "@/lib/theme";
import { focusRouteTarget, markNavigated } from "@/lib/route-focus";
import { SmoothScroll } from "@/lib/smooth-scroll";
import serifUrl from "./styles/fonts/newsreader-latin-400-opsz-normal.woff2?url";
import sansUrl from "../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url";
// The whole stylesheet is inlined (7.5 KB brotli): no render-blocking request
// before first paint. ?inline still runs Tailwind and rewrites font URLs.
import css from "./app.css?inline";

export const links: Route.LinksFunction = () => [
  { rel: "preload", href: serifUrl, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
  { rel: "preload", href: sansUrl, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
];

export function Layout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the inline head scripts set data-theme (and the home page data-home-build) before hydration.
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content={COLORS.ink} />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content={COLORS.cream} />
        {/* Before first paint: the remembered theme, else the device's (no flash). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <Meta />
        <Links />
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // Client-side navigation moves focus like a page load would: to the #target
  // of a hash link, otherwise to the new page's heading, so the next Tab starts
  // there and screen readers hear where they landed. Keyed on the navigation
  // (a link to the current URL counts too); not on the first load, and
  // StrictMode's second mount run is recognised by the unchanged key.
  const location = useLocation();
  const lastNav = useRef<string | null>(null);
  // The key alone isn't unique: entries without router state (the landing
  // page, native #fragment links) all have the key "default".
  const navId = `${location.key}|${location.pathname}${location.search}${location.hash}`;
  useEffect(() => {
    const first = lastNav.current === null;
    const same = lastNav.current === navId;
    lastNav.current = navId;
    if (first || same) return;
    markNavigated();
    focusRouteTarget(window.location.hash);
  }, [navId]);

  return (
    <SmoothScroll>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SceneShell />
      <Header onOpenMenu={() => setMenuOpen(true)} />
      {/* No z-index here: it would trap the loader under the header. DOM order
          already paints main above the fixed canvas (both at z auto/0). */}
      <main id="main" className="relative">
        <Outlet />
      </main>
      <Footer />
      <Menu open={menuOpen} onClose={closeMenu} />
    </SmoothScroll>
  );
}

export function meta() {
  return [
    { title: "logrthm.ai" },
    {
      name: "description",
      content: `${STUDIO.name} is a one-person studio that builds custom apps, agentic systems and machine-learning models for businesses anywhere in the US.`,
    },
  ];
}


export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main id="main" className="page-width section-pad">
      <h1 className="font-display text-3xl">{notFound ? "This page isn’t here." : "Something broke."}</h1>
      <p className="mt-6 text-lg text-dim">
        {notFound ? "The page you asked for isn’t in the log." : "Reload the page, or come back in a minute."}
      </p>
      <p className="mt-8">
        <a href="/" className="underline underline-optical">
          Back to logrthm.ai
        </a>
      </p>
    </main>
  );
}
