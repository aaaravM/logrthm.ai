import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource/instrument-serif/400.css";
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "@fontsource-variable/martian-mono/index.css";
import wordmark from "../../brand/wordmark.svg?url";

// Dev-only type bench: candidate faces against the traced logo wordmark.
const SERIFS = [
  { name: "Newsreader", family: "'Newsreader Variable'", extra: { fontVariationSettings: "'opsz' 72" } },
  { name: "Instrument Serif", family: "'Instrument Serif'", extra: {} },
  { name: "Fraunces", family: "'Fraunces Variable'", extra: { fontVariationSettings: "'opsz' 144, 'SOFT' 0, 'WONK' 0" } },
];
const MONOS = [
  { name: "JetBrains Mono", family: "'JetBrains Mono Variable'" },
  { name: "Martian Mono", family: "'Martian Mono Variable'" },
];

export default function TypeLab() {
  return (
    <main style={{ background: "#11110F", color: "#F3F3F2", padding: 48, fontFamily: "'Geist Variable'", minHeight: "100vh" }}>
      <section style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: "28px 32px", alignItems: "center" }}>
        <small style={{ color: "#9E9E94" }}>Logo (traced)</small>
        <img src={wordmark} alt="logrthm.ai wordmark" style={{ height: 88 }} />
        {SERIFS.map((s) => (
          <Row key={s.name} label={s.name}>
            <span style={{ fontFamily: s.family, fontSize: 92, lineHeight: 1, ...s.extra }}>
              <span style={{ color: "#CFE689" }}>log</span>rthm.ai
            </span>
          </Row>
        ))}
      </section>
      <hr style={{ borderColor: "#2B2B27", margin: "40px 0" }} />
      <section style={{ display: "grid", gap: 28 }}>
        {SERIFS.map((s) => (
          <div key={s.name}>
            <small style={{ color: "#9E9E94" }}>{s.name}, headline</small>
            <div style={{ fontFamily: s.family, fontSize: 72, lineHeight: 1.02, letterSpacing: "-0.01em", maxWidth: 1100, ...s.extra }}>
              You tell us the problem. We build the app.
            </div>
          </div>
        ))}
        <div style={{ maxWidth: 640, fontSize: 18, lineHeight: 1.55, color: "#D8D8D4" }}>
          <small style={{ color: "#9E9E94" }}>Geist, body 18/28</small>
          <p>
            The “we” is one person. I’m Aarav Muttanapalli, a student and the technical founder of
            logrthm.ai, in Mountain House, California.
          </p>
        </div>
        {MONOS.map((m) => (
          <div key={m.name} style={{ fontFamily: m.family, fontSize: 13, color: "#B8B8B0", fontVariantNumeric: "tabular-nums" }}>
            <small style={{ color: "#9E9E94", fontFamily: "'Geist Variable'" }}>{m.name}</small>
            <div>info@logrthm.ai · 2026 — now · 0123456789</div>
          </div>
        ))}
      </section>
    </main>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <small style={{ color: "#9E9E94" }}>{label}</small>
      <div>{children}</div>
    </>
  );
}
