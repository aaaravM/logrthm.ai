import { motion } from "framer-motion";

const cases = [
  {
    client: "Banque Verté",
    sector: "Fintech",
    headline: "Cut fraud-review time by 84% with an agentic triage system.",
    metric: "84%",
    label: "faster reviews",
  },
  {
    client: "Helio Logistics",
    sector: "Supply chain",
    headline: "A vision pipeline that sorts 12k parcels/hour with 99.7% accuracy.",
    metric: "12k/h",
    label: "throughput",
  },
  {
    client: "Mira Health",
    sector: "Healthcare",
    headline: "Clinician copilot that drafts notes — saving 1.4 hours per shift.",
    metric: "1.4h",
    label: "saved daily",
  },
];

export const CaseStudies = () => {
  return (
    <section id="research" className="border-t border-border py-32">
      <div className="container">
        <div className="mb-20 flex items-end justify-between gap-8">
          <div>
            <div className="mb-4 font-mono text-xs uppercase tracking-widest text-lime">
              § Selected work
            </div>
            <h2 className="font-serif text-5xl leading-[1] tracking-tight md:text-6xl">
              Proof, not <em className="text-gradient">promises</em>.
            </h2>
          </div>
        </div>

        <div className="space-y-px overflow-hidden rounded-2xl border border-border bg-border">
          {cases.map((c, i) => (
            <motion.a
              key={c.client}
              href="#"
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className="group grid grid-cols-1 gap-6 bg-card p-8 transition-colors hover:bg-secondary md:grid-cols-12 md:items-center md:p-12"
            >
              <div className="md:col-span-3">
                <div className="font-serif text-2xl">{c.client}</div>
                <div className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {c.sector}
                </div>
              </div>
              <div className="md:col-span-6">
                <p className="font-serif text-2xl leading-tight md:text-3xl">{c.headline}</p>
              </div>
              <div className="md:col-span-3 md:text-right">
                <div className="font-serif text-5xl text-lime">{c.metric}</div>
                <div className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {c.label}
                </div>
              </div>
            </motion.a>
          ))}
        </div>
      </div>
    </section>
  );
};
