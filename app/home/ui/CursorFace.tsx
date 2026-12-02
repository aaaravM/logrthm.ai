// Cursor and chip look after Smooth Cursor (Magic UI, MIT, "Copyright (c) Magic UI") and Following Pointer (Aceternity UI, free tier).
import { Brush, CircleCheck, LayoutGrid, Type, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Icon } from "@/components/kit/Icon";

export type AgentId = "layout" | "type" | "paint" | "check";

const GLYPH: Record<AgentId, LucideIcon> = { layout: LayoutGrid, type: Type, paint: Brush, check: CircleCheck };

/**
 * What every named cursor on the home page looks like, whichever engine moves
 * it (the opening's or the sections'): a paper arrow and an ink-2 pill with
 * the glyph, the mono name, a lime dot while it works, and its short status.
 * The dot shows when the cursor's container has data-busy on.
 */
export function CursorFace({ agent, children }: { agent: AgentId; children?: ReactNode }) {
  return (
    <>
      <svg viewBox="0 0 16 16" className="hc-arrow" aria-hidden="true">
        <path d="M1 1l5.2 13.4 1.9-5.4 5.4-1.9z" />
      </svg>
      <span className="hc-chip">
        <Icon icon={GLYPH[agent]} size={16} />
        <span className="mono text-label text-paper">{agent}</span>
        <span className="hc-dot" />
        {children}
      </span>
    </>
  );
}
