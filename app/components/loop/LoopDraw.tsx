import { useId, type Ref } from "react";
import { LOOP_CENTERLINE_PATH, LOOP_FILL_PATH, LOOP_MAX_HALF_WIDTH } from "./paths";

type Props = {
  /** 0..1 how much of the stroke is painted. */
  progress: number;
  className?: string;
  /** Accessible name; omit when decorative. */
  title?: string;
  /** For animation without re-rendering: the mask stroke, whose stroke-dashoffset is 1 − progress. */
  maskRef?: Ref<SVGPathElement>;
};

/**
 * The loop drawn with SVG: the logo's own silhouette revealed by a mask that
 * travels along the brush stroke's centerline. No WebGL; used on phones, for
 * reduced motion, and as the instant first paint before the 3D scene loads.
 */
export function LoopDraw({ progress, className, title, maskRef }: Props) {
  const id = useId();
  const p = Math.min(1, Math.max(0, progress));
  return (
    <svg
      viewBox="0 0 400 400"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <mask id={`${id}-m`} maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="400">
          <path
            ref={maskRef}
            d={LOOP_CENTERLINE_PATH}
            fill="none"
            stroke="#fff"
            strokeWidth={LOOP_MAX_HALF_WIDTH * 2 + 8}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1 - p}
          />
        </mask>
      </defs>
      <path d={LOOP_FILL_PATH} fill="var(--color-lime, #A4C162)" fillRule="evenodd" mask={p >= 1 ? undefined : `url(#${id}-m)`} />
    </svg>
  );
}
