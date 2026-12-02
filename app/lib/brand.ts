/**
 * Brand facts and hexes for places CSS variables can't reach (meta tags,
 * structured data, OG images, the 3D scene). Mirrors app/styles/tokens.css;
 * colours are sampled from brand/logo.png (see brand/README.md).
 */
export const COLORS = {
  ink: "#11110F",
  paper: "#F3F3F2",
  lime: "#A4C162",
  lime2: "#CFE689",
  /* The light theme's page (tokens.css). */
  cream: "#F2EEE3",
} as const;

export const STUDIO = {
  name: "logrthm.ai",
  url: "https://logrthm.ai",
  email: "info@logrthm.ai",
  linkedin: "https://www.linkedin.com/showcase/logrthm-ai/home/",
  location: "Mountain House, CA",
  serves: "Businesses anywhere in the US",
  founded: 2024,
} as const;
