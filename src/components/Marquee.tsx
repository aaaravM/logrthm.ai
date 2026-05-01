import { motion } from "framer-motion";

const items = [
  "NEURAL APPS",
  "AGENTIC WORKFLOWS",
  "VISION MODELS",
  "ENTERPRISE AI",
  "RAG PIPELINES",
  "EDGE INFERENCE",
  "MULTIMODAL",
  "FINE-TUNING",
];

export const Marquee = () => {
  return (
    <div className="relative overflow-hidden border-y border-border bg-secondary/40 py-5">
      <motion.div
        className="flex gap-12 whitespace-nowrap"
        animate={{ x: ["0%", "-50%"] }}
        transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
      >
        {[...items, ...items, ...items].map((item, i) => (
          <div key={i} className="flex items-center gap-12">
            <span className="font-mono text-sm tracking-widest text-muted-foreground">
              {item}
            </span>
            <span className="text-lime">✦</span>
          </div>
        ))}
      </motion.div>
    </div>
  );
};
