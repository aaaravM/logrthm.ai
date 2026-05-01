import { motion } from "framer-motion";
import heroOrb from "@/assets/hero-orb.jpg";

export const Hero = () => {
  return (
    <section className="relative min-h-screen overflow-hidden pt-16">
      <div
        className="absolute inset-0 opacity-40"
        style={{ background: "var(--gradient-hero)" }}
      />
      <div className="absolute inset-0 bg-grid opacity-[0.07]" />

      <div className="container relative grid min-h-[calc(100vh-4rem)] grid-cols-1 items-center gap-12 py-16 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-secondary/50 px-3 py-1 font-mono text-xs uppercase tracking-widest text-muted-foreground"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime" />
            New studio
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="font-serif text-[clamp(3rem,8vw,7.5rem)] leading-[0.95] tracking-tight pr-2"
          >
            Intelligence,
            <br />
            <span className="italic text-gradient pr-[0.15em] pb-[0.15em] inline-block leading-[1.1]">engineered</span>
            <br />
            into apps.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.25 }}
            className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground"
          >
            We are <span className="text-foreground">logr<span className="text-lime">thm</span>.ai</span> — a studio of
            engineers, designers and researchers building AI products that pay for
            themselves. Custom apps, agentic systems and bespoke ML solutions.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="mt-10 flex flex-wrap items-center gap-4"
          >
            <a
              href="#solutions"
              className="group inline-flex items-center gap-3 rounded-full bg-lime px-7 py-3.5 font-medium text-ink transition-transform hover:scale-[1.02] glow"
            >
              See what we build
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </a>
            <a
              href="#contact"
              className="inline-flex items-center gap-2 px-2 py-3.5 font-mono text-sm uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground"
            >
              Or talk to a human
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.6 }}
            className="mt-16 grid max-w-md grid-cols-3 gap-8 border-t border-border pt-8"
          >
            {[
              { v: "Apps", l: "Native & web" },
              { v: "Agents", l: "Autonomous" },
              { v: "RAG", l: "Private data" },
            ].map((s) => (
              <div key={s.l}>
                <div className="font-serif text-3xl text-lime">{s.v}</div>
                <div className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {s.l}
                </div>
              </div>
            ))}
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.2, delay: 0.2 }}
          className="relative lg:col-span-5"
        >
          <div className="relative aspect-square overflow-hidden rounded-full border border-border">
            <img
              src={heroOrb}
              alt="logrthm.ai abstract intelligence visualization"
              className="h-full w-full object-cover"
              width={1536}
              height={1536}
            />
            <div className="absolute inset-0 bg-gradient-to-tr from-background/40 via-transparent to-transparent" />
          </div>
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -left-6 top-10 rounded-lg border border-border bg-card/90 p-4 backdrop-blur-md"
          >
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Focus
            </div>
            <div className="mt-1 font-serif text-2xl text-lime">Apps</div>
          </motion.div>
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -right-4 bottom-16 rounded-lg border border-border bg-card/90 p-4 backdrop-blur-md"
          >
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Stack
            </div>
            <div className="mt-1 font-serif text-2xl text-emerald">AI-native</div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};
