import { notFound } from "next/navigation";
import { ActionForm } from "@/components/forms";
import { Shell } from "@/components/ui";
import { signIn } from "@/lib/actions";
import { isConfigured } from "@/lib/db";
import { dicts, isLocale } from "@/lib/i18n";

export default async function Page({ params, searchParams }: {
  params: Promise<{ locale: string }>; searchParams: Promise<{ e?: string }>;
}) {
  const { locale } = await params;
  const { e } = await searchParams;
  if (!isLocale(locale)) notFound();
  const t = dicts[locale];
  return (
    <Shell locale={locale}>
      <section className="card mx-auto max-w-md space-y-4">
        <h1 className="text-2xl font-bold">{t.login}</h1>
        {e && <p className="text-red-700">{e === "unlinked" ? t.notLinked : t.loginError}</p>}
        {isConfigured ? (
          <ActionForm action={signIn} locale={locale} submit={t.sendLink} okText={t.linkSent}>
            <label className="block space-y-1"><span>{t.email}</span>
              <input className="field" type="email" name="email" required autoComplete="email" dir="ltr" /></label>
          </ActionForm>
        ) : <p>{t.notConfigured}</p>}
      </section>
    </Shell>
  );
}
