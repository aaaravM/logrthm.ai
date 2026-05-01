import { motion } from "framer-motion";

export const Manifesto = () => {
  const lines = [
    "We don't sell pilots.",
    "We don't sell hype.",
    "We ship AI that earns its keep —",
    "in production, on your terms.",
  ];

  return (
    <section id="company" className="relative overflow-hidden border-t border-border py-40">
      <div className="absolute inset-0 bg-grid opacity-[0.05]" />
      <div
        className="absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-30 blur-3xl"
        style={{ background: "var(--gradient-text)" }}
      />
      <div className="container relative">
        <div className="mb-8 text-center font-mono text-xs uppercase tracking-widest text-lime">
          § Manifesto
        </div>
        <div className="mx-auto max-w-4xl text-center font-serif text-4xl leading-[1.15] tracking-tight md:text-6xl">
          {lines.map((line, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: i * 0.15 }}
            >
              {line}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
