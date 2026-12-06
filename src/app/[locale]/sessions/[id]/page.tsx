import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/forms";
import { Icon } from "@/components/icons";
import { Shell } from "@/components/ui";
import { inviteToSession, markAttendance } from "@/lib/actions";
import { pick } from "@/lib/i18n";
import { requireUser } from "@/lib/session";
import type { Attendance, Attendee, Branch, Course, Employee, TrainingSession } from "@/lib/types";
import { timeRange } from "@/components/session-card";

const TONE: Record<Attendance, string> = { invited: "bg-milk text-navy", attended: "bg-green-100 text-royal", absent: "bg-red-100 text-red-800", excused: "bg-amber-100 text-amber-900" };

export default async function Page({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const p = await params;
  const { db, me, locale, t } = await requireUser(p.locale);
  const [[s], attendees, employees, courses, branches] = await Promise.all([
    db.select<TrainingSession>("training_sessions", { id: p.id }), db.select<Attendee>("session_attendees", { session_id: p.id }),
    db.select<Employee>("employees"), db.select<Course>("courses"), db.select<Branch>("branches")]);
  if (!s) notFound();
  const canManage = me.role === "admin" || s.created_by === me.id;
  const course = courses.find((c) => c.id === s.course_id), branch = branches.find((b) => b.id === s.branch_id);
  const invited = new Set(attendees.map((a) => a.employee_id));
  const candidates = employees.filter((e) => e.is_active && e.role !== "admin" && e.id !== me.id && !invited.has(e.id))
    .sort((a, b) => a.full_name_ar.localeCompare(b.full_name_ar, "ar"));
  const byBranch = branches.map((b) => ({ b, list: candidates.filter((e) => e.branch_id === b.id) })).filter((g) => g.list.length);
  const name = (id: string) => { const e = employees.find((x) => x.id === id); return e ? pick(locale, e.full_name_ar, e.full_name_en) : "—"; };
  const date = new Intl.DateTimeFormat(locale, { timeZone: "Asia/Riyadh", dateStyle: "full" }).format(new Date(s.starts_at));
  const counts = (["attended", "absent", "excused", "invited"] as const).map((k) => [k, attendees.filter((a) => a.status === k).length] as const);

  return (
    <Shell locale={locale} me={me}>
      <Link href={`/${locale}/sessions`} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-navy"><Icon name="arrow" flip className="size-4 rotate-180" />{t.sessions}</Link>
      <header className="hero space-y-3">
        <p className="text-sm text-white/70">{date}</p>
        <h1 className="text-3xl font-bold">{pick(locale, s.title_ar, s.title_en)}</h1>
        <p className="flex flex-wrap gap-x-5 gap-y-2 text-white/85">
          <span className="inline-flex items-center gap-2"><Icon name="clock" /><bdi>{timeRange(s, locale)}</bdi></span>
          {(s.location || branch) && <span className="inline-flex items-center gap-2"><Icon name="pin" />{[s.location, branch && pick(locale, branch.name_ar, branch.name_en)].filter(Boolean).join(" · ")}</span>}
          {course && <Link href={`/${locale}/learn/${course.id}`} className="inline-flex items-center gap-2 underline-offset-4 hover:underline"><Icon name="book" />{pick(locale, course.title_ar, course.title_en)}</Link>}
          <span className="inline-flex items-center gap-2"><Icon name="users" /><bdi>{attendees.length}{s.capacity ? ` / ${s.capacity}` : ""}</bdi> {s.capacity ? t.seats : ""}</span>
        </p>
      </header>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-bold">{t.attendance}</h2>
          <div className="ms-auto flex flex-wrap gap-2 text-sm">{counts.map(([k, n]) => <span key={k} className={`badge ${TONE[k]}`}>{t[k]} <bdi>{n}</bdi></span>)}</div>
        </div>
        {attendees.length ? (
          <ul className="divide-y divide-line">
            {attendees.map((a) => (
              <li key={a.employee_id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="grid size-10 place-items-center rounded-full bg-navy font-bold text-white" aria-hidden>{name(a.employee_id).charAt(0)}</span>
                <span className="min-w-0 flex-1 font-semibold">{name(a.employee_id)}</span>
                {canManage && a.employee_id !== me.id ? (
                  <div className="flex gap-1" role="group" aria-label={t.attendance}>
                    {(["attended", "absent", "excused"] as const).map((k) => (
                      <form key={k} action={markAttendance}>
                        <input type="hidden" name="locale" value={locale} /><input type="hidden" name="session" value={s.id} />
                        <input type="hidden" name="employee" value={a.employee_id} /><input type="hidden" name="status" value={k} />
                        <button aria-pressed={a.status === k} className={`min-h-10 cursor-pointer rounded-full border px-3 text-sm font-semibold transition ${a.status === k ? `${TONE[k]} border-transparent` : "border-line hover:bg-milk"}`}>{t[k]}</button>
                      </form>
                    ))}
                  </div>
                ) : <span className={`badge ${TONE[a.status]}`}>{t[a.status]}</span>}
              </li>
            ))}
          </ul>
        ) : <p className="text-slate-600">{t.empty}</p>}
      </section>

      {canManage && (
        <section className="card space-y-4">
          <h2 className="text-xl font-bold">{t.invite}</h2>
          <p className="text-slate-600">{t.inviteHelp}</p>
          {byBranch.length ? (
            <ActionForm action={inviteToSession} locale={locale} submit={t.invite} okText={t.saved}>
              <input type="hidden" name="session" value={s.id} />
              <div className="max-h-96 space-y-4 overflow-auto rounded-2xl border border-line p-3">
                {byBranch.map(({ b, list }) => (
                  <fieldset key={b.id} className="space-y-2">
                    <legend className="text-sm font-bold text-slate-500">{pick(locale, b.name_ar, b.name_en)}</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {list.map((e) => (
                        <label key={e.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 has-checked:border-navy has-checked:bg-milk">
                          <input type="checkbox" name="emp" value={e.id} className="size-5 accent-navy" />
                          <span className="min-w-0 flex-1 truncate">{pick(locale, e.full_name_ar, e.full_name_en)}</span>
                          <span className="text-xs text-slate-500">{t[`role_${e.role}`]}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            </ActionForm>
          ) : <p className="text-slate-500">{t.empty}</p>}
        </section>
      )}
    </Shell>
  );
}
