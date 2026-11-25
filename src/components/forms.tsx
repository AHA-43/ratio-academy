"use client";
import { startTransition, useActionState, type ReactNode } from "react";
import type { State } from "@/lib/actions";
import { dicts, type Locale } from "@/lib/i18n";

/** A form bound to a server action that shows its result. */
export function ActionForm({ action, locale, submit, okText, children }: {
  action: (s: State, f: FormData) => Promise<State>; locale: Locale; submit: string; okText?: string; children: ReactNode;
}) {
  const [state, run, pending] = useActionState(action, {});
  const t = dicts[locale];
  return (
    // onSubmit instead of `action`, which would clear the answers after a failed submit.
    <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => run(f)); }} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      {children}
      <div aria-live="polite" className="space-y-2">
        {state.ok && <p className="text-royal font-semibold">{okText} {state.count}</p>}
        {state.error && <p className="font-semibold text-red-700">{state.error === "answerAll" ? t.answerAll : t.failed}</p>}
        {state.errors && (
          <ul className="list-disc ps-5 text-red-700">
            {state.errors.map((e, i) => <li key={i}>{t.row} {e.row}: <bdi>{e.message}</bdi></li>)}
          </ul>
        )}
      </div>
      <button className="btn" disabled={pending}>{submit}</button>
    </form>
  );
}
