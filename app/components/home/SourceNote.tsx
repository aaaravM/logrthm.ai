import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { Label } from "@/components/kit/Label";
import { TextLink } from "@/components/kit/Link";
import type { Source } from "@/content/site";

/**
 * A claim with a source tab (founder section). The claim gets a
 * dotted underline; activating it opens a paper slip with the source and its
 * link. Only used where a public source exists.
 *
 * The trigger is an inline span with the button role, not a <button>: a real
 * button is an inline-block box, so a claim inside a sentence would wrap as a
 * separate block instead of flowing with the text around it.
 */
export function SourceNote({ source, children }: { source: Source; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const onKeyDown = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen((o) => !o);
    }
  };
  return (
    <>
      <span
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onKeyDown}
        className="cursor-pointer underline decoration-dotted decoration-1 underline-optical hover:decoration-solid"
      >
        {children}
      </span>
      <span
        id={id}
        role="note"
        hidden={!open}
        className="source-slip my-2 flex w-fit flex-col gap-1 rounded-sm bg-paper px-3 py-2 text-ink"
      >
        <Label className="text-ink">source</Label>
        {source.href ? (
          <TextLink href={source.href} variant="external" className="text-sm text-ink">
            {source.label}
          </TextLink>
        ) : (
          <span className="text-sm">{source.label}</span>
        )}
      </span>
    </>
  );
}
