// Renders the share image (public/og.png, 1200×630) and the touch icon
// (public/apple-touch-icon.png, 180×180) from the traced brand files, with the
// site's own fonts. Reproducible: node scripts/brand/make-og.mjs
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

// Fonts as data URIs: a setContent page (about:blank) may not read file:// URLs.
const font = (p) => `data:font/woff2;base64,${readFileSync(p).toString("base64")}`;
const loop = readFileSync("brand/loop.svg", "utf8").replace("<svg ", '<svg class="loop" ');
const flat = readFileSync("brand/loop-flat.svg", "utf8");
const word = readFileSync("brand/wordmark.svg", "utf8").replace("<svg ", '<svg class="word" ');

const og = `<!doctype html><html><head><style>
@font-face{font-family:"Newsreader";src:url("${font("app/styles/fonts/newsreader-latin-400-opsz-normal.woff2")}") format("woff2-variations")}
@font-face{font-family:"Geist";src:url("${font("node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2")}") format("woff2-variations");font-weight:100 900}
html,body{margin:0;width:1200px;height:630px;background:#11110F;overflow:hidden}
.wrap{position:relative;width:1200px;height:630px}
.word{position:absolute;left:64px;top:56px;width:220px;height:auto}
h1{position:absolute;left:64px;top:168px;width:560px;margin:0;font:400 54px/1.02 "Newsreader";letter-spacing:-0.012em;color:#F3F3F2}
p{position:absolute;left:66px;bottom:60px;margin:0;font:400 24px/1.3 "Geist";color:#93928A}
.loop{position:absolute;right:36px;top:75px;width:480px;height:480px}
</style></head><body><div class="wrap">${word}<h1>Custom apps, agents and machine-learning models for businesses anywhere in the US.</h1><p>You tell us the problem. We build the app.</p>${loop}</div></body></html>`;

const icon = `<!doctype html><html><head><style>html,body{margin:0;width:180px;height:180px;background:#11110F}svg{display:block;width:150px;height:150px;margin:15px}</style></head><body>${flat}</body></html>`;

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(og, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: "public/og.png" });
await page.setViewportSize({ width: 180, height: 180 });
await page.setContent(icon, { waitUntil: "load" });
await page.screenshot({ path: "public/apple-touch-icon.png" });
await browser.close();
console.log("wrote public/og.png and public/apple-touch-icon.png");
