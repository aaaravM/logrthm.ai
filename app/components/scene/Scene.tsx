import { Canvas } from "@react-three/fiber";
import { demoteTier } from "@/lib/device";
import { markMilestone, setScene } from "@/lib/scene-store";
import { PaintedLoop } from "../loop/PaintedLoop";

/**
 * The single WebGL canvas for the whole site. What the loop does (draw on,
 * follow the cursor, fly) is driven by the scene store; sections never mount
 * their own canvases.
 */
// Evaluating this module means the 3D chunk (three.js + R3F) has arrived.
markMilestone("chunk");

function ready(on: boolean) {
  setScene({ sceneReady: on });
  const d = document.documentElement;
  if (on) d.dataset.sceneReady = "";
  else delete d.dataset.sceneReady;
}

export default function Scene() {
  return (
    <Canvas
      flat
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: 30, position: [0, 0, 4.6] }}
      // The shell never takes pointer events; listen on the page instead.
      eventSource={document.body}
      eventPrefix="client"
      onCreated={({ gl, scene, camera }) => {
        const canvas = gl.domElement;
        // A lost context (GPU reset, sleep) blanks the canvas: hand the loop back
        // to the SVG at once, and take it again if the context comes back.
        canvas.addEventListener("webglcontextlost", () => {
          ready(false);
          demoteTier();
        });
        canvas.addEventListener("webglcontextrestored", () => ready(true));
        // Compile every shader up front so the first real frame doesn't hitch;
        // the async form keeps the loader's brush stroke moving meanwhile.
        const compiled = typeof gl.compileAsync === "function" ? gl.compileAsync(scene, camera) : Promise.resolve(gl.compile(scene, camera));
        compiled
          .catch(() => undefined)
          .then(() => {
            markMilestone("compiled");
            requestAnimationFrame(() => {
              markMilestone("frame");
              ready(true);
            });
          });
      }}
    >
      <PaintedLoop anchor="[data-loop-anchor]" />
    </Canvas>
  );
}
