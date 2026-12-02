import { LoopDraw } from "@/components/loop/LoopDraw";

// Dev-only: the SVG draw-on at fixed steps.
export default function DrawLab() {
  const steps = [0.08, 0.25, 0.5, 0.75, 0.95, 1];
  return (
    <main style={{ background: "#11110F", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24, padding: 24 }}>
      {steps.map((p) => (
        <figure key={p} style={{ margin: 0, color: "#93928A", fontFamily: "system-ui" }}>
          <LoopDraw progress={p} />
          <figcaption>{Math.round(p * 100)}%</figcaption>
        </figure>
      ))}
    </main>
  );
}
