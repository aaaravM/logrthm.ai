import type { CSSProperties, ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  as?: ElementType;
  /** md = 32px padding, sm = 16px (DESIGN.md §9). */
  padding?: "md" | "sm";
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  // Passed through to the element (e.g. `to` when as={Link}, aria-*, tabIndex).
  [key: string]: unknown;
};

const PAD = { md: 8, sm: 4 } as const;

/**
 * DESIGN.md §9 Card: one surface for one thing. Exposes --r-outer and --pad so
 * children use the `r-inner` utility (inner radius = outer − padding).
 */
export function Card({ as: Tag = "div", padding = "md", className, style, children, ...rest }: Props) {
  const vars = {
    "--r-outer": "var(--radius-lg)",
    "--pad": `calc(var(--spacing) * ${PAD[padding]})`,
    ...style,
  } as CSSProperties;
  return (
    <Tag className={cn("rounded-lg bg-ink-2", padding === "md" ? "p-8" : "p-4", className)} style={vars} {...rest}>
      {children}
    </Tag>
  );
}
