// Serves build/client the way Netlify does, so local tests and Lighthouse see
// what production sees: /about → /about/index.html, /about.html, real files;
// _redirects and the [[redirects]] in netlify.toml when there are any; unknown
// paths get /404.html with status 404; the global rules from _headers (the CSP) are applied; text is
// Brotli/gzip compressed; hashed assets are cached.
// (vite preview fell back to the root index.html, which made every page look
// like the home page in tests.)
// usage: node scripts/serve-static.mjs [port]
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const ROOT = join(process.cwd(), "build", "client");
const PORT = Number(process.argv[2] ?? 4173);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".mp4": "video/mp4",
};
const COMPRESSIBLE = new Set([".html", ".js", ".css", ".json", ".svg", ".txt", ".xml"]);

const isFile = (p) => existsSync(p) && statSync(p).isFile();

// The rules are re-read whenever a rebuild changes _headers, _redirects or
// netlify.toml, so a server left running never serves a stale CSP (each build
// changes the inline-script hashes, and stale ones block hydration).
const RULE_FILES = [join(ROOT, "_headers"), join(ROOT, "_redirects"), join(process.cwd(), "netlify.toml")];
let rulesKey = "";
let extraHeaders = {};
let redirects = [];

function loadRules() {
  const key = RULE_FILES.map((f) => (isFile(f) ? statSync(f).mtimeMs : 0)).join("|");
  if (key === rulesKey) return;
  rulesKey = key;

  // Global ("/*") rules from build/client/_headers, like Netlify.
  extraHeaders = {};
  if (isFile(join(ROOT, "_headers"))) {
    let global = false;
    for (const line of readFileSync(join(ROOT, "_headers"), "utf8").split(/\r?\n/)) {
      if (!line.startsWith(" ") && line.trim()) global = line.trim() === "/*";
      else if (global && line.includes(":")) {
        const i = line.indexOf(":");
        extraHeaders[line.slice(0, i).trim()] = line.slice(i + 1).trim();
      }
    }
  }

  // Redirect rules, in Netlify's order: build/client/_redirects first, then the
  // [[redirects]] in netlify.toml (just the keys this site uses).
  redirects = [];
  if (isFile(join(ROOT, "_redirects"))) {
    for (const raw of readFileSync(join(ROOT, "_redirects"), "utf8").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const [from, to, status = "301"] = line.split(/\s+/);
      redirects.push({ from, to, status: Number(status.replace("!", "")), force: status.endsWith("!") });
    }
  }
  if (isFile(join(process.cwd(), "netlify.toml"))) {
    let current = null;
    for (const raw of readFileSync(join(process.cwd(), "netlify.toml"), "utf8").split(/\r?\n/)) {
      const line = raw.trim();
      if (line === "[[redirects]]") {
        current = { status: 301, force: false };
        redirects.push(current);
      } else if (line.startsWith("[")) {
        current = null;
      } else if (current) {
        const m = line.match(/^(from|to|status|force)\s*=\s*"?([^"]*)"?$/);
        if (m) current[m[1]] = m[1] === "status" ? Number(m[2]) : m[1] === "force" ? m[2] === "true" : m[2];
      }
    }
  }
}
// "/*" matches any depth; ":name" matches exactly one segment.
function matches(rule, path) {
  if (rule.from.endsWith("/*")) return path.startsWith(rule.from.slice(0, -1));
  const want = rule.from.split("/");
  const got = path.replace(/\/$/, "").split("/");
  return want.length === got.length && want.every((seg, i) => (seg.startsWith(":") ? got[i] !== "" : seg === got[i]));
}

function resolve(urlPath) {
  const clean = normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
  const base = join(ROOT, clean);
  if (!base.startsWith(ROOT)) return null;
  for (const candidate of [base, join(base, "index.html"), `${base}.html`]) {
    if (isFile(candidate)) return candidate;
  }
  return null;
}

function send(req, res, status, path) {
  const ext = extname(path);
  const headers = {
    ...extraHeaders,
    "Content-Type": TYPES[ext] ?? "application/octet-stream",
    Vary: "Accept-Encoding",
    // Hashed assets are immutable; HTML revalidates.
    "Cache-Control": (req.url ?? "").startsWith("/assets/")
      ? "public, max-age=31536000, immutable"
      : "public, max-age=0, must-revalidate",
  };
  const accept = String(req.headers["accept-encoding"] ?? "");
  const wantsBr = accept.includes("br");
  const wantsGzip = accept.includes("gzip");
  if (COMPRESSIBLE.has(ext) && (wantsBr || wantsGzip)) {
    const raw = readFileSync(path);
    const body = wantsBr
      ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } })
      : gzipSync(raw, { level: 9 });
    res.writeHead(status, { ...headers, "Content-Encoding": wantsBr ? "br" : "gzip" }).end(body);
    return;
  }
  res.writeHead(status, headers);
  createReadStream(path).pipe(res);
}

createServer((req, res) => {
  loadRules();
  if (req.method === "POST") {
    // Netlify Forms only exist on Netlify; locally a POST is an honest failure.
    res.writeHead(404, { "Content-Type": "text/plain" }).end("Netlify Forms are only available on Netlify.");
    return;
  }
  let path;
  try {
    path = decodeURIComponent((req.url ?? "/").split("?")[0]);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain" }).end("Bad request");
    return;
  }

  // Netlify order: forced rules first, then the file, then non-forced rules.
  for (const rule of redirects.filter((r) => r.force || r.status === 301)) {
    if (!matches(rule, path)) continue;
    if (rule.status >= 300 && rule.status < 400) {
      res.writeHead(rule.status, { Location: rule.to }).end();
      return;
    }
  }
  const file = resolve(path);
  if (file) return send(req, res, 200, file);
  for (const rule of redirects.filter((r) => !r.force && r.status !== 301)) {
    if (!matches(rule, path)) continue;
    const target = resolve(rule.to);
    if (target) return send(req, res, rule.status, target);
  }
  send(req, res, 404, join(ROOT, "404.html"));
}).listen(PORT, () => console.log(`serving build/client on http://localhost:${PORT}`));
