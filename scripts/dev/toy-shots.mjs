// Dev check: flick the 404 loop and read where it settles.
import { chromium } from "@playwright/test";
const out = process.argv[2];
const browser = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto("http://localhost:5173/nothing-here?tier=webgl", { waitUntil: "networkidle" });
await page.waitForTimeout(2500);
const box = await page.locator('[data-loop-anchor="toy"]').boundingBox();
const cx = box.x + box.width / 2, cy = box.y + box.height / 2, R = box.width * 0.35;
await page.mouse.move(cx + R, cy);
await page.mouse.down();
for (let i = 1; i <= 8; i++) {
  const a = (i / 8) * 1.6; // a fast quarter-turn flick
  await page.mouse.move(cx + R * Math.cos(a), cy + R * Math.sin(a));
  await page.waitForTimeout(12);
}
await page.mouse.up();
await page.waitForTimeout(250);
await page.screenshot({ path: `${out}/toy-spinning.png`, caret: "initial" });
await page.waitForTimeout(3500);
await page.screenshot({ path: `${out}/toy-rest.png`, caret: "initial" });
const caption = await page.locator("figcaption p").textContent();
console.log("caption:", caption, errors.length ? "ERRORS " + errors.join(" | ") : "no errors");
await browser.close();
