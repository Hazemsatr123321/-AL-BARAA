"use client";
import { useRef, useState } from "react";
import { sbRpc, supabaseConfigured } from "@/lib/supabase-public";

type Ui = Record<string, string>;
const field = "mt-1 w-full rounded-lg border border-border bg-surface-card px-3 py-2 text-[14px] text-text-primary focus-visible:shadow-focus focus-visible:outline-none";

/**
 * Real contact form: stores the message in Supabase (`contact_messages`) through the `submit_contact` function, which
 * re-validates everything and rate-limits per sender on the server. Spam protection without a third-party service:
 * a hidden honeypot field, a minimum fill time, input validation here and in SQL, and a rate limit in SQL.
 */
export default function ContactForm({ ui, locale }: { ui: Ui; locale: string }) {
  const started = useRef(Date.now());
  const [state, setState] = useState<"idle" | "sending" | "sent" | "fail" | "invalid">("idle");
  if (!supabaseConfigured()) return <p className="mt-3 text-[13px] text-text-secondary">{ui.contactNotConfigured}</p>;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const name = v("name"), email = v("email"), phone = v("phone"), subject = v("subject"), message = v("message");
    const ok = name.length >= 2 && name.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && subject.length >= 3 && subject.length <= 150 && message.length >= 10 && message.length <= 4000 && (!phone || /^[+\d\s()-]{7,20}$/.test(phone));
    if (!ok) return setState("invalid");
    if (v("website") || Date.now() - started.current < 3000) return setState("sent"); // bots: pretend success, store nothing
    setState("sending");
    const r = await sbRpc<{ ok?: boolean }>("submit_contact", { p_name: name, p_email: email, p_phone: phone || null, p_subject: subject, p_message: message, p_locale: locale });
    setState(r === null ? "fail" : "sent");
  }

  if (state === "sent") return <p role="status" className="mt-3 rounded-lg bg-semantic-success-muted p-3 text-[14px] text-semantic-success-muted-foreground">{ui.contactSent}</p>;
  return (
    <form onSubmit={submit} noValidate className="mt-4 grid max-w-2xl gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-[13px] text-text-secondary">{ui.contactName}<input name="name" required maxLength={100} autoComplete="name" className={field} /></label>
        <label className="text-[13px] text-text-secondary">{ui.contactEmail}<input name="email" type="email" required maxLength={200} autoComplete="email" dir="ltr" className={field} /></label>
        <label className="text-[13px] text-text-secondary">{ui.contactPhone}<input name="phone" type="tel" maxLength={20} autoComplete="tel" dir="ltr" placeholder="+964 7XX XXX XXXX" className={field} /></label>
        <label className="text-[13px] text-text-secondary">{ui.contactSubject}<input name="subject" required maxLength={150} className={field} /></label>
      </div>
      <label className="text-[13px] text-text-secondary">{ui.contactMessage}<textarea name="message" required rows={5} maxLength={4000} className={field} /></label>
      {/* honeypot: hidden from people, filled by bots */}
      <div aria-hidden="true" className="absolute -start-[9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={state === "sending"} className="rounded-lg bg-brand-primary px-4 py-2 text-[14px] font-semibold text-white disabled:opacity-60">{state === "sending" ? ui.contactSending : ui.contactSend}</button>
        <span className="text-[12px] text-text-tertiary">{ui.contactPrivacy}</span>
      </div>
      {state === "invalid" ? <p role="alert" className="text-[13px] text-semantic-error-muted-foreground">{ui.contactInvalid}</p> : null}
      {state === "fail" ? <p role="alert" className="text-[13px] text-semantic-error-muted-foreground">{ui.contactFail}</p> : null}
    </form>
  );
}
