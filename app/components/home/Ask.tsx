import { lazy, Suspense, useEffect, useId, useRef, useState, type FormEvent, type Ref } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/kit/Button";
import { Card } from "@/components/kit/Card";
import { Field } from "@/components/kit/Field";
import { Label } from "@/components/kit/Label";
import { TextLink } from "@/components/kit/Link";
import { BUDGET_BANDS } from "@/content/site";
import { STUDIO } from "@/lib/brand";
import { setBrief, useBrief } from "@/lib/brief-store";
import { setScene } from "@/lib/scene-store";

const FORM_NAME = "ask";

// Motion-powered pieces load only when they're needed (keeps the home page light).
const HoldButton = lazy(() => import("@/components/kit/HoldButton").then((m) => ({ default: m.HoldButton })));
const DetentKnob = lazy(() => import("@/components/kit/DetentKnob").then((m) => ({ default: m.DetentKnob })));

type Values = { name: string; need: string; budget?: string; email: string };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Three fields, three plain checks; messages say what to fix (DESIGN.md §10). */
function validate(v: Values): Partial<Record<keyof Values, string>> {
  const e: Partial<Record<keyof Values, string>> = {};
  const name = v.name.trim();
  const need = v.need.trim();
  const email = v.email.trim();
  if (!name) e.name = "Add your name so Aarav knows who’s asking.";
  else if (name.length > 100) e.name = "Keep the name under 100 characters.";
  if (need.length < 10) e.need = "Say a little more about what you need built (10 characters or more).";
  else if (need.length > 2000) e.need = "Keep it under 2,000 characters.";
  if ((v.budget ?? "").trim().length > 60) e.budget = "Keep the budget under 60 characters.";
  if (!EMAIL.test(email)) e.email = "That email address doesn’t look complete. Check it and try again.";
  return e;
}

type Errors = Partial<Record<keyof Values, string>>;
type Stage = "editing" | "review" | "sending" | "sent" | "error";

/**
 * Ask for an app: name, what you need built, a rough budget,
 * email. "Review" prints a receipt to check; "Hold to send" submits to
 * Netlify Forms (AJAX, urlencoded, honeypot). Real success and error states.
 * Every stage change moves focus to the new content and is announced through
 * one live region that is always in the page.
 */
export function Ask() {
  const brief = useBrief();
  const [values, setValues] = useState<Values>({ name: "", need: "", budget: "", email: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [stage, setStage] = useState<Stage>("editing");
  const [armed, setArmed] = useState(false);
  const [honey, setHoney] = useState("");
  const section = useRef<HTMLElement>(null);
  const receipt = useRef<HTMLElement>(null);
  const sentLine = useRef<HTMLParagraphElement>(null);
  const hold = useRef<HTMLButtonElement>(null);
  const lastStage = useRef<Stage>("editing");
  const holdHint = useId();

  // A draft from the scope demo or a build page fills "what do you need built".
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync an external draft into the form once
    if (brief) setValues((v) => (v.need ? v : { ...v, need: brief }));
  }, [brief]);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setScene({ askVisible: e.isIntersecting }), { threshold: 0.2 });
    io.observe(el);
    return () => {
      io.disconnect();
      // Leaving home with the form in view must not keep the header CTA outlined on other pages.
      setScene({ askVisible: false });
    };
  }, []);

  // Each stage swaps out the control that had focus, so focus follows the new content.
  useEffect(() => {
    const from = lastStage.current;
    lastStage.current = stage;
    if (from === stage) return;
    if (stage === "review") receipt.current?.focus({ preventScroll: true });
    else if (stage === "sent") {
      // The short card replaces a receipt that can be long: bring it into view too.
      sentLine.current?.focus({ preventScroll: true });
      sentLine.current?.scrollIntoView({ block: "nearest" });
    } else if (stage === "error") hold.current?.focus({ preventScroll: true });
    else if (stage === "editing") {
      document.querySelector<HTMLElement>('[data-field="name"] input')?.focus({ preventScroll: true });
    }
  }, [stage]);

  const set = (k: keyof Values) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const review = (e: FormEvent) => {
    e.preventDefault();
    const next = validate(values);
    if (Object.keys(next).length) {
      // Commit aria-invalid and the error text before focusing, so both are announced.
      flushSync(() => setErrors(next));
      const first = (Object.keys(next) as (keyof Values)[])[0];
      document.querySelector<HTMLElement>(`[data-field="${first}"] input, [data-field="${first}"] textarea`)?.focus();
      return;
    }
    setStage("review");
  };

  const send = async () => {
    setArmed(false);
    setStage("sending");
    const body = new URLSearchParams({
      "form-name": FORM_NAME,
      "bot-field": honey,
      name: values.name,
      need: values.need,
      budget: values.budget ?? "",
      email: values.email,
    });
    try {
      const res = await fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStage("sent");
      setBrief("");
    } catch {
      setStage("error");
    }
  };

  const errorText = `It didn’t send. Check your connection and hold again, or email ${STUDIO.email}.`;
  const statusText =
    stage === "review"
      ? armed
        ? "Press again to send."
        : "Check the slip, then hold to send."
      : stage === "sending"
        ? "Sending…"
        : stage === "sent"
          ? "" // the focused confirmation already says it; once is enough
          : stage === "error"
            ? errorText
            : "";

  return (
    <section id="ask" ref={section} aria-labelledby="ask-title" className="section-pad relative">
      <div className="page-grid gap-y-12">
        <div className="col-span-full lg:col-span-5">
          <h2 id="ask-title" className="font-display text-3xl display-optical">
            Ask for an app
          </h2>
          <p className="mt-6 max-w-lead text-lg text-dim">Tell us the problem. Aarav reads it.</p>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <TextLink href={`mailto:${STUDIO.email}`}>{STUDIO.email}</TextLink>
            <TextLink href={STUDIO.linkedin} variant="external">
              LinkedIn
            </TextLink>
          </p>
        </div>

        <div className="col-span-full lg:col-span-6 lg:col-start-7">
          {stage === "sent" ? (
            <Card className="state-in">
              <p ref={sentLine} tabIndex={-1} className="font-display text-2xl">
                Sent to {STUDIO.email}. Aarav reads it.
              </p>
            </Card>
          ) : stage === "editing" ? (
            <form noValidate onSubmit={review} name={FORM_NAME} className="flex flex-col gap-6">
              <p className="hidden" aria-hidden="true">
                <label>
                  Leave this empty: <input name="bot-field" tabIndex={-1} autoComplete="off" value={honey} onChange={(e) => setHoney(e.target.value)} />
                </label>
              </p>
              <div data-field="name">
                <Field label="Your name" name="name" autoComplete="name" value={values.name} onChange={set("name")} error={errors.name} />
              </div>
              <div data-field="need">
                <Field
                  as="textarea"
                  label="What do you need built?"
                  name="need"
                  value={values.need}
                  onChange={set("need")}
                  error={errors.need}
                  hint="The problem in your own words is enough."
                  rows={5}
                />
              </div>
              <div data-field="budget">
                {BUDGET_BANDS ? (
                  <Field
                    as="custom"
                    label="Budget range"
                    hint="Turn the dial, or use the arrow keys."
                    render={({ id, describedBy }) => (
                      <Suspense fallback={null}>
                        <DetentKnob
                          id={id}
                          describedBy={describedBy}
                          name="budget"
                          bands={BUDGET_BANDS!}
                          value={Math.max(0, BUDGET_BANDS!.indexOf(values.budget ?? ""))}
                          onChange={(i) => setValues((v) => ({ ...v, budget: BUDGET_BANDS![i] }))}
                        />
                      </Suspense>
                    )}
                  />
                ) : (
                  <Field
                    label="Rough budget (optional)"
                    name="budget"
                    value={values.budget}
                    onChange={set("budget")}
                    error={errors.budget}
                    hint="A range is fine, or “not sure yet”."
                  />
                )}
              </div>
              <div data-field="email">
                <Field
                  label="Email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={values.email}
                  onChange={set("email")}
                  error={errors.email}
                />
              </div>
              <div>
                {/* The header CTA is outlined while this section is in view, so this is the one lime fill. */}
                <Button type="submit" variant="primary" size="lg">
                  Review before sending
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-6">
              <Receipt values={values} ref={receipt} />
              <p id={holdHint} className="text-sm text-dim">
                Hold the button until the loop closes. A single press asks you to confirm instead.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <Suspense
                  fallback={
                    <Button size="lg" disabled>
                      Hold to send
                    </Button>
                  }
                >
                  <HoldButton
                    ref={hold}
                    label={stage === "sending" ? "Sending…" : "Hold to send"}
                    confirmLabel="Press again to send"
                    onConfirm={send}
                    onArm={setArmed}
                    disabled={stage === "sending"}
                    describedBy={holdHint}
                  />
                </Suspense>
                <Button
                  variant="quiet"
                  onClick={() => {
                    setArmed(false);
                    setStage("editing");
                  }}
                >
                  Edit
                </Button>
              </div>
              {stage === "error" ? <p className="state-in text-paper">{errorText}</p> : null}
            </div>
          )}
          {/* One live region that outlives every stage, so each change is announced. */}
          <p role="status" className="sr-only">
            {statusText}
          </p>
        </div>
      </div>
    </section>
  );
}

/** The slip to check before sending: only what the visitor typed, plus where it goes. */
function Receipt({ values, ref }: { values: Values; ref: Ref<HTMLElement> }) {
  const rows: [string, string][] = [
    ["the problem", values.need],
    ["budget", values.budget || "not given"],
    ["reply to", `${values.name}, ${values.email}`],
    ["sent to", STUDIO.email],
    ["read by", "Aarav"],
  ];
  return (
    <article
      ref={ref}
      tabIndex={-1}
      aria-label="What you’re about to send"
      className="receipt rounded-sm bg-paper p-8 text-ink shadow-float"
    >
      <div className="border-b border-ink pb-4">
        <span className="font-display text-xl">Draft entry</span>
      </div>
      <dl className="mt-4 flex flex-col gap-3">
        {rows.map(([k, v]) => (
          <div key={k} className="pairs gap-x-4">
            <dt className="w-32">
              <Label className="text-ink">{k}</Label>
            </dt>
            <dd className="whitespace-pre-wrap text-base">{v}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
