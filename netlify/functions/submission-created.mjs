// Emails each verified Ask request to info@logrthm.ai through Resend
// (https://resend.com/docs/api-reference/emails/send-email). Netlify runs a
// function named after the event when a form submission is verified; every
// request also stays in Netlify → Forms → ask, so nothing is lost if a send fails.
//
// Netlify environment variables (never in the repo):
//   RESEND_API_KEY  required, a Resend API key with sending access
//   ASK_FROM        optional, the sender; defaults to ask@logrthm.ai, which
//                   needs logrthm.ai verified in Resend

const TO = "info@logrthm.ai";
const FROM = "logrthm.ai <ask@logrthm.ai>";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** One line, no control characters, at most n characters. */
const line = (v, n) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, n);

export function emailFor(payload) {
  const d = payload?.data ?? {};
  const name = line(d.name, 120);
  const email = line(d.email, 254);
  const budget = line(d.budget, 120);
  const need = String(d.need ?? "").trim().slice(0, 10000);
  const text = [
    `Name: ${name || "(none)"}`,
    `Email: ${email || "(none)"}`,
    `Rough budget: ${budget || "(none)"}`,
    "",
    "What they need:",
    need || "(none)",
    "",
    `Sent from ${line(d.referrer, 300) || "logrthm.ai"}${payload?.created_at ? ` at ${line(payload.created_at, 40)}` : ""}.`,
  ].join("\n");
  return {
    from: process.env.ASK_FROM || FROM,
    to: [TO],
    subject: `Ask for an app: ${name || "no name"}`,
    text,
    ...(EMAIL.test(email) ? { reply_to: email } : {}),
  };
}

export default async (req) => {
  const { payload } = await req.json();
  if (payload?.form_name && payload.form_name !== "ask") return new Response("not the ask form");
  if (line(payload?.data?.["bot-field"], 10)) return new Response("skipped");

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("ask: RESEND_API_KEY is not set; the request is only in Netlify Forms");
    return new Response("no key", { status: 500 });
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      // A retried event doesn't send twice (Resend keeps the key for 24 hours).
      ...(payload?.id ? { "Idempotency-Key": `ask-${line(payload.id, 200)}` } : {}),
    },
    body: JSON.stringify(emailFor(payload)),
  });
  if (!res.ok) {
    console.error(`ask: Resend answered ${res.status}: ${(await res.text()).slice(0, 500)}`);
    return new Response("send failed", { status: 502 });
  }
  return new Response("sent");
};
