export const Footer = () => {
  const links: { h: string; l: { label: string; href: string }[] }[] = [
    {
      h: "Studio",
      l: [
        { label: "Solutions", href: "#solutions" },
        { label: "How we work", href: "#research" },
        { label: "Manifesto", href: "#company" },
        { label: "Contact", href: "#contact" },
      ],
    },
    {
      h: "Contact",
      l: [
        { label: "applepharmacon@gmail.com", href: "mailto:applepharmacon@gmail.com" },
      ],
    },
  ];

  return (
    <footer className="border-t border-border bg-secondary/30">
      <div className="container py-16">
        <div className="grid grid-cols-2 gap-12 md:grid-cols-4">
          <div className="col-span-2">
            <div className="font-serif text-4xl tracking-tight">
              logr<span className="text-lime">thm</span>.ai
            </div>
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              An AI studio building apps & solutions for ambitious teams.
            </p>
          </div>
          {links.map((col) => (
            <div key={col.h}>
              <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                {col.h}
              </div>
              <ul className="mt-4 space-y-2">
                {col.l.map((item) => (
                  <li key={item.label}>
                    <a href={item.href} className="text-sm transition-colors hover:text-lime">
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-border pt-8 font-mono text-[10px] uppercase tracking-widest text-muted-foreground md:flex-row md:items-center">
          <div>© {new Date().getFullYear()} logr<span className="text-lime">thm</span>.ai · All rights reserved</div>
          <div>Made with intention</div>
        </div>
      </div>
    </footer>
  );
};
