import type { LucideIcon } from "lucide-react";

type Props = {
  icon: LucideIcon;
  /** DESIGN.md §5: 16 with small text, 20 with body/UI, 24 standalone. */
  size?: 16 | 20 | 24;
  /** Accessible name. Omit for decorative icons (they get aria-hidden). */
  label?: string;
  className?: string;
};

/** The only way icons are drawn: Lucide, stroke 1.5, on the size grid. */
export function Icon({ icon: LucideComponent, size = 20, label, className }: Props) {
  return (
    <LucideComponent
      size={size}
      strokeWidth={1.5}
      absoluteStrokeWidth
      className={className}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
      focusable={false}
    />
  );
}
