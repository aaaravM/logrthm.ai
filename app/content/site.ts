/**
 * Site-wide copy and the founder/proof facts. Every line traces to a source
 * (aaaravm.github.io, theapexrobotics.com, or me).
 */
/** Where a fact comes from: a label and, when it is on the web, its address. */
export type Source = { label: string; href?: string };

export const PORTFOLIO: Source = { label: "aaaravm.github.io", href: "https://aaaravm.github.io" };
export const APEX: Source = { label: "theapexrobotics.com", href: "https://www.theapexrobotics.com" };

export const NAV = [
  { label: "how it works", href: "/#how-it-works" },
  { label: "about", href: "/about" },
] as const;

export const HERO = {
  // No-break space: "US." never sits alone on the last line.
  h1: "Custom apps, agents and machine-learning models for businesses anywhere in the\u00a0US.",
  brandLine: "You tell us the problem. We build the app.",
  cta: "Ask for an app",
};

export const HOW_IT_WORKS = {
  intro: "Four steps. You do the first one. One person does the other three.",
  steps: [
    {
      who: "you",
      title: "You tell us the problem.",
      body: "What’s slow, manual or missing, in your own words.",
    },
    {
      who: "we",
      title: "We scope it.",
      body: "What goes in, what comes out, and where a person has to approve something.",
    },
    {
      who: "we",
      title: "We build it.",
      body: "The models, the app around them and the tests that keep them honest.",
    },
    {
      who: "you",
      title: "You get it.",
      // The handover is the app; time and price depend on the ask.
      body: "A working app. How long it takes and what it costs depend on what you ask for.",
    },
  ],
  /** The home page's demos for steps 2 and 3: words from those steps' bodies. */
  demos: {
    scope: { input: "what goes in", gate: "a person has to approve", output: "what comes out" },
    build: { models: "the models", app: "the app around them", tests: "the tests that keep them honest" },
  },
};

/** Founder facts. Dated facts only on dates; undated in their own lane. */
export const FOUNDER = {
  name: "Aarav Muttanapalli",
  opening:
    "The “we” is one person. I’m Aarav Muttanapalli, a student and the technical founder of logrthm.ai, in Mountain House, California.",
  paragraph:
    "I set the product direction and system architecture for every app, from multi-agent orchestration and retrieval to the interface you touch.",
  dated: [
    { when: "2024", what: "Started logrthm.ai.", source: PORTFOLIO },
    {
      when: "Jun–Jul 2026",
      what: "AI engineering intern at QualiZeal.",
      source: PORTFOLIO,
    },
  ],
  undated: [
    { what: "Code Lead for Apex Robotics, FIRST Tech Challenge team 36674. I write the robot’s code in Java.", source: APEX },
    { what: "TEDx Mountain House: speaker, then coach.", source: PORTFOLIO },
  ],
  links: [
    { label: "GitHub", href: "https://github.com/aaaravM" },
    { label: "Devpost", href: "https://devpost.com/muttanapalliaarav26" },
    { label: "Portfolio", href: "https://aaaravm.github.io" },
  ],
  cta: "Work with me directly",
  /** The home page's role cards: each one only repeats a fact above (dated[1], undated[0], undated[1]). */
  cards: {
    months: ["Jun", "Jul"],
    apex: { tag: "apex robotics", team: "36674" },
    tedx: { tag: "tedx", roles: ["speaker", "coach"] },
  },
};

/** Proof rows: real awards and numbers only, each with where it comes from. */
export const proofNotes = () => PROOF.flatMap((r) => (r.note ? [r.note] : []));
/** `note` says where a row goes beyond its source; it's printed with the source line. */
export const PROOF: { value: string; label: string; source: Source; note?: string }[] = [
  { value: "1st", label: "Sierra Hacks, plus Best AI", source: PORTFOLIO },
  { value: "2nd", label: "Studiio Hacks, overall", source: PORTFOLIO },
  // The portfolio lists "ICSC"; the label spells out the full name.
  {
    value: "Finalist",
    label: "ICSC (International Computer Science Competition), 2026",
    source: PORTFOLIO,
  },
  { value: "1 of 50", label: "Stanford seeME, selected twice", source: PORTFOLIO },
  { value: "Top 23", label: "Student HackPad 2025", source: PORTFOLIO },
  { value: "16", label: "hackathons entered, 8 Devpost achievements", source: PORTFOLIO },
];

export const CREDITS = {
  fonts: "Set in Newsreader, Geist and Martian Mono (SIL Open Font License).",
  // Every library adapted in the code (each file credits its own).
  ui: "Interface ideas adapted from Magic UI, Aceternity UI, Cult UI, Kokonut UI, Fancy Components, Motion Primitives, React Bits, SmoothUI, Watermelon UI and ElevenLabs UI.",
  code: "Built with React Router, React Three Fiber, postprocessing, Motion and Lenis.",
};

/**
 * Budget bands for the detent knob. Price depends on the ask, and bands may
 * come later. While this is null the contact form shows an optional free-text
 * "Rough budget" field, so no invented ranges ever ship. First band, if they
 * come: "Not sure yet".
 */
export const BUDGET_BANDS: readonly string[] | null = null;
