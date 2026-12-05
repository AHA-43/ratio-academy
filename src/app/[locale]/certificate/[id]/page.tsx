import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { PrintButton } from "@/components/print-button";
import { Confetti } from "@/components/quiz";
import { pick } from "@/lib/i18n";
import { loadEnrollments, requireUser } from "@/lib/session";
import type { Certificate } from "@/lib/types";

export default async function Page({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const p = await params;
  const { db, locale, t } = await requireUser(p.locale);
  const [c] = await db.select<Certificate>("certificates", { id: p.id });
  if (!c) notFound();
  const { list } = await loadEnrollments(db, { id: c.enrollment_id });
  const e = list[0];
  if (!e) notFound();
  const h = await headers();
  const verifyUrl = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}/${locale}/verify?code=${c.code}`;
  const date = new Intl.DateTimeFormat(locale, { timeZone: "Asia/Riyadh", dateStyle: "long" }).format(new Date(c.issued_at));
  const name = pick(locale, e.employee.full_name_ar, e.employee.full_name_en);

  return (
    <main className="min-h-dvh bg-milk px-4 py-6 print:bg-white print:p-0">
      {!c.revoked_at && <span className="print:hidden"><Confetti storageKey={`cert-${c.id}`} /></span>}
      <div className="mx-auto mb-5 flex max-w-4xl flex-wrap items-center gap-3 print:hidden">
        <Link href={`/${locale}`} className="btn-soft gap-2"><Icon name="arrow" flip className="size-4 rotate-180" />{t.back}</Link>
        <div className="ms-auto"><PrintButton label={t.printCert} /></div>
      </div>
      <article className="tilt relative mx-auto max-w-4xl overflow-hidden rounded-[2rem] bg-white shadow-2xl sm:aspect-[1.414] print:aspect-[1.414] print:rounded-none print:shadow-none">
        <div className="absolute inset-3 rounded-[1.6rem] border-2 border-navy sm:inset-5" />
        <div className="absolute inset-5 rounded-[1.3rem] border border-navy/30 sm:inset-8" />
        <div className="absolute inset-0 opacity-[0.035]" style={{ background: "url(/brand/mark.png) 0 0 / 56px repeat" }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mark.png" alt="" className="absolute -bottom-16 -start-16 w-72 opacity-[0.06]" />
        <div className="relative flex h-full flex-col items-center justify-center gap-3 px-[10%] py-14 text-center sm:gap-[2.5%] sm:py-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={locale === "ar" ? "/brand/arabic.png" : "/brand/latin.png"} alt="Ratio" className="h-9 w-auto sm:h-[8%]" />
          <p className="text-[clamp(0.7rem,1.6vw,1rem)] font-semibold tracking-[0.3em] text-camel uppercase">{t.app}</p>
          <h1 className="text-[clamp(1.6rem,5vw,3.2rem)] font-bold leading-tight">{t.certTitle}</h1>
          <p className="text-[clamp(0.8rem,1.8vw,1.15rem)] text-slate-600">{t.certBody}</p>
          <p className="border-b-2 border-camel px-6 pb-1 text-[clamp(1.4rem,4.4vw,2.8rem)] font-bold text-navy">{name}</p>
          <p className="text-[clamp(0.8rem,1.8vw,1.15rem)] text-slate-600">{t.certCompleted} <span className="font-bold text-navy">{pick(locale, e.stage.name_ar, e.stage.name_en)}</span></p>
          {c.revoked_at && <p className="rounded-full bg-red-100 px-4 py-1 font-bold text-red-800">{t.certRevoked}</p>}
          <div className="mt-[2%] grid w-full grid-cols-3 items-end gap-4 text-[clamp(0.6rem,1.3vw,0.85rem)]">
            <div className="text-start"><p className="text-slate-500">{t.certIssuedOn}</p><p className="font-bold">{date}</p></div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/roundel.png" alt="" className="mx-auto size-[clamp(3.5rem,11vw,6.5rem)]" />
            <div className="text-end"><p className="text-slate-500">{t.certificateCode}</p><p className="font-mono font-bold tracking-wider"><bdi dir="ltr">{c.code}</bdi></p></div>
          </div>
          <p className="max-w-full text-[clamp(0.55rem,1.1vw,0.75rem)] break-all text-slate-500" dir="ltr">{verifyUrl}</p>
        </div>
      </article>
    </main>
  );
}
