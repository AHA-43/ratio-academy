import { ActionForm } from "@/components/forms";
import { Shell, PageHeader } from "@/components/ui";
import { setPassword } from "@/lib/actions";
import { isDemo } from "@/lib/db";
import { requireUser } from "@/lib/session";

/** Set or change the password. Reached from the one-time emailed link on first sign-in, or from the sidebar. */
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { me, locale, t } = await requireUser((await params).locale);
  return (
    <Shell locale={locale} me={me}>
      <PageHeader icon="lock" tone="royal" title={t.setPasswordTitle} lead={t.setPasswordLead} />
      <section className="card max-w-xl">
        {isDemo ? <p className="text-slate-600">{t.notConfigured}</p> : (
          <ActionForm action={setPassword} locale={locale} submit={t.savePassword} okText={t.passwordSaved}>
            <label className="block space-y-1"><span className="font-semibold">{t.newPassword}</span>
              <input className="field" type="password" name="password" required minLength={8} autoComplete="new-password" dir="ltr" /></label>
            <label className="block space-y-1"><span className="font-semibold">{t.confirmPassword}</span>
              <input className="field" type="password" name="confirm" required minLength={8} autoComplete="new-password" dir="ltr" /></label>
          </ActionForm>
        )}
      </section>
    </Shell>
  );
}
