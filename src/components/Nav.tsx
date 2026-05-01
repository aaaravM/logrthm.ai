export const Nav = () => {
  return (
    <header className="fixed top-0 z-50 w-full border-b border-border/50 bg-background/70 backdrop-blur-xl">
      <nav className="container flex h-16 items-center justify-between">
        <a href="#" className="flex items-center gap-2">
          <span className="font-serif text-2xl tracking-tight">
            logr<span className="text-lime">thm</span>.ai
          </span>
        </a>
        <div className="hidden items-center gap-8 md:flex">
          {["Products", "Solutions", "Research", "Company"].map((l) => (
            <a
              key={l}
              href={`#${l.toLowerCase()}`}
              className="font-mono text-xs uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground"
            >
              {l}
            </a>
          ))}
        </div>
        <a
          href="#contact"
          className="rounded-full border border-lime/40 bg-lime/10 px-5 py-2 font-mono text-xs uppercase tracking-widest text-lime transition-all hover:bg-lime hover:text-ink"
        >
          Book demo
        </a>
      </nav>
    </header>
  );
};
