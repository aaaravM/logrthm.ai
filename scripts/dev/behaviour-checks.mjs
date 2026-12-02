// Behaviour checks for fixes that screenshots can't show. Run against the
// built site: node scripts/serve-static.mjs 4174, then
// node scripts/dev/behaviour-checks.mjs [http://localhost:4174]
import { existsSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:4174";
const browser = await chromium.launch({ channel: "msedge" });
const results = [];
const check = (name, ok, detail = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);

// Check 4's word list: private/terms.txt, one term per line (# for comments).
// A local file, not part of the repo; without it check 4 skips the word test.
function privateTerms() {
  const file = new URL("../../private/terms.txt", import.meta.url);
  if (!existsSync(file)) return null;
  const words = readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return words.length ? new RegExp(words.join("|"), "i") : null;
}

// Every three.js warning on the home page (2026-12-01 review: a deprecated
// material property logged on every visit).
const threeWarnings = [];
// Every page error, console error and failed request across all checks
// (including the first-visit build and every interaction), asserted at the end.
// Expected: the document 404s of unknown addresses, and the form POST, which
// fails locally on purpose (Netlify Forms only exist on Netlify).
const everyProblem = [];
// skipBuild: a return visit, so the home page's opening shows finished (no cursor build).
async function fresh(width = 1440, height = 900, skipBuild = true, options = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, ...options });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    everyProblem.push(`pageerror: ${e.name}: ${e.message} (${page.url()})`);
  });
  page.on("console", (m) => {
    if (m.type() === "warning" && /THREE\.\w+Material/.test(m.text())) threeWarnings.push(m.text().slice(0, 160));
    if (m.type() !== "error") return;
    if (/status of 404/.test(m.text()) && /\/(nope|a\/b)$/.test(m.location().url)) return;
    if (/status of 404/.test(m.text()) && new URL(m.location().url).pathname === "/") return; // the form POST
    everyProblem.push(`console: ${m.text()} (${m.location().url})`);
  });
  page.on("requestfailed", (r) => everyProblem.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
  if (skipBuild) await page.addInitScript(() => localStorage.setItem("logrthm:home:built", "1"));
  return { ctx, page, errors };
}

// 1. Phone menu: Esc closes it and the wheel still scrolls (Lenis restarted).
{
  const { ctx, page } = await fresh(390, 844);
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.waitForSelector("dialog[open]");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  await page.mouse.move(195, 420);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(1200);
  const y = await page.evaluate(() => window.scrollY);
  check("wheel scrolls after Esc closes the menu", y > 300, `scrollY ${y}`);
  await ctx.close();
}

// 2. One lime fill: on /about with the page CTA in view, the header CTA is outlined.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/about`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const limeFills = await page.evaluate(() => {
    const lime = getComputedStyle(document.documentElement).getPropertyValue("--color-lime").trim();
    const probe = document.createElement("div");
    probe.style.color = lime;
    document.body.append(probe);
    const want = getComputedStyle(probe).color;
    probe.remove();
    return [...document.querySelectorAll("a, button")].filter((el) => {
      const r = el.getBoundingClientRect();
      const visible = r.bottom > 0 && r.top < innerHeight && r.width > 0;
      return visible && getComputedStyle(el).backgroundColor === want;
    }).length;
  });
  check("about: one lime fill in the first screen", limeFills === 1, `${limeFills} lime fills`);
  await ctx.close();
}

// 3. Hold to send: a short Enter press arms "Press again", a second one sends.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/#ask`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  await page.fill('[data-field="name"] input', "Test");
  await page.fill('[data-field="need"] textarea', "A scheduling app for a small clinic.");
  await page.fill('[data-field="email"] input', "test@example.com");
  await page.click("text=Review before sending");
  await page.waitForTimeout(300);
  const focusedReceipt = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  check("review moves focus to the receipt", focusedReceipt === "What you’re about to send", String(focusedReceipt));
  // Its name changes when armed, so find it by its hint instead.
  const hold = page.locator("#ask button[aria-describedby]");
  await hold.waitFor();
  await hold.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  const armed = await hold.textContent();
  check("short Enter arms the second press", /press again/i.test(armed ?? ""), armed ?? "");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(800);
  const status = await page.locator("#ask [role=status]").textContent();
  // Locally the POST fails on purpose (no Netlify Forms), so the error state is the right outcome.
  check("second press sends (local server: error state)", /didn’t send/.test(status ?? ""), status ?? "");
  const focusAfterError = await page.evaluate(() => document.activeElement?.textContent ?? "");
  check("after an error, focus is back on the send button", /hold to send/i.test(focusAfterError), focusAfterError);
  await ctx.close();
}

// 4. None of the word list's terms on the pages, and no links to /log.
{
  const { ctx, page } = await fresh();
  const terms = privateTerms();
  if (!terms) console.log("check 4: no private/terms.txt here, so the word test is skipped");
  for (const path of ["/", "/about", "/404"]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    const html = await page.content();
    const hit = terms ? html.match(terms) : null;
    check(`${path}: none of the listed terms in the page`, !hit, hit?.[0] ?? "");
    const logLinks = await page.locator('a[href^="/log"]').count();
    check(`${path}: no links to /log`, logLinks === 0, `${logLinks} links`);
  }
  await ctx.close();
}

// 5. The opening build: plays on a first visit, Skip finishes it, and it
//    doesn't play again on a client-side return to "/".
{
  const { ctx, page } = await fresh(1440, 900, false);
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  const ran = await page
    .waitForFunction(() => document.querySelector(".va-stage")?.getAttribute("data-phase") === "run", undefined, { timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  await page.getByRole("button", { name: "Skip" }).click();
  const skipped = await page
    .waitForFunction(() => document.querySelector(".va-stage")?.getAttribute("data-phase") === "done", undefined, { timeout: 3000 })
    .then(() => true)
    .catch(() => false);
  await page.click('a[href="/about"] >> nth=0');
  await page.waitForURL("**/about");
  await page.click(".site-header a[href='/']");
  await page.waitForURL((u) => u.pathname === "/");
  await page.waitForTimeout(300);
  const again = await page.evaluate(() => document.querySelector(".va-stage")?.getAttribute("data-phase"));
  check("build plays on a first visit", ran);
  check("Skip finishes the build", skipped);
  check("build doesn't replay on a client-side return home", again === "done", String(again));
  await ctx.close();
}

// 6. Unknown address: 404 status and the 404 page, hydrated without errors.
{
  const { ctx, page, errors } = await fresh();
  const res = await page.goto(`${BASE}/nope`, { waitUntil: "networkidle" });
  const h1 = await page.locator("h1").textContent();
  const path = await page.locator("main p .mono").first().textContent().catch(() => "");
  check("/nope is a 404 with the 404 page", res?.status() === 404 && /isn’t here/.test(h1 ?? ""), `${res?.status()} ${h1}`);
  check("/nope names the real address", path === "/nope", String(path));
  check("/nope hydrates cleanly", errors.length === 0, errors.join("; "));
  await ctx.close();
}

// 7. Phone hero: the headline and the CTA are in the first screen.
{
  const { ctx, page } = await fresh(390, 844);
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const box = await page.getByRole("link", { name: "Ask for an app" }).last().boundingBox();
  const ctas = await page.evaluate(() =>
    [...document.querySelectorAll("#top a")].filter((a) => a.textContent?.trim() === "Ask for an app").map((a) => a.getBoundingClientRect().bottom),
  );
  check("phone: hero CTA inside the first 844px", ctas.length > 0 && ctas[0] <= 844, `bottom ${ctas[0]?.toFixed(0)} (${box ? "found" : "no box"})`);
  await ctx.close();
}

// 8. Ctrl+K does nothing now (the palette is gone): no dialog opens.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/about`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(300);
  const open = await page.locator("dialog[open]").count();
  check("Ctrl+K opens nothing", open === 0, `${open} open`);
  await ctx.close();
}

// 9. Header "Ask for an app" from another page: focus lands on the form section.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/about`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.locator(".site-header a[href='/#ask']").focus();
  await page.keyboard.press("Enter");
  await page.waitForURL((u) => u.pathname === "/" && u.hash === "#ask");
  await page.waitForTimeout(600);
  const id = await page.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName);
  check("client nav to /#ask moves focus to #ask", id === "ask", String(id));
  // The header is slid away after the scroll down; keyboard focus brings it back.
  await page.locator(".site-header a[href='/']").first().focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  const h1 = await page.evaluate(() => (document.activeElement?.tagName === "H1" ? "h1" : document.activeElement?.tagName));
  check("client nav home moves focus to the h1", h1 === "h1", String(h1));
  await ctx.close();
}

// 10. A deeper unknown path is the 404 page too, hydrated cleanly.
{
  const { ctx, page, errors } = await fresh();
  const res = await page.goto(`${BASE}/a/b`, { waitUntil: "networkidle" });
  const h1 = await page.locator("h1").textContent();
  check("/a/b is a 404 page, hydrated cleanly", res?.status() === 404 && /isn’t here/.test(h1 ?? "") && errors.length === 0, `${res?.status()} ${errors.join("; ")}`);
  await ctx.close();
}

// 11. Left alone, the build ends by itself, the cursors leave, and they
//     leave no readouts behind (no ✓ / ✗ chips or measured notes).
{
  const { ctx, page } = await fresh(1440, 900, false);
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  const ended = await page
    .waitForFunction(() => document.querySelector(".va-stage")?.getAttribute("data-phase") === "done", undefined, { timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  check("build ends by itself", ended);
  await page.waitForTimeout(800);
  const cursorsOn = await page.locator('.va-agent[data-on="1"]').count();
  check("the opening's cursors leave", cursorsOn === 0, `${cursorsOn} on screen`);
  const text = await page.evaluate(() => document.body.innerText);
  const readout = text.match(/[✓✗]|\d+\s*rows|\d+ steps ·|contrast \d|one h1|tap targets|layout shift|fields ·/);
  check("home: no cursor readouts in the page", !readout, readout?.[0] ?? "");
  await ctx.close();
}

// 12. On a first visit, the wheel scrolls (the build never holds the page).
{
  const { ctx, page } = await fresh(1440, 900, false);
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.mouse.move(700, 450);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(1200);
  const y = await page.evaluate(() => window.scrollY);
  check("wheel scrolls during the first-visit build", y > 300, `scrollY ${y}`);
  await ctx.close();
}

// 13. On the landing page, the hero's own #ask link moves focus to the form.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.locator('#top a[href="#ask"]').focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(800);
  const id = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
  check("landing page: hero #ask link moves focus to #ask", id === "ask", String(id));
  await ctx.close();
}

// 14. Focus inside a paper source slip is visible (an ink ring, not paper on
//     paper). Ink is the theme's: near-black in dark, cream in light.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/about`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  const note = page.locator('[role="button"][aria-controls]').first();
  await note.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  const ring = await page.evaluate(() => {
    const el = document.activeElement;
    const s = getComputedStyle(el);
    const probe = document.createElement("div");
    probe.style.color = getComputedStyle(document.documentElement).getPropertyValue("--color-ink").trim();
    document.body.append(probe);
    const ink = getComputedStyle(probe).color;
    probe.remove();
    return { inSlip: !!el?.closest(".source-slip"), color: s.outlineColor, style: s.outlineStyle, ink };
  });
  check("focus ring inside the source slip is ink", ring.inSlip && ring.style !== "none" && ring.color === ring.ink, JSON.stringify(ring));
  await ctx.close();
}

// 15. Home: exactly one h1 (the wordmark in the opening).
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const h1s = await page.locator("h1").count();
  const name = await page.locator("h1").first().innerText().catch(() => "");
  check("home: one h1", h1s === 1, `${h1s} h1 · "${name.trim()}"`);
  await ctx.close();
}

// 16. Theme switch: flips the page, and the home page's green flips with it.
{
  const { ctx, page } = await fresh();
  await page.addInitScript(() => localStorage.setItem("logrthm:theme", "dark"));
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const green = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--home-green").trim());
  const before = { theme: await page.evaluate(() => document.documentElement.dataset.theme), green: await green() };
  await page.locator(".site-header .theme-toggle:visible").click();
  await page.waitForTimeout(900);
  const after = { theme: await page.evaluate(() => document.documentElement.dataset.theme), green: await green() };
  const stored = await page.evaluate(() => localStorage.getItem("logrthm:theme"));
  check("theme switch flips dark → light and remembers it", before.theme === "dark" && after.theme === "light" && stored === "light", `${before.theme} → ${after.theme}, stored ${stored}`);
  check("the home page's green flips with the theme", before.green !== after.green && !!after.green, `${before.green} → ${after.green}`);
  await ctx.close();
}

// 17. The page's controls: Hide cursors and Pause motion set the html switches; Replay plays the opening build again.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.getByRole("switch", { name: "Hide cursors" }).click();
  const hidden = await page.evaluate(() => document.documentElement.dataset.homeAgents);
  await page.getByRole("switch", { name: "Hide cursors" }).click();
  await page.getByRole("switch", { name: "Pause motion" }).click();
  const paused = await page.evaluate(() => "homePaused" in document.documentElement.dataset);
  await page.getByRole("switch", { name: "Pause motion" }).click();
  check("Hide cursors sets data-home-agents", hidden === "off", String(hidden));
  check("Pause motion sets data-home-paused", paused);
  await page.getByRole("button", { name: "Replay the build" }).click();
  const replayed = await page
    .waitForFunction(() => document.querySelector(".va-stage")?.getAttribute("data-phase") === "run" && window.scrollY < 10, undefined, { timeout: 3000 })
    .then(() => true)
    .catch(() => false);
  check("Replay the build goes back to the top and plays the opening build", replayed);
  await page.waitForTimeout(200);
  const focused = await page.evaluate(() => document.activeElement?.hasAttribute("data-skip") ?? false);
  check("Replay the build moves keyboard focus to the build's Skip", focused);
  await ctx.close();
}

// Scroll the page (Lenis listens to the wheel; scrollTo works too) so an element is in the middle.
async function centre(page, selector) {
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - innerHeight / 2 + el.getBoundingClientRect().height / 2);
  }, selector);
}

// 18. The glass survives the production CSS build: the header pill on the
//     green and the Ask card blur what's behind them (the minifier once
//     dropped the unprefixed backdrop-filter, and only the build showed it).
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await centre(page, "#how-it-works");
  await page.waitForFunction(() => document.documentElement.dataset.homeZone === "green", undefined, { timeout: 4000 }).catch(() => undefined);
  await page.waitForTimeout(400);
  const pill = await page.evaluate(() => getComputedStyle(document.querySelector(".site-header")).backdropFilter);
  const card = await page.evaluate(() => getComputedStyle(document.querySelector(".c-glass")).backdropFilter);
  check("header pill on the green is frosted glass (backdrop-filter)", /blur/.test(pill), pill);
  check("the Ask card is frosted glass (backdrop-filter)", /blur/.test(card), card);
  await ctx.close();
}

// 19. Reduced motion: How it works shows each step's demo finished at once
//     (no cross-fade, every test ticked) and Who builds it stays still.
{
  const { ctx, page } = await fresh(1440, 900, true, { reducedMotion: "reduce" });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await centre(page, '#how-it-works li[data-i="2"]');
  await page.waitForTimeout(400);
  const plate = await page.evaluate(() => {
    const p = document.querySelector("#how-it-works .sticky .b-plate");
    const ticks = p ? [...p.querySelectorAll("span.size-8")].filter((e) => e.className.includes("bg-lime")).length : -1;
    const blurred = p ? [...p.querySelectorAll("*")].some((e) => /blur\(/.test(e.style?.filter ?? "")) : true;
    return { ticks, blurred };
  });
  check("reduced motion: step 3's demo is drawn finished within 100 ms", plate.ticks === 5 && !plate.blurred, JSON.stringify(plate));
  const howMutations = await page.evaluate(
    () =>
      new Promise((res) => {
        const el = document.querySelector("#how-it-works .sticky .b-plate");
        let n = 0;
        const mo = new MutationObserver((l) => (n += l.length));
        mo.observe(el, { attributes: true, childList: true, subtree: true, characterData: true });
        setTimeout(() => (mo.disconnect(), res(n)), 1000);
      }),
  );
  check("reduced motion: the How it works plate is still for 1 s", howMutations === 0, `${howMutations} mutations`);
  await centre(page, "#who");
  await page.waitForTimeout(900);
  const whoMutations = await page.evaluate(
    () =>
      new Promise((res) => {
        const el = document.querySelector("#who");
        let n = 0;
        const mo = new MutationObserver((l) => (n += l.filter((m) => m.attributeName === "style" || m.type !== "attributes").length));
        mo.observe(el, { attributes: true, childList: true, subtree: true, characterData: true });
        setTimeout(() => (mo.disconnect(), res(n)), 1000);
      }),
  );
  check("reduced motion: Who builds it is still for 1 s", whoMutations === 0, `${whoMutations} mutations`);
  // The Pause motion switch can't be turned off while the device asks for less motion, and says why.
  const sw = page.getByRole("switch", { name: "Pause motion" });
  await sw.scrollIntoViewIfNeeded();
  const before = await sw.getAttribute("aria-checked");
  await sw.click({ force: true });
  const after = await sw.getAttribute("aria-checked");
  const locked = (await sw.getAttribute("aria-disabled")) === "true";
  const stored = await page.evaluate(() => localStorage.getItem("logrthm:home:paused"));
  check("reduced motion: Pause motion shows on, locked, and a click stores nothing", before === "true" && after === "true" && locked && stored === null, `${before}/${after}/${locked}/${stored}`);
  await ctx.close();
}

// 20. The section rail: out of the accessibility tree (inert) on the first
//     screen, live on the green, and gone again over the footer.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const rail = () => page.evaluate(() => document.querySelector('nav[aria-label="Sections"]')?.hasAttribute("inert"));
  const top = await rail();
  await centre(page, "#who");
  await page.waitForTimeout(600);
  const mid = await rail();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(800);
  const end = await rail();
  const pillAtEnd = await page.evaluate(() => document.documentElement.dataset.homeZone ?? "none");
  check("rail: inert at the top, live on the green, inert over the footer", top === true && mid === false && end === true, `${top}/${mid}/${end}`);
  check("header pill ends with the green (no pill over the footer)", pillAtEnd === "none", pillAtEnd);
  await ctx.close();
}

// 21. Let's build on a phone: the input keeps a 44 px tap target, and keyboard
//     focus in it shows a ring on the glass bar.
{
  const { ctx, page } = await fresh(390, 844);
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await centre(page, "#lets-build form");
  await page.waitForTimeout(500);
  const input = page.locator("#lets-build form input");
  const h = (await input.boundingBox())?.height ?? 0;
  check("phone: the Let's build input is at least 44 px tall", h >= 44, `${h}px`);
  await input.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  const ring = await page.evaluate(() => getComputedStyle(document.querySelector("#lets-build form")).outlineStyle);
  const described = await input.getAttribute("aria-describedby");
  check("Let's build: keyboard focus in the input rings the glass bar", ring !== "none", ring);
  check("Let's build: the input is described by its hint", !!described, String(described));
  await ctx.close();
}

// ── The world (2026-12-01) ──────────────────────────────────────────────
// One 3D world behind the whole home page: the logo shatters into the wave,
// Let's build's ring flies into the Ask card. ?hwdebug exposes the world's
// state (window.__hw, __hwStats, __hwAnchors); ?hwdebug=freeze stops its clock.

// The opening plays A's timeline (p 0..1) through a longer pin, slower through
// the wave. The same table as
// app/home/opening/sequence.ts (slowAt, pinTime); check 41 holds them together.
const PIN = (() => {
  const SEQ_END = 0.7;
  const SLOW = 2.2;
  const P_END = 1 / SEQ_END;
  const smooth = (x, a, b) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const slowAt = (p) => (p <= 0.52 ? 1 : p < 0.62 ? 1 + (SLOW - 1) * smooth(p, 0.52, 0.62) : p <= 0.95 ? SLOW : p < 1.15 ? SLOW - (SLOW - 1) * smooth(p, 0.95, 1.15) : 1);
  const N = 2048;
  const X = new Float64Array(N + 1);
  for (let i = 1; i <= N; i++) X[i] = X[i - 1] + ((slowAt(((i - 1) / N) * P_END) + slowAt((i / N) * P_END)) / 2) * (P_END / N);
  const total = X[N];
  // Fraction 0..1 of the pin's scroll at A's p (p may run past 1 to P_END: the green rising).
  const at = (p) => {
    const x = (Math.min(P_END, Math.max(0, p)) / P_END) * N;
    const k = Math.min(N - 1, Math.floor(x));
    return (X[k] + (X[k + 1] - X[k]) * (x - k)) / total;
  };
  return { stretch: Math.round(total * SEQ_END * 1000) / 1000, at, P_END };
})();

// Scroll to the opening sequence's progress p (A's timeline, through the longer pin).
async function toP(page, p, settle = 700) {
  await page.evaluate((f) => {
    const s = document.querySelector(".va-opening");
    const top = s.getBoundingClientRect().top + scrollY;
    window.scrollTo(0, Math.round(top + f * (s.offsetHeight - innerHeight)));
  }, PIN.at(p));
  await page.waitForTimeout(settle);
}
const worldReady = (page) => page.waitForFunction(() => document.documentElement.dataset.homeWorld === "ready", undefined, { timeout: 15000 }).then(() => true).catch(() => false);

// 22. One WebGL world: at most two contexts are ever made on "/" (the tier
//     probe, lost at once, and the world) and there is one canvas, at the top,
//     in the middle and at the end of the page. Decorative and out of reach:
//     aria-hidden, and the keyboard finds the same 38 controls as before.
{
  const { ctx, page } = await fresh();
  await page.addInitScript(() => {
    window.__contexts = 0;
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (/webgl/.test(String(type))) window.__contexts++;
      return get.call(this, type, ...rest);
    };
  });
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  const ready = await worldReady(page);
  const canvases = [await page.evaluate(() => document.querySelectorAll("canvas").length)];
  await centre(page, "#who");
  await page.waitForTimeout(600);
  canvases.push(await page.evaluate(() => document.querySelectorAll("canvas").length));
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(600);
  canvases.push(await page.evaluate(() => document.querySelectorAll("canvas").length));
  const contexts = await page.evaluate(() => window.__contexts);
  check("world: ready, at most two WebGL contexts, one canvas top/middle/end", ready && contexts <= 2 && canvases.every((n) => n === 1), `ready ${ready}, contexts ${contexts}, canvases ${canvases}`);
  const a11y = await page.evaluate(() => ({
    world: document.querySelector(".hw-world")?.getAttribute("aria-hidden"),
    canvas: document.querySelector(".hw-world canvas")?.closest("[aria-hidden=true]") ? "true" : "false",
    focusable: document.querySelectorAll('.home-root a[href], .home-root button, .home-root input, .home-root textarea, .home-root select, .home-root [tabindex]:not([tabindex="-1"])').length,
  }));
  check("world: hidden from assistive tech, the same 38 controls", a11y.world === "true" && a11y.canvas === "true" && a11y.focusable === 38, JSON.stringify(a11y));
  // At the footer: the view has scrolled away above it and nothing draws.
  const f0 = await page.evaluate(() => __hwStats.frames);
  await page.waitForTimeout(2000);
  const end = await page.evaluate(() => ({ frames: __hwStats.frames, bottom: document.querySelector(".hw-world canvas").getBoundingClientRect().bottom, footer: document.querySelector("footer").getBoundingClientRect().top }));
  check("world: no frames at the footer, and the canvas never covers it", end.frames - f0 === 0 && end.bottom <= end.footer + 1, `${end.frames - f0} frames, canvas bottom ${end.bottom.toFixed(0)} ≤ footer ${end.footer.toFixed(0)}`);
  await ctx.close();
}

// 23. The opening on the world: the stage turns see-through once the canvas
//     has drawn, and with the glass all ink the corner is exactly the ink token
//     (dark and light).
for (const theme of ["dark", "light"]) {
  const { ctx, page } = await fresh();
  await page.addInitScript((t) => localStorage.setItem("logrthm:theme", t), theme);
  await page.goto(`${BASE}/?hwdebug=freeze`, { waitUntil: "networkidle" });
  await worldReady(page);
  await page.waitForTimeout(800);
  const bg = await page.evaluate(() => getComputedStyle(document.querySelector(".va-stage")).backgroundColor);
  await toP(page, 0.7, 900);
  const ink = await page.evaluate(() => {
    const p = document.createElement("div");
    p.style.color = getComputedStyle(document.documentElement).getPropertyValue("--color-ink");
    document.body.append(p);
    const c = getComputedStyle(p).color.match(/\d+/g).map(Number);
    p.remove();
    return c;
  });
  const shot = await page.screenshot({ clip: { x: 8, y: 80, width: 1, height: 1 } });
  const px = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3);
  }, shot.toString("base64"));
  const off = Math.max(...px.map((v, i) => Math.abs(v - ink[i])));
  check(`world (${theme}): the stage is see-through and the inked glass is the ink token`, /rgba\(0, 0, 0, 0\)|transparent/.test(bg) && off <= 2, `stage ${bg}, pixel ${px} vs ink ${ink}`);
  await ctx.close();
}

// 24. The shatter, in A's order (1440, motion on, the world's clock frozen):
//     the logo turns, then the glass goes to ink, then the wave rises; the logo
//     breaks at the end of the turn; its pieces fall toward the bottom edge and
//     ride the wave in; scrolling back puts it together again exactly.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/?hwdebug=freeze`, { waitUntil: "networkidle" });
  await worldReady(page);
  await page.waitForTimeout(800);
  const vars = async () =>
    page.evaluate(() => {
      const s = document.querySelector(".va-stage").style;
      const n = (k) => Number(s.getPropertyValue(k));
      return { turn: n("--turn"), ink: n("--ink"), wave: n("--wave"), brk: __hw.c.brk };
    });
  const seq = [];
  for (const p of [0.05, 0.15, 0.25, 0.3, 0.35, 0.45, 0.55, 0.65, 0.8, 0.95]) {
    await toP(page, p, 350);
    seq.push(await vars());
  }
  // A's curves, unchanged: the ink starts while the logo is still turning and is
  // nearly full when the wave starts, so the order is read from where each one starts and ends.
  const turnDone = seq.findIndex((v) => v.turn >= 0.999);
  const inkStart = seq.findIndex((v) => v.ink > 0);
  const inkDone = seq.findIndex((v) => v.ink >= 0.999);
  const waveStart = seq.findIndex((v) => v.wave > 0);
  const waveDone = seq.findIndex((v) => v.wave >= 0.999);
  const breakAt = seq.findIndex((v) => v.brk > 0);
  check(
    "shatter: A's order kept (turn, then ink, then wave)",
    turnDone >= 0 && turnDone <= inkDone && inkStart < waveStart && turnDone < waveStart && (waveDone === -1 || inkDone <= waveDone) && seq[waveStart].ink > 0.8,
    `turn done ${turnDone}, ink ${inkStart}–${inkDone}, wave ${waveStart}–${waveDone}`,
  );
  check("shatter: the logo breaks once it has nearly turned away", breakAt > 0 && seq[breakAt].turn > 0.9 && seq[breakAt - 1].brk === 0, `break at step ${breakAt}, turn ${seq[breakAt]?.turn}`);
  // The CSS light band sweeps by itself; hide it so only the 3D is compared.
  await page.addStyleTag({ content: ".va-sheen { display: none !important; }" });
  // The logo's middle (prisms ease back on their own springs; the logo is what must reassemble).
  const logo = { x: 600, y: 180, width: 360, height: 520 };
  await toP(page, 0.1, 3000);
  const before = await page.screenshot({ clip: logo });
  await toP(page, 0.2, 600);
  const whole = await page.evaluate(() => __hw.c.brk);
  await toP(page, 0.45, 900);
  const mid = await vars();
  // Lime/green pixels below the middle once the pieces are falling.
  const green = async (y0, y1, skip) =>
    page.evaluate(
      async ({ b64, y0, y1, skip }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let y = Math.max(0, y0); y < Math.min(c.height, y1); y++)
          for (let x = 0; x < c.width; x++) {
            if (skip && x > skip.l && x < skip.r && y > skip.t && y < skip.b) continue;
            const i = (y * c.width + x) * 4;
            if (d[i + 1] > d[i] + 12 && d[i + 1] > d[i + 2] + 30) n++;
          }
        return n;
      },
      { b64: (await page.screenshot()).toString("base64"), y0, y1, skip },
    );
  await toP(page, 0.55, 900);
  const falling = await green(450, 900);
  check("shatter: whole at p 0.2, broken at 0.45 with the glass half ink, pieces falling at 0.55", whole === 0 && mid.brk === 1 && mid.ink > 0.5 && mid.ink < 0.75 && falling > 3000, `brk ${whole}/${mid.brk}, ink ${mid.ink.toFixed(2)}, green px ${falling}`);
  await toP(page, 0.7, 900);
  const crestTop = await page.evaluate(() => innerHeight + 10 - Number(document.querySelector(".va-stage").style.getPropertyValue("--wave")) * (innerHeight + 430));
  const title = await page.evaluate(() => {
    const r = document.querySelector(".va-title").getBoundingClientRect();
    return { l: r.left - 8, r: r.right + 8, t: r.top - 8, b: r.bottom + 40 };
  });
  const above = await green(0, Math.floor(crestTop - 10), title);
  check("shatter: at p 0.7 no piece is above the wave's crest", above < 40, `${above} green px above y ${crestTop.toFixed(0)}`);
  // The prisms ease back (λ 2.4): give them 3 s.
  await toP(page, 0.1, 3000);
  const after = await page.screenshot({ clip: logo });
  const same = await page.evaluate(
    async ({ a, b }) => {
      const load = async (s) => {
        const img = new Image();
        img.src = `data:image/png;base64,${s}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, c.width, c.height).data;
      };
      const [x, y] = [await load(a), await load(b)];
      let bad = 0;
      for (let i = 0; i < x.length; i += 4) if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 8) bad++;
      return bad / (x.length / 4);
    },
    { a: before.toString("base64"), b: after.toString("base64") },
  );
  check("shatter: scrolling back to p 0.1 puts the logo together again", same < 0.01, `${(same * 100).toFixed(2)}% of pixels differ`);
  await ctx.close();
}

// 25. Pause motion: no shatter, and the world draws nothing while nothing moves.
{
  const { ctx, page } = await fresh();
  await page.addInitScript(() => localStorage.setItem("logrthm:home:paused", "1"));
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await toP(page, 0.45, 900);
  const brk = await page.evaluate(() => __hw.c.brk);
  await centre(page, '#how-it-works li[data-i="1"]');
  await page.waitForTimeout(3200);
  const f0 = await page.evaluate(() => __hwStats.frames);
  await page.waitForTimeout(2000);
  const frames = (await page.evaluate(() => __hwStats.frames)) - f0;
  check("Pause motion: no shatter, ≤ 1 frame in 2 s idle", brk === 0 && frames <= 1, `brk ${brk}, frames ${frames}`);
  await ctx.close();
}

// 26. Reduced motion: no world at all, and the flat shatter is off.
{
  const { ctx, page } = await fresh(1440, 900, true, { reducedMotion: "reduce" });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const s = await page.evaluate(() => ({
    canvases: document.querySelectorAll("canvas").length,
    world: document.documentElement.dataset.homeWorld ?? null,
    shards: (() => {
      const el = document.querySelector(".va-static-shards");
      return el ? getComputedStyle(el).display : "none";
    })(),
  }));
  check("reduced motion: no world canvas, no shatter", s.canvases === 0 && s.world === null && s.shards === "none", JSON.stringify(s));
  await ctx.close();
}

// 27. Phones: no 3D download, and the flat logo shatters in SVG pieces.
{
  const { ctx, page } = await fresh(390, 844, true, { hasTouch: true, isMobile: true });
  const chunks = [];
  page.on("request", (r) => /WorldCanvas|OpeningLayer|three/i.test(r.url()) && chunks.push(r.url()));
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const at = async () =>
    page.evaluate(() => ({
      loop: Number(getComputedStyle(document.querySelector(".va-static-loop")).opacity),
      box: Number(getComputedStyle(document.querySelector(".va-static-shards-box")).opacity),
      piece: getComputedStyle(document.querySelector(".va-static-piece")).transform,
    }));
  await toP(page, 0.1, 500);
  const early = await at();
  await toP(page, 0.45, 500);
  const broken = await at();
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  check("phone: no canvas and no 3D chunk requested", (await page.evaluate(() => document.querySelectorAll("canvas").length)) === 0 && chunks.length === 0, chunks.join(", "));
  check("phone: pieces hidden at p 0.1, the loop broken into moving pieces at 0.45", early.box === 0 && early.loop > 0.9 && broken.loop === 0 && broken.box === 1 && broken.piece !== "none" && !/matrix\(1, 0, 0, 1, 0, 0\)/.test(broken.piece), JSON.stringify({ early, broken }));
  check("phone: the shatter never widens the page", sw <= 390, `${sw}px`);
  await ctx.close();
}

// 28. The prisms that travelled down the page are gone:
//     the scene holds no points (sparks, motes), and on the green with the
//     ring off screen the world draws nothing, idle or scrolling (one clear
//     frame when the opening ends, then none). The opening keeps its prisms.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await page.waitForFunction(() => !!window.__hwScene, undefined, { timeout: 15000 }).catch(() => undefined);
  const scene = await page.evaluate(() => window.__hwScene ?? null);
  const prisms = await page.evaluate(() => __hwBuild.prismScreen.length);
  check("world: no sparks or motes in the scene; the opening keeps its prisms", !!scene && scene.points === 0 && prisms >= 10, `${JSON.stringify(scene)}, ${prisms} opening prisms`);
  await centre(page, '#how-it-works li[data-i="1"]');
  await page.waitForTimeout(1500);
  const f0 = await page.evaluate(() => ({ f: __hwStats.frames, s: __hwStats.skipped }));
  await page.waitForTimeout(2000);
  const idle = (await page.evaluate(() => __hwStats.frames)) - f0.f;
  await page.mouse.move(700, 450);
  for (let i = 0; i < 10; i++) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(1200);
  const f1 = await page.evaluate(() => ({ f: __hwStats.frames, s: __hwStats.skipped }));
  check("world: on the green with the ring off screen, nothing is drawn idle or scrolling", idle === 0 && f1.f - f0.f === 0 && f1.s > f0.s, `${idle} idle frames, ${f1.f - f0.f} drawn and ${f1.s - f0.s} skipped while scrolling`);
  await ctx.close();
}

// 29. Let's build: B's 384 dots show as they always did (no sparks hand over
//     to them), low on screen and up; a theme flip mid-page takes the new
//     colours.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  const at = async (frac) => {
    await page.evaluate((frac) => {
      const m = document.querySelector(".b-matrix");
      window.scrollTo(0, m.getBoundingClientRect().top + scrollY - innerHeight * frac);
    }, frac);
    await page.waitForTimeout(1500);
    return page.evaluate(() => ({ dots: Number(getComputedStyle(document.querySelector(".b-matrix")).opacity), n: document.querySelectorAll(".b-matrix > i").length }));
  };
  const low = await at(0.8);
  const mid = await at(0.5 - 0.12);
  check("Let's build: all 384 dots fully shown, low on screen and up", low.dots === 1 && mid.dots === 1 && mid.n === 384, `low ${JSON.stringify(low)}, up ${JSON.stringify(mid)}`);
  // The header hides while scrolling down; flip the theme the way its switch does (the html attribute).
  await page.evaluate(() => (document.documentElement.dataset.theme = document.documentElement.dataset.theme === "light" ? "dark" : "light"));
  await page.waitForTimeout(1500);
  const flip = await page.evaluate(() => ({
    ink: __hw.colors?.ink,
    token: getComputedStyle(document.documentElement).getPropertyValue("--color-ink").trim(),
  }));
  check("world: a theme flip mid-page takes the new colours", flip.ink === flip.token, JSON.stringify(flip));
  await ctx.close();
}

// ── The ring, the flight, the burst, speed type, post effects ──

// Shared: decode a screenshot in the page and read its mean luminance (linear) and first pixel.
const pixels = (page, buf, clip) =>
  page.evaluate(
    async ({ b64, clip }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      const r = clip ?? { x: 0, y: 0, width: img.width, height: img.height };
      const d = g.getImageData(r.x, r.y, r.width, r.height).data;
      const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
      return { lum: sum / (d.length / 4), first: [d[0], d[1], d[2]] };
    },
    { b64: buf.toString("base64"), clip },
  );
const inkToken = (page) =>
  page.evaluate(() => {
    const p = document.createElement("div");
    p.style.color = getComputedStyle(document.documentElement).getPropertyValue("--color-ink");
    document.body.append(p);
    const c = getComputedStyle(p).color.match(/\d+/g).map(Number);
    p.remove();
    return c;
  });
const iou = (a, b) => {
  const ix = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]));
  const iy = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const inter = ix * iy;
  const area = (r) => (r[2] - r[0]) * (r[3] - r[1]);
  return inter / Math.max(1, area(a) + area(b) - inter);
};

// 30. Let's build's ring: once the painting is finished it lifts into the 3D
//     ring in the same place and shape (the SVG stroke fades, the plate turns
//     see-through); picking an example sends it away and lifts the new one.
//     Its three coloured lights are off everywhere but Let's build. Pause
//     motion: no ring, the SVG as before.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await centre(page, "#lets-build .b-plate");
  const first = await page.waitForFunction(() => __hwRing.state === "shown", undefined, { timeout: 15000 }).then(() => true).catch(() => false);
  await page.locator("#lets-build ul button").nth(2).click();
  await page.waitForTimeout(120);
  const leaving = await page.evaluate(() => ({ state: __hwRing.state, ring: document.querySelector(".b-paint-plate").dataset.ring ?? null }));
  await page.waitForTimeout(3600);
  const shown = await page.evaluate(() => ({
    state: __hwRing.state,
    ring: document.querySelector(".b-paint-plate").dataset.ring ?? null,
    stroke: Number(getComputedStyle(document.querySelector(".b-paint-main")).opacity),
    plate: getComputedStyle(document.querySelector(".b-paint-plate")).backgroundColor,
  }));
  // The ring turns once now and then: its box matches the painted path's whenever it faces you.
  let best = 0;
  for (let i = 0; i < 24; i++) {
    const { bbox, path } = await page.evaluate(() => {
      const r = document.querySelector(".b-paint-main path").getBoundingClientRect();
      return { bbox: __hwStats.ring.bbox, path: [r.left, r.top, r.right, r.bottom] };
    });
    best = Math.max(best, iou(bbox, path));
    await page.waitForTimeout(200);
  }
  check(
    "Let's build: the painting lifts into the 3D ring in its place; a new pick sends it away and lifts the new one",
    first && leaving.ring === null && leaving.state !== "shown" && shown.state === "shown" && shown.ring === "on" && shown.stroke === 0 && /rgba\(0, 0, 0, 0\)|transparent/.test(shown.plate) && best >= 0.8,
    `first ${first}, leaving ${JSON.stringify(leaving)}, ${JSON.stringify(shown)}, IoU ${best.toFixed(2)}`,
  );
  const lightsHere = await page.evaluate(() => __hwStats.ring.lights);
  await toP(page, 0.2, 900);
  const lightsTop = await page.evaluate(() => __hwStats.ring.lights);
  check("the ring's coloured lights are on only at Let's build (0 in the opening)", lightsHere > 0.9 && lightsTop === 0, `${lightsHere} there, ${lightsTop} at p 0.2`);
  await ctx.close();
}
{
  const { ctx, page } = await fresh();
  await page.addInitScript(() => localStorage.setItem("logrthm:home:paused", "1"));
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await centre(page, "#lets-build .b-plate");
  await page.waitForTimeout(5000);
  const s = await page.evaluate(() => ({
    state: __hwRing.state,
    ring: document.querySelector(".b-paint-plate").dataset.ring ?? null,
    stroke: Number(getComputedStyle(document.querySelector(".b-paint-main")).opacity),
    painted: Number(getComputedStyle(document.querySelector(".b-paint-main path")).opacity),
  }));
  check("Pause motion: no ring at Let's build, the SVG painting as before", s.state === "off" && s.ring === null && s.stroke === 1 && s.painted > 0.99, JSON.stringify(s));
  await ctx.close();
}

// 31. "Ask for an app" from Let's build: the ring flies down into the Ask
//     card with the scroll; the card catches the light, the form has the
//     visitor's words and focus is on their name, all within 2 s. Pause motion:
//     the circle wipe as before, same words, same focus.
for (const paused of [false, true]) {
  const { ctx, page } = await fresh();
  if (paused) await page.addInitScript(() => localStorage.setItem("logrthm:home:paused", "1"));
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await centre(page, "#lets-build .b-plate");
  if (!paused) await page.waitForFunction(() => __hwRing.state === "shown", undefined, { timeout: 15000 }).catch(() => undefined);
  else await page.waitForTimeout(1500);
  const words = "Our front desk books every appointment by phone and paper.";
  await page.fill("#lets-build form input", words);
  await page.evaluate(() => {
    window.__arrive = false;
    window.__flew = false;
    const slab = document.querySelector(".c-ask-slab");
    new MutationObserver(() => slab.hasAttribute("data-arrive") && (window.__arrive = true)).observe(slab, { attributes: true });
    const f = () => {
      if (__hwRing.state === "flying") window.__flew = true;
      requestAnimationFrame(f);
    };
    f();
  });
  await page.click('#lets-build a[href="#ask"]');
  await page.waitForTimeout(2000);
  const r = await page.evaluate(
    (words) => ({
      top: Math.round(document.getElementById("ask").getBoundingClientRect().top),
      pad: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0,
      state: __hwRing.state,
      flew: window.__flew,
      arrive: window.__arrive,
      focus: !!document.activeElement?.closest('#ask [data-field="name"]'),
      need: document.querySelector('#ask [data-field="need"] textarea')?.value === words,
    }),
    words,
  );
  const placed = Math.abs(r.top - r.pad) <= 2;
  if (!paused) check("Let's build → Ask: the ring flies into the card, which catches it; words in the form, focus on the name (2 s)", placed && r.flew && r.state === "gone" && r.arrive && r.focus && r.need, JSON.stringify(r));
  else check("Pause motion: Let's build → Ask without the ring, same words and focus (2 s)", placed && !r.flew && r.state === "off" && r.focus && r.need, JSON.stringify(r));
  await ctx.close();
}

// 32. Click to burst: on the finished opening a click near a prism throws it
//     outward, and it springs back; the button still just goes to the form;
//     Pause motion: nothing moves.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await page.waitForTimeout(1500);
  // A prism over empty glass (not the title or the button).
  const i = await page.evaluate(() =>
    __hwBuild.prismScreen.findIndex((p) => {
      if (p.x < 120 || p.x > innerWidth - 120 || p.y < 140 || p.y > innerHeight - 120) return false;
      const el = document.elementFromPoint(p.x, p.y);
      return el && !el.closest("a, button, h1, .va-title-wrap") && !!el.closest(".va-stage");
    }),
  );
  const at = () => page.evaluate((i) => ({ ...__hwBuild.prismScreen[i] }), i);
  const p0 = await at();
  await page.mouse.move(p0.x, p0.y);
  await page.waitForTimeout(3000);
  const before = await at();
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(150);
  const thrown = await at();
  await page.waitForTimeout(4000);
  const back = await at();
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  check("click to burst: a click near a prism throws it out, and it springs back", i >= 0 && d(before, thrown) > 40 && d(before, back) <= 6, `prism ${i}: ${d(before, thrown).toFixed(0)} px at 150 ms, ${d(before, back).toFixed(1)} px after 4 s`);
  const id0 = await page.evaluate(() => __hwBuild.burstId);
  await page.click(".va-cta");
  await page.waitForTimeout(2000);
  const cta = await page.evaluate(() => ({ id: __hwBuild.burstId, top: Math.round(document.getElementById("ask").getBoundingClientRect().top) }));
  check("click to burst: the opening's button bursts nothing and still goes to the form", cta.id === id0 && cta.top >= 0 && cta.top < 200, JSON.stringify(cta));
  await ctx.close();
}
{
  const { ctx, page } = await fresh();
  await page.addInitScript(() => localStorage.setItem("logrthm:home:paused", "1"));
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await page.waitForTimeout(1500);
  const before = await page.evaluate(() => __hwBuild.prismScreen.map((p) => ({ ...p })));
  await page.mouse.click(200, 300);
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ id: __hwBuild.burstId, pts: __hwBuild.prismScreen.map((p) => ({ ...p })) }));
  const moved = Math.max(...before.map((p, k) => Math.hypot(p.x - after.pts[k].x, p.y - after.pts[k].y)));
  check("Pause motion: a click on the opening moves no prism", after.id === 0 && moved < 1, `bursts ${after.id}, moved ${moved.toFixed(2)} px`);
  await ctx.close();
}

// 33. Type that reacts to speed: a fast wheel through How it works leans and
//     stretches its heading (at most 5° and 6%), and it settles once the page
//     stops. Reduced motion and Pause motion: never.
for (const mode of ["motion", "paused", "reduced"]) {
  const { ctx, page } = await fresh(1440, 900, true, mode === "reduced" ? { reducedMotion: "reduce" } : {});
  if (mode === "paused") await page.addInitScript(() => localStorage.setItem("logrthm:home:paused", "1"));
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const h = document.querySelector("#b-how");
    window.scrollTo(0, h.getBoundingClientRect().top + scrollY - innerHeight * 0.75);
  });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    window.__tf = [];
    const h = document.querySelector("#b-how");
    const f = () => {
      const t = getComputedStyle(h).transform;
      if (t !== "none") {
        const m = t.match(/-?[\d.e]+/g).map(Number);
        if (Math.abs(m[2]) > 1e-4 || Math.abs(m[3] - 1) > 1e-4) window.__tf.push({ skew: (Math.atan(m[2] / m[3]) * 180) / Math.PI, sy: m[3] });
      }
      if (!window.__stop) requestAnimationFrame(f);
    };
    f();
  });
  await page.mouse.move(700, 450);
  for (let k = 0; k < 10; k++) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(16);
  }
  let y = -1;
  for (let k = 0; k < 60; k++) {
    const n = await page.evaluate(() => scrollY);
    if (n === y) break;
    y = n;
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    window.__stop = true;
    const t = window.__tf;
    return { n: t.length, skew: t.length ? Math.max(...t.map((x) => Math.abs(x.skew))) : 0, sy: t.length ? Math.max(...t.map((x) => x.sy)) : 1, end: getComputedStyle(document.querySelector("#b-how")).transform };
  });
  const rest = r.end === "none" || r.end === "matrix(1, 0, 0, 1, 0, 0)";
  if (mode === "motion") check("speed type: How it works' heading leans and stretches with a fast scroll (≤ 5°, ≤ 6%), then settles", r.n > 3 && r.skew > 0.5 && r.skew <= 5.001 && r.sy <= 1.0601 && rest, `${r.n} frames, ${r.skew.toFixed(2)}°, ×${r.sy.toFixed(3)}, at rest ${r.end}`);
  else check(`${mode === "paused" ? "Pause motion" : "reduced motion"}: the headings never lean`, r.n === 0 && rest, `${r.n} frames, end ${r.end}`);
  await ctx.close();
}

// 34. Post effects: on in the opening at 1440 only, off on the green and at
//     900; never in the title's way (its background moves ≤ 0.03); the inked
//     glass still exactly the ink token; the glass half ink (p 0.41) as bright
//     as without them (±3%), both themes. Phones never download them.
for (const theme of ["dark", "light"]) {
  const { ctx, page } = await fresh();
  await page.addInitScript((t) => localStorage.setItem("logrthm:theme", t), theme);
  await page.goto(`${BASE}/?hwdebug=freeze`, { waitUntil: "networkidle" });
  await worldReady(page);
  await page.addStyleTag({ content: ".va-sheen { display: none !important; }" });
  const fxTop = await page.waitForFunction(() => __hwStats.fx === true, undefined, { timeout: 15000 }).then(() => true).catch(() => false);
  const title = await page.evaluate(() => {
    const r = document.querySelector(".va-title").getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) };
  });
  const both = async (fn) => {
    await page.evaluate(() => ((__hw.debug.nofx = false), __hw.wake()));
    await page.waitForTimeout(500);
    const on = await fn();
    await page.evaluate(() => ((__hw.debug.nofx = true), __hw.wake()));
    await page.waitForTimeout(500);
    const off = await fn();
    await page.evaluate(() => ((__hw.debug.nofx = false), __hw.wake()));
    return [on, off];
  };
  await page.addStyleTag({ content: ".va-title img { visibility: hidden !important; }" });
  const [tOn, tOff] = await both(async () => (await pixels(page, await page.screenshot(), title)).lum);
  await page.evaluate(() => document.querySelectorAll("style").forEach((s) => /\.va-title img/.test(s.textContent) && s.remove()));
  await toP(page, 0.41, 1200);
  const [mOn, mOff] = await both(async () => (await pixels(page, await page.screenshot(), { x: 0, y: 64, width: 1440, height: 836 })).lum);
  await toP(page, 0.7, 1200);
  const fx07 = await page.evaluate(() => __hwStats.fx);
  const ink = await inkToken(page);
  const px = (await pixels(page, await page.screenshot({ clip: { x: 8, y: 80, width: 1, height: 1 } }))).first;
  const off = Math.max(...px.map((v, k) => Math.abs(v - ink[k])));
  await centre(page, '#how-it-works li[data-i="1"]');
  await page.waitForTimeout(1200);
  const fxGreen = await page.evaluate(() => __hwStats.fx);
  check(
    `post effects (${theme}): on in the opening, off on the green; the title's background, the ink and the half-inked glass unchanged`,
    fxTop && fx07 && !fxGreen && Math.abs(tOn - tOff) <= 0.03 && off <= 2 && Math.abs(mOn / mOff - 1) <= 0.03,
    `title bg ${tOn.toFixed(3)}/${tOff.toFixed(3)}, ink pixel ${px} vs ${ink}, p 0.41 ${mOn.toFixed(4)}/${mOff.toFixed(4)}, green ${fxGreen}`,
  );
  await ctx.close();
}
{
  const { ctx, page } = await fresh(900, 900);
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await page.waitForTimeout(4000);
  const fx = await page.evaluate(() => __hwStats.fx);
  check("post effects: none at 900 px", fx === false, String(fx));
  await ctx.close();
}
{
  const { ctx, page } = await fresh(390, 844, true, { hasTouch: true, isMobile: true });
  const chunks = [];
  page.on("request", (r) => /Effects|postprocessing/i.test(r.url()) && chunks.push(r.url()));
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await centre(page, "#lets-build .b-plate");
  await page.waitForTimeout(2500);
  const ring = await page.evaluate(() => document.querySelector(".b-paint-plate").dataset.ring ?? null);
  check("phone: no post effects downloaded, the painting stays SVG", chunks.length === 0 && ring === null, `${chunks.join(", ")} ring ${ring}`);
  await ctx.close();
}

// 35. The credits name postprocessing, and /licenses.txt carries both notices.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/about`, { waitUntil: "networkidle" });
  const footer = await page.locator("footer").textContent();
  const res = await page.goto(`${BASE}/licenses.txt`);
  const txt = await res.text();
  check("credits: the footer names postprocessing; the licences list both", /postprocessing/.test(footer ?? "") && /Raoul van Rüschen/.test(txt) && /react-spring/.test(txt), "");
  await ctx.close();
}

// 36. No shader is built for the first time during a scroll: every
//     program the world draws with, on the screen and with the post effects,
//     is built and drawn once right after the first frame. three checks a
//     program the first time it draws with it (getShaderInfoLog), which is
//     where ANGLE finishes building it: none of those may come mid-scroll.
{
  const { ctx, page } = await fresh();
  await page.addInitScript(() => {
    window.__firstUse = 0;
    const P = WebGL2RenderingContext.prototype;
    const info = P.getShaderInfoLog;
    P.getShaderInfoLog = function (sh) {
      window.__firstUse++;
      return info.call(this, sh);
    };
  });
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await page.waitForFunction(() => __hwStats.fx === true, undefined, { timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
  const n0 = await page.evaluate(() => window.__firstUse);
  await page.mouse.move(700, 450);
  const end = await page.evaluate(() => document.querySelector(".c-ask-slab").getBoundingClientRect().top + scrollY - 100);
  for (let y = 0, k = 0; y < end && k < 600; k++) {
    await page.mouse.wheel(0, 240);
    await page.waitForTimeout(16);
    y = await page.evaluate(() => scrollY);
  }
  await page.waitForTimeout(800);
  for (let k = 0; k < 40 && (await page.evaluate(() => scrollY)) > 0; k++) {
    await page.mouse.wheel(0, -600);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(800);
  const n1 = await page.evaluate(() => window.__firstUse);
  check("world: no shader is built for the first time mid-scroll (down to the Ask card and back up)", n1 === n0, `${n1 - n0} first uses during the scroll (${n0} before it)`);
  await ctx.close();
}

// ── After the review (2026-12-01, late night) ───────────────────────────

// 34. Click to burst is a burst: a click on the glass moves most of the prisms
//     (the nearest few hard, the far ones a little), and they all come back.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await page.mouse.move(400, 450);
  await page.waitForTimeout(3000);
  const pts = () => page.evaluate(() => __hwBuild.prismScreen.map((p) => ({ ...p })));
  const before = await pts();
  await page.mouse.down();
  await page.mouse.up();
  let max = before.map(() => 0);
  for (let k = 0; k < 10; k++) {
    await page.waitForTimeout(80);
    const now = await pts();
    max = max.map((m, j) => Math.max(m, Math.hypot(now[j].x - before[j].x, now[j].y - before[j].y)));
  }
  const ripple = await page.evaluate(() => document.querySelectorAll(".va-ripple").length);
  await page.waitForTimeout(4500);
  const back = await pts();
  const ret = Math.max(...back.map((p, j) => Math.hypot(p.x - before[j].x, p.y - before[j].y)));
  const hard = max.filter((m) => m > 40).length;
  check("click to burst: at least 4 prisms move over 40 px, all of them back within 6 px", hard >= 4 && ret <= 6, `${hard} of ${max.length} over 40 px (max ${Math.round(Math.max(...max))}), back within ${ret.toFixed(1)} px, ripple ${ripple}`);
  await ctx.close();
}

// 35. The ring's flight is on screen: with "Ask for an app" in the middle of a
//     1440 × 900 screen, the ring is wholly on screen for at least 500 ms of
//     its flight into the card.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await centre(page, '#lets-build a[href="#ask"]');
  await page.waitForFunction(() => __hwRing.state === "shown", undefined, { timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    window.__flight = [];
    const t0 = performance.now();
    const f = () => {
      window.__flight.push({ t: performance.now() - t0, s: __hwRing.state, b: [...__hwStats.ring.bbox] });
      if (performance.now() - t0 < 2400) requestAnimationFrame(f);
    };
    f();
  });
  await page.click('#lets-build a[href="#ask"]');
  await page.waitForTimeout(2600);
  const rec = await page.evaluate(() => window.__flight);
  let on = 0;
  for (let k = 1; k < rec.length; k++) {
    const r = rec[k - 1];
    if (r.s !== "flying" && r.s !== "landing") continue;
    const [l, t, rr, b] = r.b;
    if (l >= 0 && t >= 0 && rr <= 1440 && b <= 900) on += rec[k].t - r.t;
  }
  check("Let's build → Ask: the ring is wholly on screen for at least 500 ms of its flight (1440 × 900)", on >= 500, `${Math.round(on)} ms`);
  await ctx.close();
}

// 36. Pause motion on a cold start: no scroll, and after 4 s the opening has
//     settled (the glass all the way in), the same as after a scroll forces
//     frames. A new browser, so nothing is cached.
{
  const cold = await chromium.launch({ channel: "msedge" });
  const ctx = await cold.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    localStorage.setItem("logrthm:home:built", "1");
    localStorage.setItem("logrthm:home:paused", "1");
  });
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await page.waitForTimeout(4000);
  const strip = async () => {
    const shot = await page.screenshot({ clip: { x: 0, y: 100, width: 300, height: 700 } });
    return page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let s = 0;
      for (let i = 0; i < d.length; i += 4) s += d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
      return s / (d.length / 4);
    }, shot.toString("base64"));
  };
  const idle = await strip();
  const glass = await page.evaluate(() => __hw.c.ink);
  await page.mouse.move(700, 450);
  await page.mouse.wheel(0, 40);
  await page.waitForTimeout(600);
  await page.mouse.wheel(0, -40);
  await page.waitForTimeout(3000);
  const settled = await strip();
  check("Pause motion, cold start, no scroll: the opening has settled after 4 s", Math.abs(idle - settled) <= 1.5 && glass === 0, `left strip ${idle.toFixed(1)} vs ${settled.toFixed(1)} after a scroll`);
  await ctx.close();
  await cold.close();
}

// 37. Cold start (an empty profile, nothing cached): scrolling from the top to
//     the Ask card builds no WebGL program; they were all built before the
//     first scroll. (The rest of a cold first scroll's cost is the browser's
//     own compositor building its pipelines for the page's CSS: the static
//     tier, with no WebGL at all, hitches at the same places.)
{
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "hw-cold-"));
  const ctx = await chromium.launchPersistentContext(dir, { channel: "msedge", viewport: { width: 1440, height: 900 } });
  try {
    await ctx.addInitScript(() => {
      localStorage.setItem("logrthm:home:built", "1");
      window.__progs = [];
      const seen = new WeakSet();
      const P = WebGL2RenderingContext.prototype;
      const use = P.useProgram;
      P.useProgram = function (p) {
        if (p && !seen.has(p)) {
          seen.add(p);
          window.__progs.push(performance.now());
        }
        return use.call(this, p);
      };
    });
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
    await worldReady(page);
    await page.waitForFunction(() => __hwStats.fx === true, undefined, { timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(2500);
    const t0 = await page.evaluate(() => performance.now());
    await page.mouse.move(720, 450);
    const end = await page.evaluate(() => document.getElementById("ask").getBoundingClientRect().top + scrollY - 5);
    for (let k = 0; k < 2000 && (await page.evaluate(() => scrollY)) < end; k++) {
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(800);
    const late = await page.evaluate((t0) => window.__progs.filter((t) => t > t0).length, t0);
    const before = await page.evaluate((t0) => window.__progs.filter((t) => t <= t0).length, t0);
    check("cold start: no WebGL program is built for the first time while scrolling to the Ask card", late === 0 && before > 0, `${late} mid-scroll, ${before} before`);
  } finally {
    await ctx.close();
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // A locked profile file: the OS cleans the temp folder.
    }
  }
}

// 38. A theme switch frees what it replaces: four switches leave the live
//     WebGL framebuffers and textures where they were.
{
  const { ctx, page } = await fresh();
  await page.addInitScript(() => {
    const live = { Framebuffer: 0, Texture: 0 };
    window.__live = live;
    const P = WebGL2RenderingContext.prototype;
    for (const k of Object.keys(live)) {
      const c = P["create" + k];
      const d = P["delete" + k];
      P["create" + k] = function (...a) {
        const r = c.apply(this, a);
        if (r) live[k]++;
        return r;
      };
      P["delete" + k] = function (o) {
        if (o) live[k]--;
        return d.call(this, o);
      };
    }
  });
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await page.waitForTimeout(3500);
  const a = await page.evaluate(() => ({ ...window.__live }));
  for (let k = 0; k < 4; k++) {
    await page.click(".site-header button[aria-label*='theme' i], .site-header button[aria-label*='mode' i]").catch(() =>
      page.evaluate(() => {
        const d = document.documentElement;
        d.dataset.theme = d.dataset.theme === "light" ? "dark" : "light";
      }),
    );
    await page.waitForTimeout(1500);
  }
  const b = await page.evaluate(() => ({ ...window.__live }));
  check("world: four theme switches leave the live framebuffers and textures as they were", b.Framebuffer === a.Framebuffer && b.Texture === a.Texture, `${JSON.stringify(a)} → ${JSON.stringify(b)}`);
  await ctx.close();
}

// 39. Quiet when nobody's there: with Let's build's ring up on screen and
//     motion on, its sway stops 10 s after the last scroll or pointer move, and
//     a pointer move starts it again.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/?hwdebug`, { waitUntil: "networkidle" });
  await worldReady(page);
  await centre(page, "#lets-build .b-plate");
  await page.waitForFunction(() => __hwRing.state === "shown", undefined, { timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(11500);
  const f0 = await page.evaluate(() => __hwStats.frames);
  await page.waitForTimeout(2000);
  const f1 = await page.evaluate(() => __hwStats.frames);
  await page.mouse.move(600, 400);
  await page.mouse.move(640, 420);
  await page.waitForTimeout(1000);
  const f2 = await page.evaluate(() => __hwStats.frames);
  check("world: the ring's sway stops after 10 s idle, a pointer move wakes it", f1 - f0 === 0 && f2 - f1 > 10, `${f1 - f0} frames in 2 s idle, ${f2 - f1} in 1 s after a move`);
  await ctx.close();
}

// 40. Frame budget: the canvas is capped at about 2.6 million pixels (1920 ×
//     1080 at 2×), and the frame-time watchdog steps down (?hwdebug=slow
//     makes every window slow): effects off, then pixel ratio 1.
{
  const { ctx, page } = await fresh(1920, 1080, true, { deviceScaleFactor: 2 });
  await page.goto(`${BASE}/?hwdebug=slow`, { waitUntil: "networkidle" });
  await worldReady(page);
  const cap = await page.evaluate(() => {
    const c = document.querySelector(".hw-canvas canvas, canvas");
    return c.width * c.height;
  });
  await page.waitForFunction(() => __hwStats.quality === 0, undefined, { timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(600);
  const s = await page.evaluate(() => {
    const c = document.querySelector(".hw-canvas canvas, canvas");
    return { q: __hwStats.quality, fx: __hwStats.fx, w: c.width, h: c.height };
  });
  check("world: canvas ≤ 2.65 MP at 1920 × 1080 @2, and the watchdog steps down to no effects at pixel ratio 1", cap <= 2.65e6 && s.q === 0 && !s.fx && s.w === 1920 && s.h === 1080, `${(cap / 1e6).toFixed(2)} MP, then ${JSON.stringify(s)}`);
  await ctx.close();
}

// ── The slower wash (2026-12-01) ──

// 41. The pin's length and the timeline: --pin-stretch is the table's stretch,
//     the pin is that much longer than A's, and scrolling to p by the table
//     puts the page's own p there.
{
  const { ctx, page } = await fresh();
  await page.goto(`${BASE}/?hwdebug=freeze`, { waitUntil: "networkidle" });
  await worldReady(page);
  const css = await page.evaluate(() => Number(getComputedStyle(document.querySelector(".va-pinned")).getPropertyValue("--pin-stretch")));
  const span = await page.evaluate(() => document.querySelector(".va-opening").offsetHeight - innerHeight);
  const off = [];
  for (const p of [0.3, 0.6, 0.8, 0.97]) {
    await toP(page, p, 250);
    off.push(Math.abs((await page.evaluate(() => __hw.p)) - p));
  }
  check("slower wash: --pin-stretch is the timeline's, the pin is that much longer, the page's p matches the table", css === PIN.stretch && Math.abs(span - 2.2 * 900 * PIN.stretch) <= 3 && Math.max(...off) < 0.004, `css ${css} vs ${PIN.stretch}, span ${span}, worst p off ${Math.max(...off).toFixed(4)}`);
  await ctx.close();
}

// 42. The wash takes about twice the scroll it did (A: 0.35 of a 220svh pin;
//     phones a 140svh pin); the turn and the ink keep theirs. On the world
//     (1440) and on phones (390, flat tier). Scanned in 12 px steps.
for (const [w, h, label, spanSvh] of [[1440, 900, "1440", 220], [390, 844, "phone", 140]]) {
  const { ctx, page } = await fresh(w, h, true, w < 768 ? { hasTouch: true, isMobile: true } : {});
  await page.goto(`${BASE}/${w < 768 ? "" : "?hwdebug=freeze"}`, { waitUntil: "networkidle" });
  if (w >= 768) await worldReady(page);
  await page.waitForTimeout(600);
  const r = await page.evaluate(async () => {
    const s = document.querySelector(".va-opening");
    const st = document.querySelector(".va-stage").style;
    const top = s.getBoundingClientRect().top + scrollY;
    const span = s.offsetHeight - innerHeight;
    const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const first = { ink: -1, inkDone: -1, wave: -1, waveDone: -1, turnDone: -1 };
    for (let y = 0; y <= span; y += 12) {
      window.scrollTo(0, top + y);
      await frame();
      const v = (k) => Number(st.getPropertyValue(k));
      if (first.turnDone < 0 && v("--turn") >= 0.999) first.turnDone = y;
      if (first.ink < 0 && v("--ink") > 0) first.ink = y;
      if (first.inkDone < 0 && v("--ink") >= 0.999) first.inkDone = y;
      if (first.wave < 0 && v("--wave") > 0) first.wave = y;
      if (first.waveDone < 0 && v("--wave") >= 0.999) first.waveDone = y;
    }
    return { ...first, span };
  });
  const a = (spanSvh * h) / 100;
  const wave = r.waveDone - r.wave;
  check(
    `slower wash (${label}): the wave takes 1.9–2.2× A's scroll, the turn and the ink as before`,
    wave / (0.35 * a) > 1.9 && wave / (0.35 * a) < 2.2 && Math.abs(r.turnDone - 0.34 * 0.7 * a) < 30 && Math.abs(r.inkDone - 0.56 * 0.7 * a) < 30,
    `wave ${wave} px (A ${Math.round(0.35 * a)}), turn done at ${r.turnDone} (A ${Math.round(0.34 * 0.7 * a)}), ink done at ${r.inkDone} (A ${Math.round(0.56 * 0.7 * a)})`,
  );
  await ctx.close();
}

// 43. The green follows the wave as A's did (dark and light at 1440, and a
//     phone): through the wash its top stays well under the crest, the
//     headline is on screen once the wave has covered the title, it lands
//     where the page has it with nothing left over, and at the pin's end it
//     moves with the scroll (no jolt when the pin lets go).
for (const [w, h, theme] of [[1440, 900, "dark"], [1440, 900, "light"], [390, 844, "dark"]]) {
  const { ctx, page } = await fresh(w, h, true, w < 768 ? { hasTouch: true, isMobile: true } : {});
  await page.addInitScript((t) => localStorage.setItem("logrthm:theme", t), theme);
  await page.goto(`${BASE}/${w < 768 ? "" : "?hwdebug=freeze"}`, { waitUntil: "networkidle" });
  if (w >= 768) await worldReady(page);
  await page.waitForTimeout(600);
  const read = () =>
    page.evaluate(() => {
      const wave = Number(document.querySelector(".va-stage").style.getPropertyValue("--wave"));
      const crest = innerHeight + 10 - wave * (innerHeight + 430) + 70;
      const head = document.querySelector(".va-headline").getBoundingClientRect().top;
      return { wave, crest, head };
    });
  let gap = Infinity;
  for (const p of [0.75, 0.8, 0.85, 0.9, 0.95, 1, 1.1, 1.2, 1.3]) {
    await toP(page, p, 250);
    const v = await read();
    if (v.head < h) gap = Math.min(gap, v.head - v.crest);
  }
  await toP(page, 1, 250);
  const atOne = await read();
  // 24 px before the pin's end, and at it: the headline moves with the scroll there.
  const end = await page.evaluate(async () => {
    const s = document.querySelector(".va-opening");
    const top = s.getBoundingClientRect().top + scrollY;
    const span = s.offsetHeight - innerHeight;
    const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const at = async (y) => {
      window.scrollTo(0, top + y);
      await frame();
      return document.querySelector(".va-headline").getBoundingClientRect().top;
    };
    const a = await at(span - 24);
    const b = await at(span);
    const g = document.querySelector(".va-green");
    const moved = [g, ...g.children].map((el) => el.style.translate).filter(Boolean);
    return { speed: (a - b) / 24, rise: moved.join(" "), attr: g.hasAttribute("data-rise") };
  });
  check(
    `slower wash (${w}, ${theme}): the green ≥ 250 px under the crest, the headline on screen at the wave's end, lands with nothing left over, moves with the scroll at the pin's end`,
    gap >= 250 && atOne.head < h && end.rise === "" && !end.attr && end.speed > 0.85 && end.speed < 1.15,
    `min gap ${Math.round(gap)} px, headline at p 1: ${Math.round(atOne.head)}, end speed ${end.speed.toFixed(2)}, rise "${end.rise}"`,
  );
  await ctx.close();
}

check("home: no three.js material warnings in the console", threeWarnings.length === 0, threeWarnings.slice(0, 3).join(" | "));

check("no console errors, page errors or failed requests in any check", everyProblem.length === 0, everyProblem.slice(0, 5).join(" | "));

console.log(results.join("\n"));
await browser.close();
process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
