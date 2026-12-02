import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Icon } from "@/components/kit/Icon";
import { TextLink } from "@/components/kit/Link";
import { CREDITS } from "@/content/site";
import { STUDIO } from "@/lib/brand";

/**
 * Footer: the wordmark, the one email address, LinkedIn and the credits.
 */
export function Footer() {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(STUDIO.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1900);
    } catch {
      window.location.href = `mailto:${STUDIO.email}`;
    }
  };

  return (
    <footer className="relative z-[var(--z-content)] mt-24 border-t border-rule">
      <div className="page-grid gap-y-12 py-16">
        <div className="col-span-full lg:col-span-5">
          {/* The traced logo wordmark: the one large wordmark moment (DESIGN.md §2). */}
          <img src="/media/wordmark.svg" alt="logrthm.ai" width={427} height={133} loading="lazy" decoding="async" className="theme-dark-only h-auto w-full max-w-loop" />
          <img src="/media/wordmark-light.svg" alt="logrthm.ai" width={427} height={133} loading="lazy" decoding="async" className="theme-light-only h-auto w-full max-w-loop" />
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            {/* Named as the action it is; the visible address stays inside the name. */}
            <button
              type="button"
              onClick={copy}
              aria-label={`Copy ${STUDIO.email}`}
              className="inline-flex min-h-11 items-center gap-2 text-lg underline decoration-1 underline-optical hover:decoration-2"
            >
              {STUDIO.email}
              <Icon icon={copied ? Check : Copy} size={20} className="icon-optical text-dim" />
            </button>
            <span className="sr-only" aria-live="polite">
              {copied ? "Email address copied" : ""}
            </span>
            <TextLink href={STUDIO.linkedin} variant="external">
              LinkedIn
            </TextLink>
          </div>
        </div>

        <div className="col-span-full flex flex-col gap-1 text-sm text-dim lg:col-span-8">
          <p>{CREDITS.fonts}</p>
          <p>
            {CREDITS.ui}{" "}
            {/* A plain link: a static file, not a route. */}
            <a href="/licenses.txt" className="text-paper underline underline-optical">
              Licences
            </a>
          </p>
          <p>{CREDITS.code}</p>
        </div>
      </div>
    </footer>
  );
}
