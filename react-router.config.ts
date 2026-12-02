import type { Config } from "@react-router/dev/config";

// Static site: every route is rendered to HTML at build time (no server).
// /404 is copied to /404.html after the build so Netlify serves it with a 404.
export default {
  ssr: false,
  prerender: ["/", "/about", "/404"],
} satisfies Config;
