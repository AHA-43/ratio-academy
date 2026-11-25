import Link from "next/link";
import type { ReactNode } from "react";
import { signOut, switchDemoUser } from "@/lib/actions";
import { demoUsers, isDemo } from "@/lib/db";
import { dicts, pick, type Dict, type Locale } from "@/lib/i18n";
import type { Readiness } from "@/lib/readiness";
import type { EnrollmentView } from "@/lib/session";
import type { Approval, Employee, Settings } from "@/lib/types";

export async function Shell({ locale, me, children }: { locale: Locale; me?: Employee; children: ReactNode }) {
  const t = dicts[locale];
  const other = locale === "ar" ? "en" : "ar";
  const users = await demoUsers();
  const links = !me ? [] : me.role === "trainee" ? [["", t.home]]
    : me.role === "supervisor" ? [["/team", t.team]]
    : [["/team", t.team], ["/import", t.import], ["/settings", t.settings]];
  return (
    <>
      {isDemo && <p className="bg-camel px-4 py-2 text-center text-sm font-semibold text-white">{t.demo}</p>}
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
          <Link href={`/${locale}`} className="text-lg font-bold">{t.app}</Link>
          <nav className="flex flex-wrap gap-x-4">
            {links.map(([href, label]) => <Link key={href} href={`/${locale}${href}`} className="py-2 hover:underline">{label}</Link>)}
          </nav>
          <div className="ms-auto flex items-center gap-4">
            <Link href={`/${other}`} lang={other} className="py-2 hover:underline">{other === "ar" ? "العربية" : "English"}</Link>
            {me && !isDemo && (
              <form action={signOut}><input type="hidden" name="locale" value={locale} /><button className="cursor-pointer py-2 hover:underline">{t.logout}</button></form>
            )}
          </div>
        </div>
      </header>
      {isDemo && (
        <form action={switchDemoUser} className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 pt-4">
          <input type="hidden" name="locale" value={locale} />
          <label htmlFor="demo-user" className="text-sm">{t.demoUser}</label>
          <select key={me?.id} id="demo-user" name="user" defaultValue={me?.id} className="field w-auto! max-w-full">
            {users.map((u) => <option key={u.id} value={u.id}>{pick(locale, u.full_name_ar, u.full_name_en)} ({u.role})</option>)}
          </select>
          <button className="btn-soft">{t.view}</button>
        </form>
      )}
      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6">{children}</main>
    </>
  );
}

export function ApprovalBadge({ status, t }: { status: Approval; t: Dict }) {
  const [label, cls] = status === "approved" ? [t.approved, "bg-green-100 text-royal"]
    : status === "pending_quality" ? [t.needsQuality, "bg-amber-100 text-amber-900"] : [t.draft, "bg-slate-100 text-slate-700"];
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function ReadinessBadge({ value, settings, t }: { value: Readiness; settings: Settings; t: Dict }) {
  const cls = { fully: "bg-green-100 text-royal", partially: "bg-amber-100 text-amber-900", not: "bg-red-100 text-red-800" }[value];
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className={`badge ${cls}`}>{t[value]}</span>
      {settings.criteria_status !== "approved" && <span className="text-xs text-slate-600">{t.provisional}</span>}
    </span>
  );
}

export function DraftNotice({ settings, t }: { settings: Settings; t: Dict }) {
  return settings.criteria_status === "approved" ? null
    : <p className="rounded-xl bg-amber-100 px-4 py-3 text-sm font-semibold text-amber-900">{t.draftCriteria}</p>;
}

export function EnrollmentCard({ e, settings, locale, mode }: {
  e: EnrollmentView; settings: Settings; locale: Locale; mode: "self" | "assess";
}) {
  const t = dicts[locale];
  const day = e.day === 0 ? t.notStarted : e.day > e.course_days ? t.courseEnded : `${t.day} ${e.day} ${t.of} ${e.course_days}`;
  const rows = [[t.theory, e.scores.theory, settings.theory_pass], [t.field, e.scores.field, settings.field_pass],
    [t.critical, e.scores.critical, settings.critical_pass]] as const;
  return (
    <section className="card space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{t.stage}: {pick(locale, e.stage.name_ar, e.stage.name_en)}</h2>
          <p className="text-sm text-slate-600">
            {t.branch}: {pick(locale, e.branch?.name_ar ?? null, e.branch?.name_en ?? null)} · {t.startDate}: <bdi>{e.start_date}</bdi> · {day}
          </p>
        </div>
        <div><span className="me-2 text-sm">{t.readiness}</span><ReadinessBadge value={e.readiness} settings={settings} t={t} /></div>
      </div>
      <dl className="grid gap-3 sm:grid-cols-3">
        {rows.map(([label, score, pass]) => (
          <div key={label} className="rounded-xl bg-milk p-4">
            <dt className="text-sm">{label}</dt>
            <dd className={score === null ? "text-slate-600" : `text-2xl font-bold ${score >= pass ? "text-royal" : "text-red-800"}`}>
              {score === null ? t.notAssessed : <bdi>{score}%</bdi>}
            </dd>
            <dd className="text-xs text-slate-600">{t.required}: <bdi>≥ {pass}%</bdi></dd>
          </div>
        ))}
      </dl>
      <ul className="space-y-2">
        {mode === "self" && (e.tests.length ? e.tests.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-3">
            <span className="font-medium">{pick(locale, x.title_ar, x.title_en)}</span><ApprovalBadge status={x.approval} t={t} />
            <Link className="btn ms-auto" href={`/${locale}/test/${x.id}?e=${e.id}`}>{e.attempts.some((a) => a.test_id === x.id) ? t.retake : t.startTest}</Link>
          </li>
        )) : <li>{t.noTests}</li>)}
        {mode === "assess" && (e.checklists.length ? e.checklists.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-3">
            <span className="font-medium">{pick(locale, x.title_ar, x.title_en)}</span><ApprovalBadge status={x.approval} t={t} />
            <Link className="btn ms-auto" href={`/${locale}/assess/${x.id}?e=${e.id}`}>{t.assess}</Link>
          </li>
        )) : <li>{t.noChecklists}</li>)}
      </ul>
    </section>
  );
}
