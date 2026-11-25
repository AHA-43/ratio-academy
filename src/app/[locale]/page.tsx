import { redirect } from "next/navigation";
import { DraftNotice, EnrollmentCard, Shell } from "@/components/ui";
import { pick } from "@/lib/i18n";
import { loadEnrollments, requireUser } from "@/lib/session";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { db, me, locale, t } = await requireUser((await params).locale);
  if (me.role !== "trainee") redirect(`/${locale}/team`);
  const { list, settings } = await loadEnrollments(db, { employee_id: me.id });
  return (
    <Shell locale={locale} me={me}>
      <h1 className="text-2xl font-bold">{t.hello}{locale === "ar" ? "،" : ","} {pick(locale, me.full_name_ar, me.full_name_en)}</h1>
      <DraftNotice settings={settings} t={t} />
      {list.length ? list.map((e) => <EnrollmentCard key={e.id} e={e} settings={settings} locale={locale} mode="self" />)
        : <p className="card">{t.noEnrollment}</p>}
    </Shell>
  );
}
