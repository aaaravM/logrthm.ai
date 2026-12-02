// Screenshot any URL with the installed Edge (WebGL via SwiftShader in headless).
// usage: node scripts/dev/shot.mjs <url> <out.png> [width] [height] [waitMs]
import { chromium } from "@playwright/test";

const [url, out, w = "1440", h = "900", wait = "1500"] = process.argv.slice(2);
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: +w, height: +h }, colorScheme: "dark" });
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(+wait);
await page.screenshot({ path: out });
await browser.close();
if (errors.length) console.log("ERRORS:\n" + errors.join("\n"));
else console.log("ok", out);
