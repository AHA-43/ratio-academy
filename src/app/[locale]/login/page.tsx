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
      <section className="grid overflow-hidden rounded-3xl border border-line bg-white shadow-[0_24px_60px_-30px_rgb(7_1_79/0.35)] md:grid-cols-2">
        <div className="hero rounded-none! flex min-h-64 flex-col justify-end gap-3 p-8 md:min-h-[28rem]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mark-3d.jpg" alt="" className="pointer-events-none absolute inset-0 -z-10 size-full object-cover opacity-70 mix-blend-lighten" />
          <p className="text-3xl font-bold leading-tight sm:text-4xl">{t.app}</p>
          <p className="max-w-sm text-white/80">{t.loginLead}</p>
        </div>
        <div className="space-y-5 p-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mark.png" alt="" width={56} height={50} className="h-12 w-auto" />
          <h1 className="text-2xl font-bold">{t.login}</h1>
          <p className="text-slate-600">{t.loginHint}</p>
          {e && <p className="text-red-700">{e === "unlinked" ? t.notLinked : t.loginError}</p>}
          {isConfigured ? (
            <ActionForm action={signIn} locale={locale} submit={t.sendLink} okText={t.linkSent}>
              <label className="block space-y-1"><span>{t.email}</span>
                <input className="field" type="email" name="email" required autoComplete="email" dir="ltr" /></label>
            </ActionForm>
          ) : <p>{t.notConfigured}</p>}
        </div>
      </section>
    </Shell>
  );
}
