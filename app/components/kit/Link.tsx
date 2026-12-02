import { ArrowUpRight } from "lucide-react";
import { useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { AppLink as RouterLink } from "@/components/kit/AppLink";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";
import { Scramble } from "./Scramble";

type Variant = "inline" | "nav" | "external";

type Props = Omit<ComponentPropsWithoutRef<"a">, "href"> & {
  href: string;
  variant?: Variant;
  children: ReactNode;
};

const variants: Record<Variant, string> = {
  inline:
    "underline decoration-1 underline-optical hover:decoration-2 transition-[text-decoration-thickness] dur-2",
  nav: "lowercase text-dim hover:text-paper aria-[current=page]:text-paper transition-colors dur-2",
  external:
    "inline-flex items-baseline gap-1 underline decoration-1 underline-optical hover:decoration-2",
};

/** DESIGN.md §9 Link. Internal paths use the router; external ones open in place with an arrow. */
export function TextLink({ href, variant = "inline", className, children, ...rest }: Props) {
  const classes = cn(variants[variant], className);
  const internal = href.startsWith("/") && !href.startsWith("//");
  const [hot, setHot] = useState(false);
  if (internal) {
    // Nav links scramble on hover/focus; the word itself stays the accessible name.
    const label =
      variant === "nav" && typeof children === "string" ? (
        <Scramble text={children} active={hot} />
      ) : (
        children
      );
    return (
      <RouterLink
        to={href}
        className={classes}
        onPointerEnter={() => setHot(true)}
        onPointerLeave={() => setHot(false)}
        onFocus={() => setHot(true)}
        onBlur={() => setHot(false)}
        {...rest}
      >
        {label}
      </RouterLink>
    );
  }
  return (
    <a href={href} className={classes} {...rest}>
      {children}
      {variant === "external" ? <Icon icon={ArrowUpRight} size={16} className="icon-optical" /> : null}
    </a>
  );
}
