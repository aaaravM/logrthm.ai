import { motion } from "framer-motion";

const steps = [
  {
    nr: "01",
    title: "Discover",
    desc: "We sit with your team, map the workflow, and find where AI creates measurable leverage — not where it sounds impressive.",
  },
  {
    nr: "02",
    title: "Prototype",
    desc: "Working software in two to four weeks. Real models, real data, real users. We validate before we scale.",
  },
  {
    nr: "03",
    title: "Ship & operate",
    desc: "Production deployment with evals, monitoring and a clear handover. We stay on-call until your team owns it fully.",
  },
];

export const Process = () => {
  return (
    <section id="research" className="border-t border-border py-32">
      <div className="container">
        <div className="mb-20 flex items-end justify-between gap-8">
          <div>
            <div className="mb-4 font-mono text-xs uppercase tracking-widest text-lime">
              § How we work
            </div>
            <h2 className="font-serif text-5xl leading-[1] tracking-tight md:text-6xl">
              From idea to <em className="text-gradient">production</em>.
            </h2>
          </div>
        </div>

        <div className="space-y-px overflow-hidden rounded-2xl border border-border bg-border">
          {steps.map((s, i) => (
            <motion.div
              key={s.nr}
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className="grid grid-cols-1 gap-6 bg-card p-8 md:grid-cols-12 md:items-center md:p-12"
            >
              <div className="md:col-span-2">
                <div className="font-mono text-xs text-muted-foreground">{s.nr}</div>
                <div className="mt-2 font-serif text-3xl text-lime">{s.title}</div>
              </div>
              <div className="md:col-span-10">
                <p className="font-serif text-2xl leading-tight md:text-3xl">{s.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
