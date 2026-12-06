"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { requestPasswordLink, signIn, type State } from "@/lib/actions";
import { dicts, type Locale } from "@/lib/i18n";
import { Icon } from "./icons";

const Spinner = ({ light }: { light?: boolean }) =>
  <span className={`size-5 animate-spin rounded-full border-2 border-t-transparent ${light ? "border-white" : "border-navy"}`} />;

/** Email + password sign-in, with a "first time / forgot password" path that emails a one-time link to invited addresses only. */
export function LoginForm({ locale, initialError }: { locale: Locale; initialError?: string }) {
  const t = dicts[locale];
  const tr = (k?: string) => (k ? ((t as Record<string, string>)[k] ?? t.failed) : undefined);
  const [login, runLogin, loggingIn] = useActionState<State, FormData>(signIn, {});
  const [link, runLink, linking] = useActionState<State, FormData>(requestPasswordLink, {});
  const [mode, setMode] = useState<"password" | "link" | "sent">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [wait, setWait] = useState(0);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (link.ok) { setMode("sent"); setWait(45); } }, [link]);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const form = (extra: Record<string, string> = {}) => {
    const f = new FormData(); f.set("locale", locale); f.set("email", email);
    for (const [k, v] of Object.entries(extra)) f.set(k, v);
    return f;
  };
  const sendLink = () => startTransition(() => runLink(form()));
  const switchTo = (m: "password" | "link") => { setMode(m); setTimeout(() => emailRef.current?.focus(), 50); };

  if (mode === "sent") {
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
          <p className="text-slate-600">{t.linkSentIfInvited}</p>
          <p className="font-bold text-navy" dir="ltr">{email}</p>
        </div>
        <p className="mx-auto max-w-sm rounded-2xl bg-milk px-4 py-3 text-sm text-slate-600">{t.linkHint}</p>
        <div className="flex flex-col items-center gap-3">
          <button type="button" onClick={sendLink} disabled={wait > 0 || linking} className="btn-soft gap-2 disabled:opacity-60">
            {linking ? <Spinner /> : <Icon name="mail" className="size-4" />}
            {wait > 0 ? <>{t.resendIn} <bdi className="tabular">{wait}</bdi></> : t.resend}
          </button>
          <button type="button" onClick={() => switchTo("password")} className="text-sm font-semibold text-corn hover:underline">{t.backToLogin}</button>
        </div>
      </div>
    );
  }

  const isLink = mode === "link";
  const error = isLink ? tr(link.error) : tr(login.error) ?? initialError;
  const pending = isLink ? linking : loggingIn;
  const inputCls = "field min-h-14! pl-12! text-left text-lg placeholder:text-slate-300";

  return (
    <form key={mode} className="page-in space-y-5" onSubmit={(e) => {
      e.preventDefault();
      if (isLink) sendLink(); else startTransition(() => runLogin(form({ password })));
    }}>
      {isLink && (
        <div className="space-y-1">
          <h3 className="text-xl font-bold">{t.firstTimeTitle}</h3>
          <p className="text-sm text-slate-600">{t.firstTimeLead}</p>
        </div>
      )}
      <label className="block space-y-2">
        <span className="text-sm font-semibold">{t.email}</span>
        <span className="group relative block">
          <Icon name="mail" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate-400 transition group-focus-within:text-corn" />
          <input ref={emailRef} type="email" name="email" required autoComplete="username" inputMode="email" dir="ltr" value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" className={inputCls} />
        </span>
      </label>
      {!isLink && (
        <label className="block space-y-2">
          <span className="flex items-center justify-between text-sm font-semibold">
            {t.password}
            <button type="button" onClick={() => switchTo("link")} className="font-semibold text-corn hover:underline">{t.forgotPassword}</button>
          </span>
          <span className="group relative block">
            <Icon name="lock" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate-400 transition group-focus-within:text-corn" />
            <input type={show ? "text" : "password"} name="password" required autoComplete="current-password" dir="ltr" value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className={`${inputCls} pr-12!`} />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t.hidePassword : t.showPassword} aria-pressed={show}
              className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-xl text-slate-400 hover:bg-milk hover:text-navy">
              <Icon name={show ? "eyeOff" : "eye"} className="size-5" />
            </button>
          </span>
        </label>
      )}
      {error && (
        <p key={error + (isLink ? link : login).error} className="shake flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800" role="alert">
          <Icon name="alert" className="mt-0.5 size-5 shrink-0" />{error}
        </p>
      )}
      <button className="btn min-h-14! w-full gap-2 text-lg" disabled={pending} aria-busy={pending}>
        {pending && <Spinner light />}
        {pending ? (isLink ? t.sending : t.signingIn) : (isLink ? t.sendSetLink : t.signInBtn)}
        {!pending && <Icon name="arrow" flip className="size-5" />}
      </button>
      {isLink && (
        <button type="button" onClick={() => switchTo("password")} className="block w-full text-center text-sm font-semibold text-corn hover:underline">{t.backToLogin}</button>
      )}
      <div className="flex items-start gap-3 rounded-2xl border border-line bg-milk/60 p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-royal shadow-sm"><Icon name="shield" className="size-5" /></span>
        <p className="text-sm text-slate-600"><span className="block font-bold text-navy">{t.inviteOnlyTitle}</span>{t.inviteOnly}</p>
      </div>
    </form>
  );
}
