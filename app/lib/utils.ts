import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge our token names (DESIGN.md), so a size like
// `text-label` and a colour like `text-ink` are never mistaken for each other.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      color: ["ink", "ink-2", "ink-3", "paper", "dim", "rule", "ui-line", "lime", "lime-2", "transparent", "current"],
      text: ["label", "sm", "base", "lg", "xl", "2xl", "3xl", "display"],
      radius: ["sm", "md", "lg", "pill"],
      shadow: ["float"],
      font: ["display", "sans", "mono"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
