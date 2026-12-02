// Measures how far each display heading's ink (.display-optical) starts from
// its column's left edge, from pixels, so the optical offset in tokens.css can
// be checked against the face (DESIGN.md §3: within 4px; currently within 2px).
// usage: node scripts/serve-static.mjs 4174 & node scripts/dev/optical-edge.mjs
import { chromium } from "@playwright/test";
const browser = await chromium.launch({ channel: "msedge" });
for (const [w, h] of [[1440, 900], [390, 844]]) {
  for (const route of ["/", "/about", "/nope"]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.addInitScript(() => { try { sessionStorage.setItem("logrthm:intro", "1"); localStorage.setItem("logrthm:intro", "1"); } catch {} });
    await page.goto("http://localhost:4174" + route, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    const heads = await page.evaluate(() => [...document.querySelectorAll(".display-optical")].map((el, i) => {
      el.setAttribute("data-edge", String(i));
      const c = el.parentElement;
      const margin = c.getBoundingClientRect().left + parseFloat(getComputedStyle(c).paddingLeft);
      return { i, text: el.textContent.trim().slice(0, 24), margin };
    }));
    const out = [];
    for (const hd of heads) {
      const el = page.locator(`[data-edge="${hd.i}"]`);
      await el.scrollIntoViewIfNeeded();
      const box = await el.boundingBox();
      if (!box || hd.margin == null) continue;
      const x0 = Math.max(0, Math.floor(hd.margin - 24));
      const shot = await page.screenshot({ clip: { x: x0, y: box.y, width: 60, height: Math.min(box.height, 120) } });
      const left = await page.evaluate(async ({ b64 }) => {
        const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
        const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
        const cx = cv.getContext("2d"); cx.drawImage(img, 0, 0);
        const d = cx.getImageData(0, 0, img.width, img.height).data;
        for (let x = 0; x < img.width; x++) for (let y = 0; y < img.height; y++) {
          const k = (y * img.width + x) * 4; if (d[k] + d[k + 1] + d[k + 2] > 380) return x;
        }
        return null;
      }, { b64: shot.toString("base64") });
      out.push(`${hd.text}: ${left == null ? "?" : (x0 + left - hd.margin).toFixed(0)}px`);
    }
    console.log(w, route, out.join(" | "));
    await page.close();
  }
}
await browser.close();
