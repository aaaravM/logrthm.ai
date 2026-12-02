// After `react-router build`:
//  1. copy the prerendered /404 page to /404.html (Netlify serves it with a 404),
//     and drop the ONNX Runtime binary nothing requests (see below)
//  2. write sitemap.xml from the pages that were actually prerendered
//  3. write _headers with a strict Content-Security-Policy: every inline
//     <script> on every page is hashed (React Router's hydration scripts, the
//     theme script and the home page's build-done script), so no
//     'unsafe-inline' is needed for scripts
import { createHash } from "node:crypto";
import { copyFileSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const OUT = "build/client";
const SITE = "https://logrthm.ai";

copyFileSync(join(OUT, "404", "index.html"), join(OUT, "404.html"));

// The bundled ONNX Runtime (home page, Let's build) makes Vite emit its 26 MB
// WebAssembly binary, but the worker loads that binary from jsDelivr
// (app/home/sections/embed.worker.ts) and never asks this site for it. Not
// deploying it keeps it off Netlify's bandwidth and the deploy small.
const unused = readdirSync(join(OUT, "assets")).filter((n) => /^ort-wasm-.*\.wasm$/.test(n));
for (const n of unused) rmSync(join(OUT, "assets", n));

// Guard: every rule that keeps a -webkit-backdrop-filter must keep the plain
// one too. The CSS minifier drops the unprefixed line when the source writes
// it before the prefixed one, and then Chrome, Edge and Firefox draw no blur
// at all (the header pill and the Ask card lost their glass that way, in the
// build only). Write -webkit- first, then the plain property.
const glassless = [];
for (const name of readdirSync(join(OUT, "assets")).filter((n) => n.endsWith(".css"))) {
  const css = readFileSync(join(OUT, "assets", name), "utf8");
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*-webkit-backdrop-filter:[^{}]*)\}/g)) {
    if (!/(^|[;{\s])backdrop-filter:/.test(m[2])) glassless.push(`${name}: ${m[1].trim().slice(0, 120)}`);
  }
}
if (glassless.length) {
  console.error(`postbuild: these rules lost their unprefixed backdrop-filter:\n  ${glassless.join("\n  ")}`);
  process.exit(1);
}

const pages = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name === "index.html") pages.push(relative(OUT, dir).split("\\").join("/"));
  }
})(OUT);

const urls = pages
  // The 404 page is never listed.
  .filter((p) => p !== "404")
  .map((p) => (p === "" ? "/" : `/${p}`))
  .sort((a, b) => (a === "/" ? -1 : b === "/" ? 1 : a.localeCompare(b)));
const today = new Date().toISOString().slice(0, 10);
const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join("\n") +
  `\n</urlset>\n`;
writeFileSync(join(OUT, "sitemap.xml"), xml);
const hashes = new Set();
for (const page of [...pages.map((p) => join(OUT, p, "index.html")), join(OUT, "404.html")]) {
  const html = readFileSync(page, "utf8");
  for (const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    const [, attrs, body] = m;
    if (/\bsrc=/.test(attrs) || /application\/ld\+json/.test(attrs) || !body) continue;
    hashes.add(`'sha256-${createHash("sha256").update(body, "utf8").digest("base64")}'`);
  }
}
const csp = [
  "default-src 'self'",
  // 'wasm-unsafe-eval': the home page's on-device model (Let's build) compiles
  // ONNX Runtime's WebAssembly. It allows WebAssembly only, not eval().
  `script-src 'self' 'wasm-unsafe-eval' ${[...hashes].sort().join(" ")}`,
  // React sets style attributes (3D anchors, card radii); no external styles.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  // The model's files (Hugging Face and the CDN hosts it redirects to) and the
  // ONNX Runtime binary (jsDelivr), fetched only when a visitor asks to paint.
  "connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co https://cdn.jsdelivr.net",
  "media-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");
writeFileSync(join(OUT, "_headers"), `/*
  Content-Security-Policy: ${csp}
`);

console.log(
  `postbuild: 404.html + sitemap.xml (${urls.length} urls) + _headers (CSP, ${hashes.size} script hashes)` +
    (unused.length ? ` · removed unused ${unused.join(", ")}` : ""),
);
