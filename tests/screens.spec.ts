import { expect, test } from "@playwright/test";

// Every page at the four review widths. Fails on console errors or failed requests.
// "/nope" and "/a/b" are unknown addresses: their document is a 404 on purpose
// (Netlify serves 404.html for them); everything else on those pages must
// still load, and the page must be the 404 page.
const ROUTES = ["/", "/about", "/404", "/nope", "/a/b"];
const NOT_FOUND = new Set(["/404", "/nope", "/a/b"]);
const WIDTHS = [390, 768, 1440, 1920];

const HEIGHT = (width: number) => (width < 768 ? 844 : width < 1440 ? 1024 : width < 1920 ? 900 : 1080);

for (const width of WIDTHS) {
  // Phone and tablet widths are emulated as touch devices, so they get what
  // phones get (the static tier: SVG loop, snap strip), not a narrow desktop.
  const touch = width < 1024;
  test.describe(`${width}px${touch ? " touch" : ""}`, () => {
    test.use({ viewport: { width, height: HEIGHT(width) }, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
    for (const route of ROUTES) {
      registerScreen(route, width);
    }
  });
}

function registerScreen(route: string, width: number) {
  {
    test(`${route} @ ${width}px`, async ({ page, baseURL }) => {
      const problems: string[] = [];
      const documentUrl = new URL(route, baseURL).href;
      page.on("console", (m) => {
        if (m.type() !== "error") return;
        // The browser logs the expected 404 of the document itself.
        if (NOT_FOUND.has(route) && /404/.test(m.text()) && m.location().url === documentUrl) return;
        problems.push(`console: ${m.text()}`);
      });
      page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
      page.on("requestfailed", (r) => problems.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
      page.on("response", (r) => {
        if (r.status() < 400) return;
        if (NOT_FOUND.has(route) && r.status() === 404 && r.request().resourceType() === "document") return;
        problems.push(`http ${r.status()}: ${r.url()}`);
      });

      // Screens show the finished page (a return visit); the home page's first-visit
      // cursor build has its own checks (scripts/dev/behaviour-checks.mjs).
      await page.addInitScript(() => localStorage.setItem("logrthm:home:built", "1"));
      const res = await page.goto(route, { waitUntil: "networkidle" });
      if (NOT_FOUND.has(route) && route !== "/404") {
        expect(res?.status()).toBe(404);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page isn’t here.");
      }
      // Every page has exactly one h1 (on home: the wordmark in the opening).
      await expect(page.locator("h1")).toHaveCount(1);
      // Scroll through once so lazy images load, then return to the top.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight * 0.8) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 120));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForLoadState("networkidle");
      // Let the header finish sliding back in (and any reveal settle) before the shot.
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity), undefined, { timeout: 5000 }).catch(() => undefined);
      await page.waitForTimeout(450);
      const name = route === "/" ? "home" : route.replaceAll("/", "_").replace(/^_/, "");
      await page.screenshot({ path: `test-results/screens/${name}-${width}.png`, fullPage: true });

      expect(problems, problems.join("\n")).toEqual([]);
    });
  }
}
