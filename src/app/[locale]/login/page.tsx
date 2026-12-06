import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { LoginForm } from "@/components/login-form";
import { isConfigured } from "@/lib/db";
import { dicts, isLocale } from "@/lib/i18n";

/** A full-screen, two-sided sign-in: the brand on one side, a calm form on the other. Stacks on phones. */
export default async function Page({ params, searchParams }: {
  params: Promise<{ locale: string }>; searchParams: Promise<{ e?: string }>;
}) {
  const { locale } = await params;
  const { e } = await searchParams;
  if (!isLocale(locale)) notFound();
  const t = dicts[locale];
  const other = locale === "ar" ? "en" : "ar";
  const features: [IconName, string, string][] = [
    ["book", t.featLearnTitle, t.featLearn], ["badge", t.featAssessTitle, t.featAssess], ["award", t.featCertTitle, t.featCert],
  ];
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[1.1fr_1fr]">
      {/* Brand side */}
      <aside className="hero relative isolate flex min-h-72 flex-col justify-between overflow-hidden rounded-none! p-6 sm:p-10 lg:min-h-dvh lg:p-14">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mark-3d.jpg" alt="" className="pointer-events-none absolute -end-16 top-1/2 -z-10 w-[38rem] max-w-none -translate-y-1/2 opacity-60 mix-blend-lighten lg:w-[46rem]" />
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-navy via-navy/40 to-transparent" />
        <div className="flex items-center justify-between">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={locale === "ar" ? "/brand/arabic-white.png" : "/brand/latin-white.png"} alt={t.app} className="h-10 w-auto" />
          <Link href={`/${other}/login`} lang={other} className="glass inline-flex min-h-11 items-center gap-2 px-4 text-sm font-semibold text-white lg:hidden">
            <Icon name="globe" className="size-[18px]" />{other === "ar" ? "العربية" : "English"}
          </Link>
        </div>
        <div className="space-y-6 pt-10 lg:pt-0">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-white/90 backdrop-blur">
            <span className="size-2 rounded-full bg-camel" />{t.academy}
          </p>
          <h1 className="focus-in max-w-xl text-4xl leading-tight font-bold text-white sm:text-5xl lg:text-6xl">{t.brandHeadline}</h1>
          <p className="max-w-md text-lg text-white/75">{t.loginLead}</p>
          <ul className="hidden max-w-md gap-3 lg:grid">
            {features.map(([icon, title, text], i) => (
              <li key={title} className="glass rise flex items-start gap-4 p-4" style={{ ["--i" as string]: i + 2 }}>
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15 text-white"><Icon name={icon} /></span>
                <span><span className="block font-bold text-white">{title}</span><span className="text-sm text-white/70">{text}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <div className="hidden items-center gap-3 text-sm text-white/60 lg:flex">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/roundel-white.png" alt="" className="size-12 opacity-80" />{t.app}
        </div>
      </aside>

      {/* Form side */}
      <main className="relative flex flex-col px-6 py-10 sm:px-12 lg:px-16">
        <div className="hidden justify-end lg:flex">
          <Link href={`/${other}/login`} lang={other} className="btn-soft gap-2 text-sm"><Icon name="globe" className="size-[18px]" />{other === "ar" ? "العربية" : "English"}</Link>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 py-6">
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mark.png" alt="" className="pop h-12 w-auto" />
            <h2 className="text-3xl font-bold sm:text-4xl">{t.welcomeBack}</h2>
            <p className="text-slate-600">{t.loginHint}</p>
          </div>
          {isConfigured
            ? <LoginForm locale={locale} initialError={e ? (e === "unlinked" ? t.notLinked : t.loginError) : undefined} />
            : <p className="rounded-2xl bg-milk p-4 text-slate-600">{t.notConfigured}</p>}
        </div>
        <p className="text-center text-xs text-slate-400">{t.loginFooter}</p>
      </main>
    </div>
  );
}
