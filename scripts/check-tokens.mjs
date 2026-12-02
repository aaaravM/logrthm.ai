// Fails the build when a component uses a value that isn't a design token
// (DESIGN.md): raw hex colours, or arbitrary Tailwind values containing a
// number or colour (e.g. "p-[13px]", "text-[#fff]"). Property lists like
// transition-[color,opacity] and attribute variants like aria-[invalid=true]
// are allowed. Exempt: dev-only benches (routes/lab.*), the 3D/shader code
// (components/loop), the CSS token files, and app/lib/brand.ts (the one place
// non-CSS contexts such as <meta name="theme-color"> read brand hexes from).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = "app";
const EXEMPT = [/\/routes\/lab\./, /\/components\/loop\//, /\/styles\//, /\/lib\/brand\.ts$/];
const ARBITRARY = /\b[a-z-]+-\[(?![a-z-]+[,\]])[^\]]*(\d|#)[^\]]*\]/g;
const HEX = /#[0-9a-fA-F]{3,8}\b/g;
// Spacing rhythm (DESIGN.md §3): padding, margin and gaps use only these 4px steps.
const SPACING =
  /(?<![\w-])-?(?:[a-z0-9]+:)*(?:p|px|py|pt|pb|pl|pr|ps|pe|m|mx|my|mt|mb|ml|mr|ms|me|gap|gap-x|gap-y|space-x|space-y)-(\d+(?:\.\d+)?)(?![\w.[])/g;
const STEPS = new Set(["0", "1", "2", "3", "4", "6", "8", "12", "16", "24", "32", "48"]);

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(tsx?|jsx?)$/.test(name)) yield p;
  }
}

const problems = [];
for (const file of walk(ROOT)) {
  const path = file.split("\\").join("/");
  if (EXEMPT.some((re) => re.test(path))) continue;
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      const t = line.trim();
      if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
      for (const m of line.matchAll(ARBITRARY)) problems.push(`${path}:${i + 1}  arbitrary value ${m[0]}`);
      for (const m of line.matchAll(HEX)) problems.push(`${path}:${i + 1}  raw colour ${m[0]}`);
      for (const m of line.matchAll(SPACING)) {
        if (!STEPS.has(m[1])) problems.push(`${path}:${i + 1}  off-scale spacing ${m[0]}`);
      }
    });
}

if (problems.length) {
  console.error(`check-tokens: ${problems.length} value(s) outside the design system:\n` + problems.join("\n"));
  process.exit(1);
}
console.log("check-tokens: ok");
