// Border Beam (Magic UI, MIT): one lap of light around a shape.
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  /** Run the lap (it runs once each time this turns on). */
  play: boolean;
  /** Seconds per lap. */
  duration?: number;
  className?: string;
  children: ReactNode;
};

/** A conic band runs once round the child's edge (CSS only; reduced motion skips it). */
export function BorderBeam({ play, duration = 1.4, className, children }: Props) {
  return (
    <span
      className={cn("va-beam", className)}
      data-play={play ? "1" : "0"}
      style={{ "--beam-dur": `${duration}s` } as CSSProperties}
    >
      {children}
    </span>
  );
}
