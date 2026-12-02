import type { ElementType, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = HTMLAttributes<HTMLElement> & {
  as?: ElementType;
  tone?: "dim" | "paper";
  children: ReactNode;
};

/**
 * DESIGN.md §9 Label: mono data label. Numbers and labels of four words or
 * fewer only, always lowercase, tabular, slashed zero. Never a paragraph.
 */
export function Label({ as: Tag = "span", tone = "dim", className, children, ...rest }: Props) {
  return (
    <Tag className={cn("mono text-label lowercase", tone === "dim" ? "text-dim" : "text-paper", className)} {...rest}>
      {children}
    </Tag>
  );
}
