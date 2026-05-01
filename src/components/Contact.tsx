export const Contact = () => {
  return (
    <section id="contact" className="relative border-t border-border py-32">
      <div className="container">
        <div className="grid grid-cols-1 gap-16 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-4 font-mono text-xs uppercase tracking-widest text-lime">
              § Let's talk
            </div>
            <h2 className="font-serif text-6xl leading-[0.95] tracking-tight md:text-8xl">
              Have a problem
              <br />
              worth <em className="text-gradient">solving</em>?
            </h2>
            <p className="mt-8 max-w-lg text-lg text-muted-foreground">
              We take on a small number of engagements each quarter. Tell us
              about yours — we reply within one working day.
            </p>
          </div>

          <div className="lg:col-span-5">
            <form className="space-y-6 rounded-2xl border border-border bg-card p-8">
              <div>
                <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Name
                </label>
                <input
                  type="text"
                  className="mt-2 w-full border-b border-border bg-transparent py-2 font-serif text-xl outline-none transition-colors focus:border-lime"
                  placeholder="Ada Lovelace"
                />
              </div>
              <div>
                <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Work email
                </label>
                <input
                  type="email"
                  className="mt-2 w-full border-b border-border bg-transparent py-2 font-serif text-xl outline-none transition-colors focus:border-lime"
                  placeholder="ada@company.com"
                />
              </div>
              <div>
                <label className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  What are you building?
                </label>
                <textarea
                  rows={3}
                  className="mt-2 w-full resize-none border-b border-border bg-transparent py-2 font-serif text-xl outline-none transition-colors focus:border-lime"
                  placeholder="A copilot for…"
                />
              </div>
              <button
                type="submit"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-lime px-6 py-4 font-medium text-ink transition-transform hover:scale-[1.01]"
              >
                Send brief →
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
