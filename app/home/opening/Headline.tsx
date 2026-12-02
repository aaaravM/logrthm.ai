import { HERO } from "@/content/site";
import { TextAnimate } from "../ui/TextAnimate";

/**
 * Just below the first screen: the headline sentence,
 * already on the green the wave left behind, then the brand line.
 */
export function Headline() {
  return (
    <section aria-label="What logrthm.ai does" className="va-headline relative">
      <div className="page-grid pt-24 pb-16 lg:pt-32">
        <TextAnimate
          text={HERO.h1}
          className="col-span-full font-display text-display text-balance display-optical lg:col-span-10"
          stagger={0.035}
          // Sets itself as it rises with the green, so no frame after the wave is empty.
          margin="0px 0px 8% 0px"
        />
        <TextAnimate
          text={HERO.brandLine}
          className="col-span-full mt-8 font-display text-2xl italic text-dim lg:col-span-8"
          stagger={0.05}
        />
      </div>
    </section>
  );
}
