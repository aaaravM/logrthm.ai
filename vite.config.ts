import path from "node:path";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  // Pre-bundle deps the dev server would otherwise discover mid-load (avoids
  // "504 Outdated Optimize Dep" on the first visit after a dependency change).
  optimizeDeps: {
    include: [
      "motion/react",
      "lenis",
      "three",
      "@react-three/fiber",
      "lucide-react",
      "zod",
      "clsx",
      "tailwind-merge",
    ],
  },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "app") },
  },
});
