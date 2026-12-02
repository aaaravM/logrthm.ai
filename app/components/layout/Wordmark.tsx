import { AppLink as Link } from "@/components/kit/AppLink";
import { cn } from "@/lib/utils";

/**
 * The wordmark at nav size: the traced logo itself (public/media/wordmark.svg,
 * the same file as the footer), never re-set in a web font. "log" is lime-2
 * and "rthm.ai" paper, exactly as the logo splits it. The viewBox is 122 × 38.
 */
export function Wordmark({ className }: { className?: string }) {
  return (
    <Link to="/" className={cn("inline-flex shrink-0", className)} aria-label="logrthm.ai, home">
      {/* 96px wide: the width the typed nav wordmark had. */}
      <img src="/media/wordmark.svg" alt="" width={122} height={38} decoding="async" className="theme-dark-only h-auto w-24" />
      {/* Light theme: "rthm.ai" dark grey on cream, "log" in the logo's own lime. */}
      <img src="/media/wordmark-light.svg" alt="" width={122} height={38} decoding="async" className="theme-light-only h-auto w-24" />
    </Link>
  );
}
