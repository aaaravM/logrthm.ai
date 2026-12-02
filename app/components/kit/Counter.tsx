import { cn } from "@/lib/utils";

type Props = {
  value: number;
  /** Zero-pad to this many digits (the loader uses 3: 000 → 100). */
  digits?: number;
  /** serif: Newsreader. mono: Martian Mono. Both have tabular figures. */
  variant?: "serif" | "mono";
  /** Accessible text, e.g. "Loading, 42 percent". The digits themselves are aria-hidden. */
  label: string;
  className?: string;
};

/**
 * DESIGN.md §9 Counter. Both faces set every digit to the same width
 * (tabular-nums), so the number never jitters as it counts.
 */
export function Counter({ value, digits = 3, variant = "serif", label, className }: Props) {
  const text = String(Math.max(0, Math.round(value))).padStart(digits, "0");
  return (
    <span className={cn("inline-flex tabular-nums", variant === "serif" ? "font-display" : "mono", className)}>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">{text}</span>
    </span>
  );
}
