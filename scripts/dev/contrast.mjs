// WCAG 2.x contrast for every text/UI colour pair the site uses, read from
// the tokens in app/styles/tokens.css (so the numbers follow the real values).
// usage: node scripts/dev/contrast.mjs
import { readFileSync } from "node:fs";

const css = readFileSync("app/styles/tokens.css", "utf8");
const color = {};
for (const m of css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)) color[m[1]] = m[2];

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(color[a]), lum(color[b])].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// [foreground, background, what it is, required ratio]
const PAIRS = [
  ["paper", "ink", "body and headings", 4.5],
  ["dim", "ink", "secondary text, labels", 4.5],
  ["dim", "ink-2", "secondary text on cards", 4.5],
  ["dim", "ink-3", "secondary text on plates", 4.5],
  ["paper", "ink-2", "text on cards", 4.5],
  ["paper", "ink-3", "selected palette row", 4.5],
  ["ink", "lime", "primary button label", 4.5],
  ["ink", "lime-2", "primary button label, hover", 4.5],
  ["ink", "paper", "receipt and source slip text", 4.5],
  ["lime", "ink", "the loop and live dot (non-text)", 3],
  ["lime-2", "ink", '"log" in the wordmark', 3],
  ["ui-line", "ink", "field and button borders (non-text)", 3],
  ["ui-line", "ink-2", "chip borders on cards (non-text)", 3],
  ["paper", "ink", "focus ring (non-text)", 3],
  ["ink", "paper", "focus ring on paper stock: slip, receipt (non-text)", 3],
  ["rule", "ink", "decorative hairlines (exempt)", 1],
];

let fail = 0;
for (const [fg, bg, what, need] of PAIRS) {
  const r = ratio(fg, bg);
  const ok = r >= need;
  if (!ok) fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${fg.padEnd(8)} on ${bg.padEnd(7)} ${r.toFixed(2).padStart(5)}:1  (needs ${need}:1)  ${what}`);
}
process.exit(fail ? 1 : 0);
