// Cursor springs and chips after Smooth Cursor (Magic UI, MIT) and Following Pointer (Aceternity UI, free tier); status typing after Typing Animation (Magic UI, MIT).
import { forwardRef, useImperativeHandle, useRef } from "react";
import { cn } from "@/lib/utils";
import { CursorFace, type AgentId } from "./CursorFace";

/** One cursor of the opening: the shared face, with a status the engine types into [data-say]. */
function AgentCursor({ id, ref }: { id: AgentId; ref: (el: HTMLDivElement | null) => void }) {
  return (
    <div ref={ref} className="va-agent" data-agent={id} data-on="0" data-busy="0">
      <CursorFace agent={id}>
        <span data-say className="va-agent-say hc-say mono text-label" />
      </CursorFace>
    </div>
  );
}

export type AgentLayerHandle = { els: Partial<Record<AgentId, HTMLElement | null>> };

/** The cursors for one host. Decoration only: aria-hidden, never takes the pointer. */
export const AgentLayer = forwardRef<AgentLayerHandle, { ids: AgentId[]; className?: string }>(function AgentLayer({ ids, className }, ref) {
  const els = useRef<Partial<Record<AgentId, HTMLElement | null>>>({});
  useImperativeHandle(ref, () => ({ els: els.current }), []);
  return (
    <div aria-hidden="true" className={cn("va-agent-layer", className)}>
      {ids.map((id) => (
        <AgentCursor
          key={id}
          id={id}
          ref={(el) => {
            els.current[id] = el;
          }}
        />
      ))}
    </div>
  );
});
