import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { Shell } from "@/components/ui";
import { publicRpc } from "@/lib/db";
import { dicts, isLocale, pick } from "@/lib/i18n";

type Result = { name_ar: string; name_en: string | null; stage_ar: string; stage_en: string; issued_at: string; revoked: boolean } | null;

/** Public: anyone holding a printed certificate can check its code. Shows only what is printed on it. */
export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ code?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = dicts[locale];
  const code = ((await searchParams).code ?? "").trim().toUpperCase().slice(0, 40);
  const r: Result = code ? await publicRpc<Result>("verify_certificate", { p_code: code }).catch(() => null) : null;
  return (
    <Shell locale={locale}>
      <section className="mx-auto max-w-xl space-y-6">
        <header className="space-y-2 text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-navy text-white"><Icon name="award" className="size-8" /></span>
          <h1 className="text-3xl font-bold">{t.verifyTitle}</h1>
          <p className="text-slate-600">{t.verifyLead}</p>
        </header>
        <form className="card flex flex-wrap gap-3" action="">
          <label className="sr-only" htmlFor="code">{t.certificateCode}</label>
          <input id="code" name="code" defaultValue={code} required dir="ltr" autoComplete="off" spellCheck={false}
            className="field min-w-0 flex-1 font-mono text-lg tracking-widest uppercase" placeholder="XXXXXXXXXXXX" />
          <button className="btn">{t.verify}</button>
        </form>
        {code && (r ? (
          <div className={`card space-y-2 border-2 text-center ${r.revoked ? "border-red-300" : "border-royal/40"}`} role="status">
            <span className={`mx-auto grid size-12 place-items-center rounded-full ${r.revoked ? "bg-red-100 text-red-800" : "bg-green-100 text-royal"}`}><Icon name={r.revoked ? "alert" : "check"} /></span>
            <p className={`text-lg font-bold ${r.revoked ? "text-red-800" : "text-royal"}`}>{r.revoked ? t.certRevoked : t.certValid}</p>
            <p className="text-2xl font-bold">{pick(locale, r.name_ar, r.name_en)}</p>
            <p className="text-slate-600">{t.stage}: {pick(locale, r.stage_ar, r.stage_en)} · {t.certIssuedOn} {new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Asia/Riyadh" }).format(new Date(r.issued_at))}</p>
          </div>
        ) : <p className="card border-2 border-red-200 text-center font-semibold text-red-800" role="status">{t.certInvalid}</p>)}
      </section>
    </Shell>
  );
}
