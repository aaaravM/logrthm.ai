import { useSyncExternalStore } from "react";
import { AppLink as Link } from "@/components/kit/AppLink";
import { ThrowableLoop } from "@/components/loop/ThrowableLoop";
import { pageMeta } from "@/lib/seo";

export function meta() {
  return pageMeta({
    title: "Page not found · logrthm.ai",
    description: "This page isn’t on logrthm.ai.",
    path: "/404",
    noindex: true,
  });
}

/**
 * The 404: the loop left open, and the way back. Prerendered to /404.html so
 * Netlify serves it with a 404 status.
 */
// The real path is only known in the browser (the same /404.html is served for
// every unknown URL), so it is read after hydration; the prerender shows "this page".
const noop = () => () => {};
function useClientPath() {
  return useSyncExternalStore(
    noop,
    () => window.location.pathname,
    () => null,
  );
}

export default function NotFound() {
  const pathname = useClientPath();
  return (
    <div className="page-grid min-h-svh content-center gap-y-12 pt-24 pb-16">
      <div className="col-span-full lg:col-span-6">
        <h1 className="font-display text-display display-optical">This page isn’t here.</h1>
        <p className="mt-6 text-lg text-dim">
          {!pathname || pathname.replace(/\/$/, "") === "/404" ? (
            "This page"
          ) : (
            <span className="mono text-sm">{pathname}</span>
          )}{" "}
          isn’t on this site.
        </p>
        <p className="mt-8">
          <Link to="/" className="underline underline-optical">
            Back to the start
          </Link>
        </p>
      </div>
      <div className="col-span-full lg:col-span-5 lg:col-start-8">
        {/* The loop, left open (the one place the stroke never closes), and throwable. */}
        <ThrowableLoop />
      </div>
    </div>
  );
}
