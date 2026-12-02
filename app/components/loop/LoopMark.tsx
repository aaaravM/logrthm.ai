import { useId } from "react";
import { cn } from "@/lib/utils";
import { LOOP_FILL_PATH } from "./paths";

type Props = {
  /** Makes this box an anchor for the persistent 3D loop (it docks here). */
  anchor?: boolean;
  className?: string;
};

/**
 * A small, static loop mark. When it is a 3D anchor, the painted loop sits on
 * top of it and this SVG fades out underneath.
 */
export function LoopMark({ anchor, className }: Props) {
  const clip = useId();
  return (
    <div data-loop-anchor={anchor ? "dock" : undefined} className={cn("relative aspect-square", className)}>
      <svg viewBox="0 0 400 400" className="loop-mark size-full" aria-hidden="true">
        <defs>
          <clipPath id={clip}>
            <path d={LOOP_FILL_PATH} fillRule="evenodd" />
          </clipPath>
        </defs>
        <path d={LOOP_FILL_PATH} fill="var(--color-lime)" fillRule="evenodd" />
      </svg>
    </div>
  );
}
