import { Menu as MenuIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { Button } from "@/components/kit/Button";
import { Icon } from "@/components/kit/Icon";
import { TextLink } from "@/components/kit/Link";
import { NAV, HERO } from "@/content/site";
import { useScene } from "@/lib/scene-store";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";
import { Wordmark } from "./Wordmark";

type Props = { onOpenMenu: () => void };

/**
 * Fixed header, solid ink (no glass, DESIGN.md §1). Hides while scrolling down
 * past 240px and returns on scroll up (from the portfolio), but never while
 * focus is inside it. The CTA is lime only while no other primary button is in
 * view, so one lime fill is on screen at a time (DESIGN.md §1).
 */
export function Header({ onOpenMenu }: Props) {
  const { pathname } = useLocation();
  // Before anything is measured, home is the page with a lime CTA in its first screen.
  const otherLimeVisible = useScene((s) => (s.limeOnScreen === null ? pathname === "/" : s.limeOnScreen > 0 || s.askVisible));
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y > 240 && y - last > 2) setHidden(true);
      else if (last - y > 4 || y <= 240) setHidden(false);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "site-header fixed inset-x-0 top-0 z-[var(--z-header)] bg-ink transition-transform dur-3 ease-enter",
        hidden && "-translate-y-full focus-within:translate-y-0",
      )}
    >
      <div className="page-width flex h-16 items-center gap-6">
        <Wordmark />
        <nav aria-label="Main" className="ml-auto hidden items-center gap-6 whitespace-nowrap md:flex lg:gap-8">
          {NAV.map((item) => (
            <TextLink
              key={item.href}
              href={item.href}
              variant="nav"
              aria-current={pathname === item.href ? "page" : undefined}
            >
              {item.label}
            </TextLink>
          ))}
        </nav>
        <ThemeToggle className="hidden md:grid" />
        <Button
          href="/#ask"
          variant={otherLimeVisible ? "secondary" : "primary"}
          claimLime={false}
          className="ml-auto hidden md:ml-0 md:inline-flex"
        >
          {HERO.cta}
        </Button>
        <div className="-mr-3 ml-auto flex items-center gap-1 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={onOpenMenu}
            className="grid size-11 place-items-center text-paper transition-transform dur-2 ease-enter active:scale-98"
            aria-label="Open menu"
          >
            <Icon icon={MenuIcon} size={24} />
          </button>
        </div>
      </div>
    </header>
  );
}
