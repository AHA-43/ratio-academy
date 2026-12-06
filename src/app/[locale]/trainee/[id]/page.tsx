import Link from "next/link";
import { notFound } from "next/navigation";
import { DraftNotice, EnrollmentCard, Shell } from "@/components/ui";
import { Radar } from "@/components/viz";
import { pick } from "@/lib/i18n";
import { domainScores } from "@/lib/readiness";
import { loadEnrollments, requireUser } from "@/lib/session";
import type { Assessment, Certificate, Employee, FieldResult, Item } from "@/lib/types";
import { ActionForm } from "@/components/forms";
import { Icon } from "@/components/icons";
import { issueCertificate, revokeCertificate } from "@/lib/actions";

export default async function Page({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const p = await params;
  const { db, me, locale, t } = await requireUser(p.locale, ["supervisor", "admin"]);
  const { list, settings } = await loadEnrollments(db);
  const e = list.find((x) => x.id === p.id);
  if (!e) notFound();
  const [[cert], assessments, results, employees, ...itemSets] = await Promise.all([
    db.select<Certificate>("certificates", { enrollment_id: e.id }),
    db.select<Assessment>("field_assessments", { enrollment_id: e.id }), db.select<FieldResult>("field_results"),
    db.select<Employee>("employees"), ...e.checklists.map((c) => db.select<Item>("checklist_items", { checklist_id: c.id })),
  ]);
  // Latest assessment per checklist drives the radar.
  const latest = e.checklists.flatMap((c) => assessments.filter((a) => a.checklist_id === c.id)
    .sort((a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at)).slice(0, 1));
  const radar = domainScores(itemSets.flat(), results.filter((r) => latest.some((a) => a.id === r.assessment_id)));
  const hasRadar = Object.values(radar).some((v) => v !== null);
  const when = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" }).format(new Date(iso));
  const history = [
    ...e.attempts.map((a) => ({ at: a.submitted_at, kind: t.theory, score: a.score, who: null as string | null, title: e.tests.find((x) => x.id === a.test_id) })),
    ...assessments.map((a) => ({ at: a.submitted_at, kind: t.field, score: a.field_score, who: employees.find((x) => x.id === a.assessor_id)?.full_name_ar ?? null, title: e.checklists.find((x) => x.id === a.checklist_id) })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return (
    <Shell locale={locale} me={me}>
      <Link href={`/${locale}/team`} className="hover:underline">{t.back}</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{pick(locale, e.employee.full_name_ar, e.employee.full_name_en)}</h1>
        <Link href={`/${locale}/people/${e.employee_id}`} className="btn-soft ms-auto gap-2"><Icon name="person" className="size-[18px]" />{t.profile} · {t.goals}</Link>
      </div>
      <DraftNotice settings={settings} t={t} />
      <EnrollmentCard e={e} settings={settings} locale={locale} mode="assess" />
      <section className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-3">
          <h2 className="text-xl font-bold">{t.radarTitle}</h2>
          {hasRadar ? <>
            <Radar values={radar} />
            <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
              {Object.entries(radar).map(([k, v]) => <li key={k} className="flex justify-between border-b border-line py-1"><span>{t.domain} {k}</span><bdi className="font-bold">{v === null ? "—" : `${v}%`}</bdi></li>)}
            </ul>
          </> : <p className="text-slate-600">{t.radarEmpty}</p>}
        </div>
        <div className="card space-y-3">
          <h2 className="text-xl font-bold">{t.history}</h2>
          {history.length ? (
            <ol className="relative space-y-4 border-s-2 border-line ps-5">
              {history.map((h, i) => (
                <li key={i} className="relative">
                  <span className="absolute -start-[27px] top-1 size-3 rounded-full bg-corn ring-4 ring-white" />
                  <p className="font-semibold">{h.kind} · <bdi>{h.score}%</bdi></p>
                  <p className="text-sm text-slate-600">{h.title ? pick(locale, h.title.title_ar, h.title.title_en) : ""}{h.who ? ` · ${t.assessor}: ${h.who}` : ""}</p>
                  <p className="text-xs text-slate-500"><bdi>{when(h.at)}</bdi></p>
                </li>
              ))}
            </ol>
          ) : <p className="text-slate-600">{t.noHistory}</p>}
        </div>
      </section>
      {me.role === "admin" && (
        <section className="card space-y-4">
          <h2 className="flex items-center gap-2 text-xl font-bold"><Icon name="award" className="text-camel" />{t.certificate}</h2>
          {cert ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className={`badge ${cert.revoked_at ? "bg-red-100 text-red-800" : "bg-green-100 text-royal"}`}>{cert.revoked_at ? t.revoked : t.issued}</span>
                <span className="text-sm text-slate-600">{t.certificateCode}: <bdi className="font-mono font-bold">{cert.code}</bdi></span>
                <Link href={`/${locale}/certificate/${cert.id}`} className="btn-soft ms-auto">{t.viewCertificate}</Link>
              </div>
              {me.can_approve && !cert.revoked_at && (
                <details><summary className="cursor-pointer text-sm font-semibold text-red-800">{t.revoke}</summary>
                  <div className="pt-3"><ActionForm action={revokeCertificate} locale={locale} submit={t.revoke}>
                    <input type="hidden" name="certificate" value={cert.id} />
                    <label className="block space-y-1"><span>{t.revokeReason}</span><input name="reason" className="field" required maxLength={300} /></label>
                  </ActionForm></div>
                </details>
              )}
            </div>
          ) : settings.criteria_status !== "approved" ? <p className="text-slate-600">{t.certNeedsCriteria}</p>
            : e.readiness !== "fully" ? <p className="text-slate-600">{t.certNeedsReady}</p>
            : !me.can_approve ? <p className="text-slate-600">{t.certNeedsApprover}</p>
            : (
              <ActionForm action={issueCertificate} locale={locale} submit={t.issueCertificate} okText={t.issued}>
                <input type="hidden" name="enrollment" value={e.id} />
              </ActionForm>
            )}
        </section>
      )}
    </Shell>
  );
}
