import { HERO } from "@/content/site";
import HomePage from "@/home/Home";
import { ORGANIZATION_LD, pageMeta } from "@/lib/seo";

export function meta() {
  return [
    ...pageMeta({
      title: "logrthm.ai: custom apps and AI systems for US businesses",
      description: `${HERO.h1} ${HERO.brandLine} A one-person studio run by Aarav Muttanapalli.`,
      path: "/",
    }),
    { "script:ld+json": ORGANIZATION_LD },
  ];
}

export default function Home() {
  return (
    <>
      <HomePage />
      <NetlifyFormSkeleton />
    </>
  );
}

/**
 * Netlify detects forms by parsing the built HTML. The real form is rendered
 * by React, so this hidden static copy (same name and fields) is what the
 * build bot registers. It is never shown or focusable.
 */
function NetlifyFormSkeleton() {
  return (
    <form name="ask" data-netlify="true" netlify-honeypot="bot-field" hidden aria-hidden="true">
      <input type="hidden" name="form-name" value="ask" />
      <input name="bot-field" />
      <input name="name" />
      <textarea name="need" />
      <input name="budget" />
      <input name="email" type="email" />
    </form>
  );
}
