import Link from "next/link";
import { DraftNotice, ReadinessBadge, Shell } from "@/components/ui";
import { pick } from "@/lib/i18n";
import { loadEnrollments, requireUser } from "@/lib/session";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { db, me, locale, t } = await requireUser((await params).locale, ["supervisor", "admin"]);
  const { list, settings } = await loadEnrollments(db);
  return (
    <Shell locale={locale} me={me}>
      <h1 className="text-2xl font-bold">{t.team}</h1>
      <DraftNotice settings={settings} t={t} />
      <ul className="space-y-3">
        {list.map((e) => (
          <li key={e.id} className="card flex flex-wrap items-center gap-4">
            <div>
              <p className="font-bold">{pick(locale, e.employee.full_name_ar, e.employee.full_name_en)}</p>
              <p className="text-sm text-slate-600">{pick(locale, e.stage.name_ar, e.stage.name_en)} · {pick(locale, e.branch?.name_ar ?? null, e.branch?.name_en ?? null)}</p>
            </div>
            <div className="ms-auto flex flex-wrap items-center gap-4">
              <ReadinessBadge value={e.readiness} settings={settings} t={t} />
              <Link className="btn-soft" href={`/${locale}/trainee/${e.id}`}>{t.view}</Link>
            </div>
          </li>
        ))}
      </ul>
      {!list.length && <p className="card">{t.empty}</p>}
    </Shell>
  );
}
