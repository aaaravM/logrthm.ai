let navigated = false;
/** Set by the root layout on the first client-side navigation. */
export function markNavigated() {
  navigated = true;
}
/** False on the page the visitor loaded; true once they've moved within the site. */
export function hasNavigated() {
  return navigated;
}

/**
 * Where focus goes after a client-side navigation, like a page load: the
 * element the #hash names, otherwise the page's <h1>. Shared by the root
 * layout (every navigation) and the loader (after an intro that kept the page
 * inert, so the first attempt couldn't land).
 */
export function focusRouteTarget(hash: string) {
  let target: Element | null = null;
  if (hash.length > 1) {
    let id = hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // A malformed escape (#100%) is just an id that doesn't exist.
    }
    target = document.getElementById(id);
  }
  target ??= document.querySelector("main h1");
  if (!(target instanceof HTMLElement)) return;
  if (!target.matches("a[href], button, input, textarea, select, [tabindex]")) target.tabIndex = -1;
  target.focus({ preventScroll: true });
}
