import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/forms";
import { Goals } from "@/components/goals";
import { Icon } from "@/components/icons";
import { ReadinessBadge, Shell } from "@/components/ui";
import { enrollEmployee } from "@/lib/actions";
import { pick } from "@/lib/i18n";
import { loadEnrollments, requireUser } from "@/lib/session";
import type { Attendee, Branch, Certificate, Employee, Goal, Progress, Region, Stage } from "@/lib/types";

/** One person: enrolments, development plan, learning and attendance. Admins and the supervisors who can see them. */
export default async function Page({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const p = await params;
  const { db, me, locale, t } = await requireUser(p.locale, ["supervisor", "admin"]);
  const [[e], branches, regions, stages, goals, progress, attendance, certs] = await Promise.all([
    db.select<Employee>("employees", { id: p.id }), db.select<Branch>("branches"), db.select<Region>("regions"), db.select<Stage>("stages"),
    db.select<Goal>("development_goals", { employee_id: p.id }), db.select<Progress>("lesson_progress", { employee_id: p.id }),
    db.select<Attendee>("session_attendees", { employee_id: p.id }), db.select<Certificate>("certificates")]);
  if (!e) notFound();
  const { list, settings } = await loadEnrollments(db, { employee_id: e.id });
  const branch = branches.find((b) => b.id === e.branch_id), region = regions.find((r) => r.id === branch?.region_id);
  const name = pick(locale, e.full_name_ar, e.full_name_en);
  const enrolled = new Set(list.map((x) => x.stage_code));
  const stats = [[t.lessonsCompleted, progress.length, "book"], [t.sessionsAttended, attendance.filter((a) => a.status === "attended").length, "calendar"],
    [t.certificates, certs.filter((c) => list.some((x) => x.id === c.enrollment_id) && !c.revoked_at).length, "award"]] as const;
  return (
    <Shell locale={locale} me={me}>
      <Link href={`/${locale}/${me.role === "admin" ? "people" : "team"}`} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-navy"><Icon name="arrow" flip className="size-4 rotate-180" />{me.role === "admin" ? t.people : t.team}</Link>
      <header className="hero flex flex-wrap items-center gap-5">
        <span className="grid size-20 place-items-center rounded-3xl bg-white/15 text-3xl font-bold backdrop-blur" aria-hidden>{name.charAt(0)}</span>
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-3xl font-bold">{name}</h1>
          <p className="text-white/80"><bdi>{e.employee_no}</bdi> · {t[`role_${e.role}`]} · {branch && pick(locale, branch.name_ar, branch.name_en)}{region && ` · ${pick(locale, region.name_ar, region.name_en)}`}</p>
          {e.email && <p className="text-sm text-white/60" dir="ltr">{e.email}</p>}
        </div>
        {!e.is_active && <span className="badge bg-white/20 text-white">{t.inactive}</span>}
      </header>
      <section className="grid gap-4 sm:grid-cols-3">
        {stats.map(([label, n, icon]) => (
          <div key={label} className="card flex items-center gap-4"><span className="grid size-11 place-items-center rounded-2xl bg-milk"><Icon name={icon} /></span>
            <div><p className="text-sm text-slate-600">{label}</p><p className="tabular text-2xl font-bold"><bdi>{n}</bdi></p></div></div>
        ))}
      </section>
      <Goals goals={goals} locale={locale} employeeId={e.id} canManage={e.id !== me.id} isOwner={false} />
      <section className="card space-y-3">
        <h2 className="text-xl font-bold">{t.enrollments}</h2>
        {list.length ? (
          <ul className="divide-y divide-line">
            {list.map((x) => (
              <li key={x.id}><Link href={`/${locale}/trainee/${x.id}`} className="flex flex-wrap items-center gap-3 py-3 hover:opacity-80">
                <span className="font-semibold">{pick(locale, x.stage.name_ar, x.stage.name_en)}</span>
                <span className="text-sm text-slate-500"><bdi>{x.start_date}</bdi></span>
                <span className="ms-auto"><ReadinessBadge value={x.readiness} settings={settings} t={t} /></span>
              </Link></li>
            ))}
          </ul>
        ) : <p className="text-slate-500">{t.noEnrollment}</p>}
        {me.role === "admin" && stages.some((s) => !enrolled.has(s.code)) && (
          <details><summary className="cursor-pointer font-semibold text-corn">+ {t.enroll}</summary>
            <div className="pt-3"><ActionForm action={enrollEmployee} locale={locale} submit={t.enroll} okText={t.saved}>
              <input type="hidden" name="employee" value={e.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1"><span>{t.stage}</span><select name="stage" className="field">{stages.filter((s) => !enrolled.has(s.code)).sort((a, b) => a.sort - b.sort).map((s) => <option key={s.code} value={s.code}>{pick(locale, s.name_ar, s.name_en)}</option>)}</select></label>
                <label className="space-y-1"><span>{t.startDate}</span><input name="start" type="date" className="field" required /></label>
              </div>
            </ActionForm></div>
          </details>
        )}
      </section>
    </Shell>
  );
}
