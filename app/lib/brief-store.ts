import { useSyncExternalStore } from "react";

/** The visitor's draft brief, shared between the scope demo / build pages and the contact form. */
let brief = "";
const listeners = new Set<() => void>();

export function setBrief(text: string) {
  brief = text;
  for (const l of listeners) l();
}

export function useBrief() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => brief,
    () => "",
  );
}
