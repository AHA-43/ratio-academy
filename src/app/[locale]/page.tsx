import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { SessionCard } from "@/components/session-card";
import { ago } from "@/components/shell";
import { DraftNotice, EnrollmentCard, Shell } from "@/components/ui";
import { Ring } from "@/components/viz";
import type { Db } from "@/lib/db";
import { pick, type Dict, type Locale } from "@/lib/i18n";
import { coverOf, loadLearning } from "@/lib/learning";
import { loadEnrollments, requireUser } from "@/lib/session";
import type { Assessment, Attendee, Branch, Certificate, Course, Employee, Goal, Region, TrainingSession } from "@/lib/types";
import { Goals } from "@/components/goals";
import { Confetti } from "@/components/quiz";
import { Achievements } from "@/components/achievements";
import { CountUp } from "@/components/motion";

function greeting(t: Dict) {
  const h = Number(new Intl.DateTimeFormat("en", { timeZone: "Asia/Riyadh", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  return h < 12 ? t.goodMorning : t.goodEvening;
}

function Kpi({ icon, label, value, suffix, sub, tone = "bg-navy" }: { icon: IconName; label: string; value: number; suffix?: string; sub?: string; tone?: string }) {
  return (
    <div className="card spotlight flex items-center gap-4 hover:-translate-y-0.5 hover:shadow-lg">
      <span className={`grid size-12 shrink-0 place-items-center rounded-2xl text-white ${tone}`}><Icon name={icon} className="size-6" /></span>
      <div className="min-w-0"><p className="text-sm text-slate-600">{label}</p><p className="tabular text-3xl font-bold leading-tight"><bdi><CountUp value={value} suffix={suffix} /></bdi></p>
        {sub && <p className="text-xs text-slate-500">{sub}</p>}</div>
    </div>
  );
}

async function sessionsData(db: Db) {
  const [sessions, attendees, courses, branches] = await Promise.all([
    db.select<TrainingSession>("training_sessions"), db.select<Attendee>("session_attendees"), db.select<Course>("courses"), db.select<Branch>("branches")]);
  const upcoming = sessions.filter((s) => Date.parse(s.ends_at) >= Date.now()).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  return { upcoming, attendees, courses, branches };
}

async function Overview({ db, me, locale, t }: { db: Db; me: Employee; locale: Locale; t: Dict }) {
  const [{ list, settings }, ses, certs, assessments, regions] = await Promise.all([
    loadEnrollments(db), sessionsData(db), db.select<Certificate>("certificates"), db.select<Assessment>("field_assessments"), db.select<Region>("regions")]);
  const fully = list.filter((e) => e.readiness === "fully").length;
  const pct = list.length ? Math.round((100 * fully) / list.length) : 0;
  const attention = list.flatMap((e) =>
    e.scores.critical !== null && e.scores.critical < settings.critical_pass ? [{ e, why: t.attentionCritical, tone: "bg-red-100 text-red-800" }]
    : e.day > e.course_days && e.readiness !== "fully" ? [{ e, why: t.attentionEnded, tone: "bg-amber-100 text-amber-900" }] : []).slice(0, 6);
  const byBranch = ses.branches.map((b) => {
    const rows = list.filter((e) => e.employee.branch_id === b.id);
    return { b, region: regions.find((r) => r.id === b.region_id), n: rows.length, fully: rows.filter((e) => e.readiness === "fully").length,
      partially: rows.filter((e) => e.readiness === "partially").length, not: rows.filter((e) => e.readiness === "not").length };
  }).filter((x) => x.n).sort((a, b) => b.fully / b.n - a.fully / a.n).slice(0, 8);
  const name = (id: string) => { const e = list.find((x) => x.id === id)?.employee; return e ? pick(locale, e.full_name_ar, e.full_name_en) : ""; };
  const activity = [
    ...list.flatMap((e) => e.attempts.map((a) => ({ at: a.submitted_at, who: name(e.id), what: t.theory, score: a.score, href: `/trainee/${e.id}` }))),
    ...assessments.map((a) => ({ at: a.submitted_at, who: name(a.enrollment_id), what: t.field, score: a.field_score, href: `/trainee/${a.enrollment_id}` })),
  ].filter((x) => x.who).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 6);
  const avg = (k: "theory" | "field") => { const v = list.map((e) => e.scores[k]).filter((x): x is number => x !== null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };

  return (
    <>
      <header className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <p className="text-sm text-slate-500">{new Intl.DateTimeFormat(locale, { timeZone: "Asia/Riyadh", dateStyle: "full" }).format(new Date())}</p>
          <h1 className="text-3xl font-bold">{greeting(t)}{locale === "ar" ? "، " : ", "}<span className="text-shine">{pick(locale, me.full_name_ar, me.full_name_en).split(" ")[0]}</span></h1>
        </div>
        {me.role === "admin" && <Link href={`/${locale}/reports`} className="btn-soft ms-auto gap-2"><Icon name="chart" className="size-[18px]" />{t.reports}</Link>}
      </header>
      <DraftNotice settings={settings} t={t} />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={t.overview}>
        <Kpi icon="users" label={t.kpiTrainees} value={list.length} />
        <Kpi icon="check" label={t.kpiReady} value={pct} suffix="%" sub={`${fully} / ${list.length}`} tone="bg-royal" />
        <Kpi icon="award" label={t.kpiCerts} value={certs.filter((c) => !c.revoked_at).length} tone="bg-camel" />
        <Kpi icon="calendar" label={t.kpiSessions} value={ses.upcoming.length} tone="bg-corn" />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="card space-y-5">
          <div className="flex flex-wrap items-center gap-4">
            <h2 className="text-xl font-bold">{t.readinessByBranch}</h2>
            <div className="ms-auto flex items-center gap-4">
              {([["theory", t.theory, settings.theory_pass], ["field", t.field, settings.field_pass]] as const).map(([k, label, pass]) => (
                <div key={k} className="flex items-center gap-2"><Ring value={avg(k)} pass={pass} size={48} stroke={6}><span className="text-[11px] font-bold">{avg(k) ?? "—"}</span></Ring><span className="text-xs text-slate-600">{label}<br />{t.average}</span></div>
              ))}
            </div>
          </div>
          {byBranch.length ? (
            <ul className="space-y-4">
              {byBranch.map(({ b, region, n, fully: f, partially: p, not: x }) => (
                <li key={b.id} className="space-y-1.5">
                  <div className="flex items-baseline gap-2 text-sm"><span className="font-semibold">{pick(locale, b.name_ar, b.name_en)}</span>
                    {region && <span className="text-xs text-slate-500">{pick(locale, region.name_ar, region.name_en)}</span>}
                    <bdi className="tabular ms-auto font-bold">{Math.round((100 * f) / n)}%</bdi></div>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-line" role="img" aria-label={`${t.fully} ${f}, ${t.partially} ${p}, ${t.not} ${x}`}>
                    <div className="bg-royal" style={{ width: `${(100 * f) / n}%` }} /><div className="bg-camel" style={{ width: `${(100 * p) / n}%` }} /><div className="bg-danger" style={{ width: `${(100 * x) / n}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-slate-500">{t.empty}</p>}
          <ul className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-sm">
            {([[t.fully, fully, "bg-royal"], [t.partially, list.filter((e) => e.readiness === "partially").length, "bg-camel"], [t.not, list.filter((e) => e.readiness === "not").length, "bg-danger"]] as const).map(([l, n, c]) => (
              <li key={l} className="flex items-center gap-2"><span className={`size-2.5 rounded-full ${c}`} />{l} <bdi className="font-bold">{n}</bdi></li>))}
          </ul>
        </section>

        <section className="card space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-bold"><Icon name="alert" className="text-camel" />{t.needsAttention}</h2>
          {attention.length ? (
            <ul className="divide-y divide-line">
              {attention.map(({ e, why, tone }) => (
                <li key={e.id}><Link href={`/${locale}/trainee/${e.id}`} className="flex items-center gap-3 py-3 hover:opacity-80">
                  <span className="grid size-10 place-items-center rounded-full bg-navy font-bold text-white" aria-hidden>{pick(locale, e.employee.full_name_ar, e.employee.full_name_en).charAt(0)}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{pick(locale, e.employee.full_name_ar, e.employee.full_name_en)}</span>
                    <span className="text-xs text-slate-500">{pick(locale, e.branch?.name_ar ?? null, e.branch?.name_en ?? null)}</span></span>
                  <span className={`badge ${tone}`}>{why}</span>
                </Link></li>
              ))}
            </ul>
          ) : <div className="flex flex-col items-center gap-2 py-8 text-center text-slate-500"><Icon name="check" className="size-8 text-royal" />{t.allGood}</div>}
        </section>
      </div>

      <div className="reveal grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <div className="flex items-center"><h2 className="text-xl font-bold">{t.upcoming}</h2><Link href={`/${locale}/sessions`} className="ms-auto text-sm font-semibold text-corn hover:underline">{t.viewAll}</Link></div>
          {ses.upcoming.length ? <ul className="space-y-3">{ses.upcoming.slice(0, 3).map((s) => <li key={s.id}><SessionCard s={s} locale={locale} attendees={ses.attendees} courses={ses.courses} branches={ses.branches} /></li>)}</ul>
            : <p className="card text-slate-500">{t.noSessions}</p>}
        </section>
        <section className="card space-y-3">
          <h2 className="text-xl font-bold">{t.recentActivity}</h2>
          {activity.length ? (
            <ol className="relative space-y-4 border-s-2 border-line ps-5">
              {activity.map((a, i) => (
                <li key={i} className="relative"><span className="absolute -start-[27px] top-1.5 size-3 rounded-full bg-corn ring-4 ring-white" />
                  <Link href={`/${locale}${a.href}`} className="hover:underline"><span className="font-semibold">{a.who}</span> · {a.what} <bdi className="font-bold">{a.score}%</bdi></Link>
                  <p className="text-xs text-slate-500">{ago(a.at, locale)}</p></li>
              ))}
            </ol>
          ) : <p className="text-slate-500">{t.noHistory}</p>}
        </section>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={`/${locale}/team`} className="btn gap-2"><Icon name="users" className="size-[18px]" />{t.team}</Link>
        <Link href={`/${locale}/team?view=matrix`} className="btn-soft gap-2"><Icon name="grid" className="size-[18px]" />{t.skillsMatrix}</Link>
      </div>
    </>
  );
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { db, me, locale, t } = await requireUser((await params).locale);
  if (me.role !== "trainee") return <Shell locale={locale} me={me}><Overview db={db} me={me} locale={locale} t={t} /></Shell>;

  const [{ list, settings }, learning, ses, certs, goals] = await Promise.all([
    loadEnrollments(db, { employee_id: me.id }), loadLearning(db, me.id, me.role), sessionsData(db), db.select<Certificate>("certificates"),
    db.select<Goal>("development_goals", { employee_id: me.id })]);
  const mine = ses.upcoming.filter((s) => ses.attendees.some((a) => a.session_id === s.id && a.employee_id === me.id));
  const r = learning.resume;
  return (
    <Shell locale={locale} me={me}>
      <header className="space-y-1">
        <p className="text-sm text-slate-500">{new Intl.DateTimeFormat(locale, { timeZone: "Asia/Riyadh", dateStyle: "full" }).format(new Date())}</p>
        <h1 className="text-3xl font-bold">{greeting(t)}{locale === "ar" ? "، " : ", "}<span className="text-shine">{pick(locale, me.full_name_ar, me.full_name_en).split(" ")[0]}</span></h1>
      </header>
      <DraftNotice settings={settings} t={t} />
      {certs.filter((c) => !c.revoked_at).map((c) => (
        <Link key={c.id} href={`/${locale}/certificate/${c.id}`} className="card flex items-center gap-4 border-camel/40 bg-linear-to-l from-amber-50 to-white transition hover:-translate-y-0.5">
          <span className="grid size-12 place-items-center rounded-2xl bg-camel text-white"><Icon name="award" className="size-6" /></span>
          <span className="flex-1"><span className="block font-bold">{t.certTitle}</span><span className="text-sm text-slate-600">{t.viewCertificate}</span></span>
          <Icon name="arrow" flip />
        </Link>
      ))}
      {list.filter((e) => e.readiness === "fully").slice(0, 1).map((e) => <Confetti key={e.id} storageKey={`ready-${e.id}`} />)}
      {list.length ? list.map((e) => <EnrollmentCard key={e.id} e={e} settings={settings} locale={locale} mode="self" />)
        : <p className="card">{t.noEnrollment}</p>}
      <Achievements locale={locale} lessons={learning.doneCount} coursesDone={learning.list.filter((c) => c.lessons.length > 0 && c.pct === 100).length}
        attended={ses.attendees.filter((a) => a.employee_id === me.id && a.status === "attended").length}
        ready={list.some((e) => e.readiness === "fully")} certified={certs.some((c) => !c.revoked_at)} />
      {goals.length > 0 && <Goals goals={goals} locale={locale} employeeId={me.id} canManage={false} isOwner />}
      <div className="reveal grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <div className="flex items-center"><h2 className="text-xl font-bold">{t.continueLearning}</h2><Link href={`/${locale}/learn`} className="ms-auto text-sm font-semibold text-corn hover:underline">{t.library}</Link></div>
          {r?.next ? (
            <Link href={`/${locale}/learn/${r.id}?l=${r.next.id}`} className="group relative flex min-h-36 flex-col justify-end overflow-hidden rounded-3xl p-5 text-white transition hover:-translate-y-0.5" style={{ background: coverOf(r.id) }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/mark-white.png" alt="" className="absolute -top-4 -end-4 w-28 opacity-20 transition group-hover:rotate-6" />
              <p className="text-sm text-white/75">{pick(locale, r.title_ar, r.title_en)} · <bdi>{r.pct}%</bdi></p>
              <p className="text-xl font-bold">{pick(locale, r.next.title_ar, r.next.title_en)}</p>
              <p className="mt-1 text-xs text-white/70"><bdi>{learning.doneCount}</bdi> {t.lessonsDone}</p>
            </Link>
          ) : <p className="card text-slate-500">{learning.list.length ? t.courseDone : t.noCourses}</p>}
        </section>
        <section className="space-y-3">
          <div className="flex items-center"><h2 className="text-xl font-bold">{t.yourSessions}</h2><Link href={`/${locale}/sessions`} className="ms-auto text-sm font-semibold text-corn hover:underline">{t.viewAll}</Link></div>
          {mine.length ? <ul className="space-y-3">{mine.slice(0, 3).map((s) => <li key={s.id}><SessionCard s={s} locale={locale} attendees={ses.attendees} courses={ses.courses} branches={ses.branches} /></li>)}</ul>
            : <p className="card text-slate-500">{t.noSessions}</p>}
        </section>
      </div>
    </Shell>
  );
}
