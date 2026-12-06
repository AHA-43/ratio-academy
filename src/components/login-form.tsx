"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { signIn, type State } from "@/lib/actions";
import { dicts, type Locale } from "@/lib/i18n";
import { Icon } from "./icons";

/** Magic-link sign-in with three clear states: ask for the email, sending, and "check your inbox" with a timed resend. */
export function LoginForm({ locale, initialError }: { locale: Locale; initialError?: string }) {
  const t = dicts[locale];
  const [state, run, pending] = useActionState<State, FormData>(signIn, {});
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  const [shake, setShake] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (state.ok) { setSent(true); setWait(45); }
    if (state.error) setShake((n) => n + 1);
  }, [state]);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);
  const send = () => { const f = new FormData(); f.set("locale", locale); f.set("email", email); startTransition(() => run(f)); };
  const error = state.error ? ((t as Record<string, string>)[state.error] ?? t.failed) : initialError;

  if (sent) {
    return (
      <div className="page-in space-y-6 text-center" role="status">
        <div className="relative mx-auto grid size-24 place-items-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-corn/20 [animation-duration:2.4s]" />
          <span className="pop relative grid size-24 place-items-center rounded-full bg-linear-to-br from-corn to-navy text-white shadow-xl shadow-navy/30">
            <Icon name="mail" className="size-10" />
          </span>
        </div>
        <div className="space-y-2">
          <h2 className="text-3xl font-bold">{t.checkInbox}</h2>
          <p className="text-slate-600">{t.sentTo}</p>
          <p className="font-bold text-navy" dir="ltr">{email}</p>
        </div>
        <p className="mx-auto max-w-sm rounded-2xl bg-milk px-4 py-3 text-sm text-slate-600">{t.linkHint}</p>
        <div className="flex flex-col items-center gap-3">
          <button type="button" onClick={send} disabled={wait > 0 || pending} className="btn-soft gap-2 disabled:opacity-60">
            {pending ? <span className="size-4 animate-spin rounded-full border-2 border-navy border-t-transparent" /> : <Icon name="mail" className="size-4" />}
            {wait > 0 ? <>{t.resendIn} <bdi className="tabular">{wait}</bdi></> : t.resend}
          </button>
          <button type="button" onClick={() => { setSent(false); setTimeout(() => input.current?.focus(), 50); }} className="text-sm font-semibold text-corn hover:underline">{t.useOtherEmail}</button>
        </div>
      </div>
    );
  }

  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <label className="block space-y-2">
        <span className="text-sm font-semibold">{t.email}</span>
        <span className="group relative block">
          <Icon name="mail" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate-400 transition group-focus-within:text-corn" />
          <input ref={input} type="email" name="email" required autoComplete="email" inputMode="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com" className="field min-h-14! pl-12! text-left text-lg placeholder:text-slate-300" />
        </span>
      </label>
      {error && (
        <p key={shake} className="shake flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800" role="alert">
          <Icon name="alert" className="mt-0.5 size-5 shrink-0" />{error}
        </p>
      )}
      <button className="btn min-h-14! w-full gap-2 text-lg" disabled={pending} aria-busy={pending}>
        {pending ? <span className="size-5 animate-spin rounded-full border-2 border-white border-t-transparent" /> : null}
        {pending ? t.sending : t.sendLink}
        {!pending && <Icon name="arrow" flip className="size-5 transition group-hover:translate-x-1" />}
      </button>
      <p className="flex items-center justify-center gap-2 text-sm text-slate-500"><Icon name="shield" className="size-4 text-royal" />{t.noPassword}</p>
    </form>
  );
}
