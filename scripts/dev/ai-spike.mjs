// Dev-only spike check: a real embedding model runs in the browser (lab/ai)
// under the production CSP plus the additions live AI needs ('wasm-unsafe-eval',
// jsDelivr for the ONNX Runtime binary, Hugging Face for the model). Prints load
// and rank times, bytes per host and any CSP violation.
// usage: npm run dev (port 5173), then node scripts/dev/ai-spike.mjs
import { chromium } from "@playwright/test";
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' ws://localhost:5173 https://huggingface.co https://*.huggingface.co https://*.hf.co https://cdn.jsdelivr.net",
  "worker-src 'self' blob:",
  "object-src 'none'",
].join("; ");
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage();
const violations = [];
page.on("console", (m) => { if (/Content Security Policy|Refused/i.test(m.text())) violations.push(m.text().slice(0, 300)); if (m.type() === "error" && !/vite|Vite|WebSocket|hydrated/.test(m.text())) console.log("console error:", m.text().slice(0, 300)); });
await page.route("http://localhost:5173/**", async (route) => {
  const res = await route.fetch();
  await route.fulfill({ response: res, headers: { ...res.headers(), "content-security-policy": CSP } });
});
const hosts = new Map();
page.on("requestfinished", async (r) => { const u = new URL(r.url()); if (u.hostname !== "localhost") { const s = (await r.sizes().catch(() => null))?.responseBodySize ?? 0; hosts.set(u.hostname, (hosts.get(u.hostname) ?? 0) + s); } });
for (const run of ["cold", "warm"]) {
  await page.goto("http://localhost:5173/lab/ai", { waitUntil: "load" }); await page.waitForTimeout(2500);
  await page.click("#run");
  await page.waitForSelector("#result, #log:has-text('ERROR')", { timeout: 180000 });
  console.log(`--- ${run}`);
  console.log(await page.locator("#result").innerText().catch(async () => await page.locator("#log").innerText()));
}
console.log("bytes by host:", Object.fromEntries([...hosts].map(([h, b]) => [h, `${(b / 1048576).toFixed(1)} MB`])));
console.log("CSP violations:", violations.length ? violations : "none");
await browser.close();
