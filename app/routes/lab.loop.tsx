import { Canvas } from "@react-three/fiber";
import { useSearchParams } from "react-router";
import { PaintedLoop } from "@/components/loop/PaintedLoop";

// Dev-only bench for the 3D loop (not routed in production builds).
// Query: ?progress=0..1&rx=rad&ry=rad&still=1
export default function LoopLab() {
  const [q] = useSearchParams();
  const progress = Number(q.get("progress") ?? 1);
  const tilt: [number, number] = [Number(q.get("rx") ?? 0), Number(q.get("ry") ?? 0)];
  return (
    <main style={{ position: "fixed", inset: 0, background: "#11110F" }}>
      <Canvas flat dpr={[1, 2]} camera={{ fov: 30, position: [0, 0, 4.6] }} gl={{ antialias: true }}>
        <PaintedLoop progress={progress} tilt={tilt} interactive={!q.get("still")} />
      </Canvas>
    </main>
  );
}
