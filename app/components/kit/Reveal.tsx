import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = { as?: ElementType; className?: string; id?: string; style?: CSSProperties; children: ReactNode };

/**
 * The one clip-path reveal (DESIGN.md §7): the content rises
 * inside a mask padded for descenders, once, the first time it enters the
 * viewport. Without JS it is simply visible; reduced motion skips it (CSS).
 * Anything already on screen when the page hydrates stays as painted: hiding
 * it for a frame to reveal it again would read as a flicker, not a reveal.
 */
export function Reveal({ as: Tag = "div", className, id, style, children }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) return;
    el.dataset.reveal = "armed";
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        el.dataset.reveal = "play";
        io.disconnect();
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} id={id} style={style} className={cn("reveal", className)}>
      <span className="reveal-inner">{children}</span>
    </Tag>
  );
}
