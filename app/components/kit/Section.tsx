import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";

type Props = {
  id: string;
  heading: ReactNode;
  intro?: ReactNode;
  /** Visually hide the heading but keep it for the outline (e.g. sections led by a 3D object). */
  headingHidden?: boolean;
  className?: string;
  children?: ReactNode;
};

/**
 * DESIGN.md §9 Section: one <section> with an id, an H2, an optional intro and
 * the page grid. Rhythm (section padding, heading→intro 24px, intro→content
 * 48px) is built in so pages never set their own.
 */
export function Section({ id, heading, intro, headingHidden, className, children }: Props) {
  const headingId = useId();
  return (
    <section id={id} aria-labelledby={headingId} className={cn("section-pad relative", className)}>
      <div className="page-grid">
        <Reveal
          as="h2"
          id={headingId}
          className={cn(
            "col-span-full font-display text-3xl display-optical lg:col-span-8",
            headingHidden && "sr-only",
          )}
        >
          {heading}
        </Reveal>
        {intro ? (
          // A string intro is a paragraph (and gets the body text-wrap); other intros keep their own markup.
          typeof intro === "string" ? (
            <p className="col-span-full mt-6 max-w-lead text-lg text-dim lg:col-span-7">{intro}</p>
          ) : (
            <div className="col-span-full mt-6 max-w-lead text-lg text-dim lg:col-span-7">{intro}</div>
          )
        ) : null}
      </div>
      {children ? <div className="mt-12">{children}</div> : null}
    </section>
  );
}
