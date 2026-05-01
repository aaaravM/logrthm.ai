import { motion } from "framer-motion";

const solutions = [
  {
    nr: "01",
    title: "Custom AI apps",
    desc: "End-to-end product development — from research prototype to App Store launch. Native, web, and everything in between.",
    tags: ["iOS", "Android", "Web"],
  },
  {
    nr: "02",
    title: "Agentic systems",
    desc: "Autonomous agents that operate inside your stack — handling support, ops, and analysis with verifiable outcomes.",
    tags: ["LangGraph", "MCP", "Tools"],
  },
  {
    nr: "03",
    title: "Vision & multimodal",
    desc: "Real-time computer vision, document intelligence, and multimodal pipelines deployed on edge or cloud.",
    tags: ["YOLO", "VLM", "OCR"],
  },
  {
    nr: "04",
    title: "Enterprise RAG",
    desc: "Private knowledge systems with citations, access control, and audit trails. Trusted by regulated industries.",
    tags: ["Vector", "Hybrid", "SOC2"],
  },
  {
    nr: "05",
    title: "Fine-tuning lab",
    desc: "Domain-adapted models that beat frontier baselines on your data — at a fraction of the inference cost.",
    tags: ["LoRA", "DPO", "Eval"],
  },
  {
    nr: "06",
    title: "AI strategy",
    desc: "Quarterly engagements to identify, prioritise and de-risk AI initiatives across your organisation.",
    tags: ["Audit", "Roadmap", "Train"],
  },
];

export const Solutions = () => {
  return (
    <section id="solutions" className="relative border-t border-border py-32">
      <div className="container">
        <div className="mb-20 grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="font-mono text-xs uppercase tracking-widest text-lime">
              § Solutions
            </div>
          </div>
          <div className="lg:col-span-8">
            <h2 className="font-serif text-5xl leading-[1] tracking-tight md:text-7xl">
              Six ways we turn models into <em className="text-gradient">measurable revenue</em>.
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-2 lg:grid-cols-3">
          {solutions.map((s, i) => (
            <motion.div
              key={s.nr}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.5, delay: i * 0.05 }}
              className="group relative bg-card p-8 transition-colors hover:bg-secondary"
            >
              <div className="flex items-start justify-between">
                <span className="font-mono text-xs text-muted-foreground">{s.nr}</span>
                <span className="text-lime opacity-0 transition-opacity group-hover:opacity-100">
                  →
                </span>
              </div>
              <h3 className="mt-12 font-serif text-3xl leading-tight">{s.title}</h3>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{s.desc}</p>
              <div className="mt-8 flex flex-wrap gap-2">
                {s.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded-full border border-border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
