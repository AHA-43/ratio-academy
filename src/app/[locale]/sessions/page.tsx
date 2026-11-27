import Link from "next/link";
import { ActionForm } from "@/components/forms";
import { Icon } from "@/components/icons";
import { Shell } from "@/components/ui";
import { createSession } from "@/lib/actions";
import { pick } from "@/lib/i18n";
import { dayKey, SessionCard, TZ } from "@/components/session-card";
import { requireUser } from "@/lib/session";
import type { Attendee, Branch, Course, TrainingSession } from "@/lib/types";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { db, me, locale, t } = await requireUser((await params).locale);
  const [sessions, attendees, courses, branches] = await Promise.all([
    db.select<TrainingSession>("training_sessions"), db.select<Attendee>("session_attendees"), db.select<Course>("courses"), db.select<Branch>("branches")]);
  const now = Date.now();
  const upcoming = sessions.filter((s) => Date.parse(s.ends_at) >= now).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const past = sessions.filter((s) => Date.parse(s.ends_at) < now).sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at));
  const status = (a?: Attendee) => a && { ...a, status: t[a.status] as Attendee["status"] };
  const groups = upcoming.reduce<Record<string, TrainingSession[]>>((m, s) => ((m[dayKey(s.starts_at)] ??= []).push(s), m), {});
  const today = dayKey(new Date().toISOString()), tomorrow = dayKey(new Date(now + 86_400_000).toISOString());
  const dayLabel = (k: string) => k === today ? t.today2 : k === tomorrow ? t.tomorrow
    : new Intl.DateTimeFormat(locale, { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(new Date(`${k}T12:00:00+03:00`));
  const card = (s: TrainingSession) => <SessionCard key={s.id} s={s} locale={locale} attendees={attendees} courses={courses} branches={branches}
    mine={status(attendees.find((a) => a.session_id === s.id && a.employee_id === me.id))} />;

  return (
    <Shell locale={locale} me={me}>
      <header className="flex flex-wrap items-end gap-4">
        <div className="space-y-1"><p className="text-sm font-semibold text-corn">{t.sessions}</p><h1 className="text-3xl font-bold">{t.sessions}</h1><p className="text-slate-600">{t.sessionsLead}</p></div>
      </header>

      {me.role !== "trainee" && (
        <details className="card group">
          <summary className="flex cursor-pointer list-none items-center gap-3 font-bold"><span className="grid size-9 place-items-center rounded-xl bg-navy text-white"><Icon name="plus" /></span>{t.newSession}</summary>
          <div className="pt-5">
            <ActionForm action={createSession} locale={locale} submit={t.create}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1"><span>{t.titleAr}</span><input name="title_ar" className="field" required /></label>
                <label className="space-y-1"><span>{t.titleEn}</span><input name="title_en" className="field" dir="ltr" /></label>
                <label className="space-y-1"><span>{t.startsAt}</span><input name="starts" type="datetime-local" className="field" required /></label>
                <label className="space-y-1"><span>{t.endsAt}</span><input name="ends" type="datetime-local" className="field" required /></label>
                <label className="space-y-1"><span>{t.relatedCourse}</span>
                  <select name="course" className="field"><option value="">{t.none}</option>{courses.filter((c) => c.is_published).map((c) => <option key={c.id} value={c.id}>{pick(locale, c.title_ar, c.title_en)}</option>)}</select></label>
                <label className="space-y-1"><span>{t.branch}</span>
                  {me.role === "admin" ? (
                    <select name="branch" className="field"><option value="">{t.none}</option>{branches.map((b) => <option key={b.id} value={b.id}>{pick(locale, b.name_ar, b.name_en)}</option>)}</select>
                  ) : (<><input type="hidden" name="branch" value={me.branch_id} /><input className="field" disabled value={pick(locale, branches.find((b) => b.id === me.branch_id)?.name_ar ?? "", branches.find((b) => b.id === me.branch_id)?.name_en ?? null)} /></>)}
                </label>
                <label className="space-y-1"><span>{t.location}</span><input name="location" className="field" /></label>
                <label className="space-y-1"><span>{t.capacity}</span><input name="capacity" type="number" min={1} className="field" /></label>
              </div>
            </ActionForm>
          </div>
        </details>
      )}

      <section className="space-y-5" aria-label={t.upcoming}>
        <h2 className="text-xl font-bold">{t.upcoming}</h2>
        {Object.keys(groups).length ? Object.entries(groups).map(([k, list]) => (
          <div key={k} className="space-y-3">
            <p className="sticky top-16 z-10 inline-block rounded-full bg-milk/90 px-3 py-1 text-sm font-bold backdrop-blur">{dayLabel(k)}</p>
            <ul className="space-y-3">{list.map((s) => <li key={s.id}>{card(s)}</li>)}</ul>
          </div>
        )) : (
          <div className="card flex flex-col items-center gap-3 py-12 text-center"><span className="grid size-16 place-items-center rounded-3xl bg-milk"><Icon name="calendar" className="size-8" /></span><p className="text-slate-600">{t.noSessions}</p></div>
        )}
      </section>
      {past.length > 0 && (
        <section className="space-y-3" aria-label={t.past}>
          <h2 className="text-xl font-bold text-slate-500">{t.past}</h2>
          <ul className="space-y-3 opacity-80">{past.slice(0, 20).map((s) => <li key={s.id}>{card(s)}</li>)}</ul>
        </section>
      )}
    </Shell>
  );
}
