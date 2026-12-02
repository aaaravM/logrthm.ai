import { useState } from "react";
import { DetentKnob } from "@/components/kit/DetentKnob";

// Dev-only bench. These bands are SAMPLES for testing the control, not prices.
const SAMPLE = ["Not sure yet", "Sample A", "Sample B", "Sample C", "Sample D"];

export default function KnobLab() {
  const [v, setV] = useState(0);
  return (
    <main className="page-width section-pad">
      <p className="mb-8 text-dim">Dev bench. Sample bands only.</p>
      <DetentKnob bands={SAMPLE} name="budget" value={v} onChange={setV} />
    </main>
  );
}
