export const Footer = () => {
  return (
    <footer className="border-t border-border bg-secondary/30">
      <div className="container py-16">
        <div className="grid grid-cols-2 gap-12 md:grid-cols-4">
          <div className="col-span-2">
            <div className="font-serif text-4xl tracking-tight">
              appl<span className="text-lime">€</span>.ai
            </div>
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              An AI studio building apps & solutions for ambitious teams.
              Headquartered in Paris · Working worldwide.
            </p>
          </div>
          {[
            { h: "Studio", l: ["Solutions", "Case studies", "Research", "Careers"] },
            { h: "Contact", l: ["hello@apple.ai", "+33 1 84 80 00 00", "12 rue Vivienne, Paris"] },
          ].map((col) => (
            <div key={col.h}>
              <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                {col.h}
              </div>
              <ul className="mt-4 space-y-2">
                {col.l.map((item) => (
                  <li key={item}>
                    <a href="#" className="text-sm transition-colors hover:text-lime">
                      {item}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-border pt-8 font-mono text-[10px] uppercase tracking-widest text-muted-foreground md:flex-row md:items-center">
          <div>© 2026 appl€.ai · All rights reserved</div>
          <div>Made with intention in Europe</div>
        </div>
      </div>
    </footer>
  );
};
