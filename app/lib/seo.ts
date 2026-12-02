import { STUDIO } from "./brand";

type PageMeta = { title: string; description: string; path: string; noindex?: boolean };

/** Full meta for a page: title, description, canonical and the share tags every page carries. */
export function pageMeta({ title, description, path, noindex }: PageMeta) {
  const url = `${STUDIO.url}${path}`;
  return [
    { title },
    { name: "description", content: description },
    // A noindex page (the 404s) has no canonical: it isn't a page to point at.
    ...(noindex ? [] : [{ tagName: "link", rel: "canonical", href: url }]),
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: STUDIO.name },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { property: "og:image", content: `${STUDIO.url}/og.png` },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    {
      property: "og:image:alt",
      content: "The logrthm.ai loop beside the line: custom apps, agents and machine-learning models for businesses anywhere in the US.",
    },
    { name: "twitter:card", content: "summary_large_image" },
    ...(noindex ? [{ name: "robots", content: "noindex" }] : []),
  ];
}

/** Organization structured data: the studio, its one email and its LinkedIn page. */
export const ORGANIZATION_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: STUDIO.name,
  url: STUDIO.url,
  logo: `${STUDIO.url}/apple-touch-icon.png`,
  email: STUDIO.email,
  sameAs: [STUDIO.linkedin],
  foundingDate: String(STUDIO.founded),
  founder: { "@type": "Person", name: "Aarav Muttanapalli", url: "https://aaaravm.github.io" },
  address: { "@type": "PostalAddress", addressLocality: "Mountain House", addressRegion: "CA", addressCountry: "US" },
  areaServed: { "@type": "Country", name: "United States" },
  knowsAbout: ["Custom apps", "Agentic systems", "Machine learning"],
};
