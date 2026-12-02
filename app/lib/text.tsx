import { Fragment, type ReactNode } from "react";

/**
 * Keeps hyphenated and dashed compounds on one line ("machine-learning",
 * "deep-RL", "Jun–Jul 2026" stays "Jun–Jul"): browsers break after a hyphen
 * or en dash, which splits product terms and dates across lines.
 */
export function keepCompounds(text: string): ReactNode {
  const parts = text.split(/(\S+[-–]\S+)/);
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}
