import { index, route, type RouteConfig } from "@react-router/dev/routes";

const dev = process.env.NODE_ENV !== "production";

export default [
  index("routes/home.tsx"),
  route("about", "routes/about.tsx"),
  // Dev-only benches for 3D and interaction work; never shipped.
  ...(dev
    ? [
        route("lab/loop", "routes/lab.loop.tsx"),
        route("lab/type", "routes/lab.type.tsx"),
        route("lab/draw", "routes/lab.draw.tsx"),
        route("lab/knob", "routes/lab.knob.tsx"),
        route("lab/ai", "routes/lab.ai.tsx"),
        route("lab/cursors", "routes/lab.cursors.tsx"),
        route("lab/opening", "routes/lab.opening.tsx"),
      ]
    : []),
  route("*", "routes/not-found.tsx"),
] satisfies RouteConfig;
