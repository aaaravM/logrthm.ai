import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { AppLink as Link } from "@/components/kit/AppLink";
import { Button } from "@/components/kit/Button";
import { Icon } from "@/components/kit/Icon";
import { HERO, NAV } from "@/content/site";
import { useLenis } from "@/lib/lenis-context";

type Props = { open: boolean; onClose: () => void };

/**
 * Full-screen menu (native <dialog>: focus trap, inert page, Esc to close).
 */
export function Menu({ open, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const lenis = useLenis();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      lenis?.stop();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open, lenis]);

  return (
    <dialog
      ref={ref}
      // "close" fires for Esc as well as d.close(), so scrolling always resumes.
      onClose={() => {
        lenis?.start();
        onClose();
      }}
      aria-label="Menu"
      className="menu-dialog m-0 h-svh max-h-none w-full max-w-none bg-ink p-0 text-paper"
    >
      {open ? (
      <>
      <div className="page-width flex h-16 items-center justify-end">
        <button type="button" onClick={onClose} className="grid size-11 place-items-center" aria-label="Close menu">
          <Icon icon={X} size={24} />
        </button>
      </div>
      <nav aria-label="Menu" className="page-width flex flex-col gap-12 pb-16">
        <ul className="flex flex-col gap-2">
          {NAV.map((item) => (
            <li key={item.href}>
              <Link to={item.href} onClick={onClose} className="font-display text-3xl lowercase">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        {/* The menu covers the header, so this is the one lime fill on screen. */}
        <div>
          <Button href="/#ask" variant="primary" size="lg" claimLime={false} onClick={onClose}>
            {HERO.cta}
          </Button>
        </div>
      </nav>
      </>
      ) : null}
    </dialog>
  );
}
