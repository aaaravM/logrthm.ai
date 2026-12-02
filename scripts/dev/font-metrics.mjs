// Measures a web font against a local fallback in Edge, for the metric
// overrides in app/styles/fonts.css (size-adjust, ascent/descent/line-gap).
// Widths are measured as rendered DOM text at the given size, so a variable
// font's optical-size axis applies (canvas text may not apply it).
// usage: node scripts/dev/font-metrics.mjs <font.woff2> "<local fallback>" [size px, default 1000] [italic]
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";

const [file, local, sizeArg, styleArg] = process.argv.slice(2);
const size = Number(sizeArg ?? 1000);
const style = styleArg === "italic" ? "italic" : "normal";
const data = readFileSync(file).toString("base64");
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage();
await page.setContent("<!doctype html><body></body>");
const out = await page.evaluate(
  async ({ data, local, size, style }) => {
    const face = new FontFace("Web", `url(data:font/woff2;base64,${data})`, { weight: "400", style });
    document.fonts.add(await face.load());
    // English letter frequencies plus the space.
    const FREQ = { " ": 0.17, e: 0.102, t: 0.075, a: 0.065, o: 0.062, i: 0.058, n: 0.057, s: 0.053, h: 0.049, r: 0.049, d: 0.034, l: 0.033, u: 0.023, c: 0.022, m: 0.02, w: 0.019, f: 0.018, g: 0.016, y: 0.016, p: 0.015, b: 0.012, v: 0.008, k: 0.006, x: 0.001 };
    const span = document.createElement("span");
    span.style.cssText = `position:absolute;white-space:pre;font-style:${style};font-weight:400;font-size:${size}px;font-kerning:none`;
    document.body.append(span);
    const avg = (family) => {
      span.style.fontFamily = family;
      let sum = 0;
      let total = 0;
      for (const [ch, w] of Object.entries(FREQ)) {
        span.textContent = ch.repeat(20);
        sum += (span.getBoundingClientRect().width / 20 / size) * w;
        total += w;
      }
      return sum / total;
    };
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `${style} 400 1000px Web`;
    const m = ctx.measureText("H");
    const ratio = avg("Web") / avg(`"${local}"`);
    return { ratio, ascent: m.fontBoundingBoxAscent / 1000, descent: m.fontBoundingBoxDescent / 1000 };
  },
  { data, local, size, style },
);
const pct = (v) => `${(v * 100).toFixed(2)}%`;
console.log(`/* measured at ${size}px, ${style} */`);
console.log(`size-adjust: ${pct(out.ratio)};`);
console.log(`ascent-override: ${pct(out.ascent / out.ratio)};`);
console.log(`descent-override: ${pct(out.descent / out.ratio)};`);
console.log("line-gap-override: 0%;");
await browser.close();
