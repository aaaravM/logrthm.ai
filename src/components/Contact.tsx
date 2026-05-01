import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";

const CONTACT_EMAIL = "applepharmacon@gmail.com";

const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { message: "Please enter your name" })
    .max(100, { message: "Name must be under 100 characters" }),
  email: z
    .string()
    .trim()
    .email({ message: "Please enter a valid email" })
    .max(255, { message: "Email must be under 255 characters" }),
  message: z
    .string()
    .trim()
    .min(10, { message: "Tell us a little more (10+ characters)" })
    .max(2000, { message: "Message must be under 2000 characters" }),
});

type FormState = { name: string; email: string; message: string };
type Errors = Partial<Record<keyof FormState, string>>;

export const Contact = () => {
  const [form, setForm] = useState<FormState>({ name: "", email: "", message: "" });
  const [errors, setErrors] = useState<Errors>({});

  const update = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((prev) => ({ ...prev, [k]: undefined }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = contactSchema.safeParse(form);
    if (!result.success) {
      const fieldErrors: Errors = {};
      result.error.issues.forEach((i) => {
        const key = i.path[0] as keyof FormState;
        if (!fieldErrors[key]) fieldErrors[key] = i.message;
      });
      setErrors(fieldErrors);
      toast.error("Please fix the highlighted fields");
      return;
    }

    const { name, email, message } = result.data;
    const subject = `New brief from ${name}`;
    const body = `Name: ${name}\nEmail: ${email}\n\n${message}`;
    const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(body)}`;

    window.location.href = mailto;
    toast.success("Opening your email client…");
  };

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
              We take on a small number of engagements at a time. Tell us about
              yours — we read every brief and reply personally.
            </p>
            <div className="mt-10 space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                Or email us directly
              </div>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="font-serif text-3xl text-lime hover:underline"
              >
                {CONTACT_EMAIL}
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="space-y-6 rounded-2xl border border-border bg-card p-8"
            >
              <div>
                <label htmlFor="name" className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Name
                </label>
                <input
                  id="name"
                  type="text"
                  value={form.name}
                  onChange={update("name")}
                  maxLength={100}
                  className="mt-2 w-full border-b border-border bg-transparent py-2 font-serif text-xl outline-none transition-colors focus:border-lime"
                  placeholder="Ada Lovelace"
                />
                {errors.name && (
                  <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-destructive">
                    {errors.name}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="email" className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Work email
                </label>
                <input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={update("email")}
                  maxLength={255}
                  className="mt-2 w-full border-b border-border bg-transparent py-2 font-serif text-xl outline-none transition-colors focus:border-lime"
                  placeholder="ada@company.com"
                />
                {errors.email && (
                  <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-destructive">
                    {errors.email}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="message" className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  What are you building?
                </label>
                <textarea
                  id="message"
                  rows={3}
                  value={form.message}
                  onChange={update("message")}
                  maxLength={2000}
                  className="mt-2 w-full resize-none border-b border-border bg-transparent py-2 font-serif text-xl outline-none transition-colors focus:border-lime"
                  placeholder="A copilot for…"
                />
                {errors.message && (
                  <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-destructive">
                    {errors.message}
                  </p>
                )}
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
