import Link from "next/link";
import { notFound } from "next/navigation";
import { DraftNotice, EnrollmentCard, Shell } from "@/components/ui";
import { pick } from "@/lib/i18n";
import { loadEnrollments, requireUser } from "@/lib/session";

export default async function Page({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const p = await params;
  const { db, me, locale, t } = await requireUser(p.locale, ["supervisor", "admin"]);
  const { list, settings } = await loadEnrollments(db);
  const e = list.find((x) => x.id === p.id);
  if (!e) notFound();
  return (
    <Shell locale={locale} me={me}>
      <Link href={`/${locale}/team`} className="hover:underline">{t.back}</Link>
      <h1 className="text-2xl font-bold">{pick(locale, e.employee.full_name_ar, e.employee.full_name_en)}</h1>
      <DraftNotice settings={settings} t={t} />
      <EnrollmentCard e={e} settings={settings} locale={locale} mode="assess" />
    </Shell>
  );
}
