import { useCallback, type ComponentPropsWithoutRef, type ReactNode, type Ref } from "react";
import { AppLink as RouterLink } from "@/components/kit/AppLink";
import { useLimeClaim } from "@/lib/lime";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "quiet";
type Size = "md" | "lg" | "icon";

type Shared = {
  variant?: Variant;
  size?: Size;
  /** Lucide icon element (use <Icon size={20} />). Placed after the label by default. */
  icon?: ReactNode;
  iconPosition?: "start" | "end";
  className?: string;
  children: ReactNode;
  /** A primary button counts toward "one lime fill on screen"; the header's own CTA opts out. */
  claimLime?: boolean;
  /** Any element ref (the element is a <button> or an <a>, depending on href). */
  ref?: Ref<HTMLElement>;
};

type AsButton = Shared & Omit<ComponentPropsWithoutRef<"button">, keyof Shared> & { href?: undefined };
type AsLink = Shared & Omit<ComponentPropsWithoutRef<"a">, keyof Shared> & { href: string };

const base =
  "inline-flex items-center justify-center gap-2 rounded-pill font-sans font-medium whitespace-nowrap select-none " +
  "transition-[background-color,color,border-color,transform] dur-2 ease-enter active:scale-98 " +
  "disabled:pointer-events-none disabled:opacity-50";

const sizes: Record<Size, string> = {
  md: "h-11 px-6 text-base",
  lg: "h-14 px-8 text-lg",
  // A 44px square for icon-only buttons; the label goes in aria-label.
  icon: "size-11 p-0",
};

const variants: Record<Variant, string> = {
  // The one lime fill on screen (DESIGN.md §1).
  primary: "bg-lime text-on-lime hover:bg-lime-2",
  secondary: "border border-ui-line text-paper hover:border-paper",
  quiet: "text-paper underline-optical hover:underline",
};

/** DESIGN.md §9 Button. Internal hrefs use the router; others are plain anchors. */
export function Button(props: AsButton | AsLink) {
  const { variant = "secondary", size = "md", icon, iconPosition = "end", className, children, claimLime = true, ref, ...rest } = props;
  const limeElRef = useLimeClaim<HTMLAnchorElement & HTMLButtonElement>(variant === "primary" && claimLime);
  // One element, two refs: the lime claim's and the caller's.
  const mergedRef = useCallback(
    (el: (HTMLAnchorElement & HTMLButtonElement) | null) => {
      limeElRef.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [limeElRef, ref],
  );
  const classes = cn(base, sizes[size], variants[variant], className);
  const content = (
    <>
      {icon && iconPosition === "start" ? icon : null}
      <span>{children}</span>
      {icon && iconPosition === "end" ? icon : null}
    </>
  );

  if ("href" in rest && typeof rest.href === "string") {
    const { href, ...anchor } = rest as Omit<AsLink, keyof Shared>;
    if (href.startsWith("/") && !href.startsWith("//")) {
      return (
        <RouterLink ref={mergedRef} to={href} className={classes} {...anchor}>
          {content}
        </RouterLink>
      );
    }
    return (
      <a ref={mergedRef} href={href} className={classes} {...anchor}>
        {content}
      </a>
    );
  }

  const { type = "button", ...button } = rest as Omit<AsButton, keyof Shared>;
  return (
    <button ref={mergedRef} type={type} className={classes} {...button}>
      {content}
    </button>
  );
}
