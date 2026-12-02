import { Button } from "@/components/kit/Button";
import { Label } from "@/components/kit/Label";
import { TextLink } from "@/components/kit/Link";
import { SourceNote } from "@/components/home/SourceNote";
import { APEX, FOUNDER, PORTFOLIO, PROOF, proofNotes } from "@/content/site";
import { STUDIO } from "@/lib/brand";
import { pageMeta } from "@/lib/seo";
import { keepCompounds } from "@/lib/text";

export function meta() {
  return pageMeta({
    title: "About Aarav Muttanapalli, founder of logrthm.ai",
    description:
      "Aarav Muttanapalli is the student technical founder of logrthm.ai: an AI/ML engineer, and Code Lead of FTC team 36674.",
    path: "/about",
  });
}

/** Stack, as listed on aaaravm.github.io. */
const STACK: [string, string][] = [
  ["languages", "Python (primary), JavaScript, TypeScript, HTML, CSS, SQL"],
  [
    "ai / ml",
    "LangGraph, LangChain, PyTorch, RAG, multi-agent systems, CNNs, RNNs / LSTMs / GRUs, GNNs, Transformers, deep reinforcement learning, LLM evaluation, computer vision",
  ],
  ["web", "React, Next.js, FastAPI, Flask, Django, Node.js, Tailwind CSS"],
  ["data", "PostgreSQL, pgvector, Docker, GitHub Actions CI, Pandas, NumPy"],
  ["llm platforms", "OpenAI, Anthropic, AWS Bedrock, Google Vertex AI, Ollama, Hugging Face, sentence-transformers"],
];

/**
 * /about: first person, a short story of what I build and why,
 * shown through the work. Type only until I add a photo (TODO(photo)).
 */
export default function About() {
  return (
    <article className="pt-24">
      <header className="page-grid gap-y-8 pt-12">
        <div className="col-span-full lg:col-span-9">
          <h1 className="font-display text-display display-optical">The “we” is one person.</h1>
          <p className="mt-8 max-w-lead font-display text-xl text-balance md:text-2xl">{FOUNDER.opening.replace("The “we” is one person. ", "")}</p>
        </div>
      </header>

      <section aria-labelledby="what-i-build" className="page-grid section-pad gap-y-8">
        <h2 id="what-i-build" className="col-span-full font-display text-3xl lg:col-span-4">
          What I build
        </h2>
        <div className="col-span-full flex flex-col gap-6 text-lg lg:col-span-7 lg:col-start-6">
          <p>
            <SourceNote source={PORTFOLIO}>
              From multi-agent orchestration and retrieval to the interface you touch, I design the whole system.
            </SourceNote>
          </p>
          <p className="text-dim">
            <SourceNote source={APEX}>
              I also lead programming for Apex Robotics, FIRST Tech Challenge team 36674, writing the robot’s code in Java on
              the FTC SDK and helping newer members learn to write and debug their own. I designed and built the team’s
              website, including its interactive 3D robot model.
            </SourceNote>
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4 pt-4">
            <Button href="/#ask" variant="primary" size="lg">
              {FOUNDER.cta}
            </Button>
          </div>
        </div>
      </section>

      <section aria-labelledby="timeline" className="page-grid gap-y-8 border-t border-rule pt-16">
        <h2 id="timeline" className="col-span-full font-display text-3xl lg:col-span-4">
          Timeline
        </h2>
        <div className="col-span-full flex flex-col gap-12 lg:col-span-7 lg:col-start-6">
          <ol className="flex flex-col gap-6">
            {FOUNDER.dated.map((d) => (
              <li key={d.when} className="pairs gap-x-6">
                {/* A date keeps its case (Label would lowercase it). */}
                <span className="mono w-32 pt-1 text-label text-paper">{d.when}</span>
                <span className="text-lg">{d.what}</span>
              </li>
            ))}
          </ol>
          <div>
            <Label as="h3">undated</Label>
            <ul className="mt-4 flex flex-col gap-4">
              {FOUNDER.undated.map((d) => (
                <li key={d.what} className="text-lg">
                  <SourceNote source={d.source}>{d.what}</SourceNote>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="record" className="page-grid section-pad gap-y-8">
        <h2 id="record" className="col-span-full font-display text-3xl lg:col-span-4">
          Record
        </h2>
        <ul className="col-span-full border-t border-rule lg:col-span-7 lg:col-start-6">
          {PROOF.map((r) => (
            <li key={r.label} className="flex flex-col gap-1 border-b border-rule py-4 md:flex-row md:items-baseline md:gap-x-6">
              <span className="mono w-32 text-lg">{r.value}</span>
              <span>{keepCompounds(r.label)}</span>
            </li>
          ))}
        </ul>
        <p className="col-span-full text-sm text-dim lg:col-span-7 lg:col-start-6">
          Source for every row:{" "}
          <TextLink href={PORTFOLIO.href!} variant="external">
            {PORTFOLIO.label}
          </TextLink>
          {proofNotes().length ? <span className="mt-1 block">{proofNotes().join(" ")}</span> : null}
        </p>
      </section>

      <section aria-labelledby="stack" className="page-grid gap-y-8 border-t border-rule pt-16">
        <h2 id="stack" className="col-span-full font-display text-3xl lg:col-span-4">
          Stack
        </h2>
        <dl className="col-span-full flex flex-col gap-6 lg:col-span-7 lg:col-start-6">
          {STACK.map(([k, v]) => (
            <div key={k}>
              <dt>
                <Label>{k}</Label>
              </dt>
              <dd className="mt-1">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="elsewhere" className="page-grid section-pad gap-y-8">
        <h2 id="elsewhere" className="col-span-full font-display text-3xl lg:col-span-4">
          Elsewhere
        </h2>
        <div className="col-span-full flex flex-col gap-4 text-lg lg:col-span-7 lg:col-start-6">
          {FOUNDER.links.map((l) => (
            <TextLink key={l.href} href={l.href} variant="external" className="self-start">
              {l.label}
            </TextLink>
          ))}
          <TextLink href={STUDIO.linkedin} variant="external" className="self-start">
            logrthm.ai on LinkedIn
          </TextLink>
          <p className="mt-6 text-base text-dim">Outside code: a 1st-degree black belt in taekwondo, and nine years of piano.</p>
        </div>
      </section>
    </article>
  );
}
