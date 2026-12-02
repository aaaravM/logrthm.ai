import { forwardRef } from "react";
import { Link, type LinkProps } from "react-router";

/**
 * Every internal link goes through here so page changes use the View
 * Transitions API. Browsers without it navigate instantly;
 * reduced motion disables the animation in CSS.
 */
export const AppLink = forwardRef<HTMLAnchorElement, LinkProps>(function AppLink(props, ref) {
  return <Link ref={ref} viewTransition {...props} />;
});
