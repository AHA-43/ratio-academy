"use client";
import { startTransition, useActionState } from "react";
import { recordDecision, type State } from "@/lib/actions";
import { dicts, type Locale } from "@/lib/i18n";

/** Records one approval decision; the pressed button decides which one. */
export function DecisionForm({ locale, type, id, canApprove }: { locale: Locale; type: string; id: string; canApprove: boolean }) {
  const [state, run, pending] = useActionState<State, FormData>(recordDecision, {});
  const t = dicts[locale];
  return (
    <form className="mt-3 flex flex-wrap items-center gap-2" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
      startTransition(() => run(f));
    }}>
      <input type="hidden" name="locale" value={locale} /><input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} />
      <input name="note" className="field min-w-48 flex-1" placeholder={t.noteOpt} aria-label={t.noteOpt} maxLength={300} />
      <button name="decision" value="pending_quality" className="btn-soft" disabled={pending}>{t.sendQuality}</button>
      <button name="decision" value="draft" className="btn-soft" disabled={pending}>{t.backDraft}</button>
      {canApprove && <button name="decision" value="approved" className="btn" disabled={pending}>{t.approve}</button>}
      <span aria-live="polite" className="w-full text-sm font-semibold text-red-700">{state.error && t.failed}</span>
    </form>
  );
}
