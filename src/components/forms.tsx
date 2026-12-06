"use client";
import { startTransition, useActionState, useEffect, useState, type ReactNode } from "react";
import { Icon } from "./icons";
import type { State } from "@/lib/actions";
import { dicts, type Locale } from "@/lib/i18n";

/** A form bound to a server action that shows its result. */
export function ActionForm({ action, locale, submit, okText, children, bar }: {
  action: (s: State, f: FormData) => Promise<State>; locale: Locale; submit: string; okText?: string; children: ReactNode;
  /** Replaces the default submit button, e.g. a sticky progress bar with its own button. */
  bar?: ReactNode;
}) {
  const [state, run, pending] = useActionState(action, {});
  const t = dicts[locale];
  // A short toast for every success; the inline line stays for screen readers.
  const [toast, setToast] = useState(0);
  const [errs, setErrs] = useState(0);
  useEffect(() => { if (state.ok) setToast((n) => n + 1); if (state.error || state.errors) setErrs((n) => n + 1); }, [state]);
  return (
    // onSubmit instead of `action`, which would clear the answers after a failed submit.
    <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => run(f)); }} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      {children}
      <div aria-live="polite" className="space-y-2">
        {state.ok && <p className="flex items-center gap-2 font-semibold text-royal"><Icon name="check" className="size-5" />{okText} {state.count}</p>}
        {state.error && <p key={errs} className="shake flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 font-semibold text-red-700" role="alert"><Icon name="alert" className="size-5 shrink-0" />{(t as Record<string, string>)[state.error] ?? t.failed}</p>}
        {state.errors && (
          <ul className="list-disc ps-5 text-red-700">
            {state.errors.map((e, i) => <li key={i}>{t.row} {e.row}: <bdi>{e.message}</bdi></li>)}
          </ul>
        )}
      </div>
      {bar ?? (
        <button className="btn gap-2" disabled={pending} aria-busy={pending}>
          {pending ? <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Icon name="check" className="size-[18px]" />}{submit}
        </button>
      )}
      {toast > 0 && (
        <div key={toast} className="toast pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 lg:bottom-8" aria-hidden>
          <span className="flex items-center gap-3 rounded-2xl bg-navy px-5 py-3 font-semibold text-white shadow-2xl">
            <span className="pop grid size-7 place-items-center rounded-full bg-royal"><Icon name="check" className="draw-check size-4" /></span>{okText ?? t.saved} {state.count}
          </span>
        </div>
      )}
    </form>
  );
}
