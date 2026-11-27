import Link from "next/link";
import { dicts, pick, type Dict, type Locale } from "@/lib/i18n";
import type { Readiness } from "@/lib/readiness";
import type { EnrollmentView } from "@/lib/session";
import type { Approval, Settings } from "@/lib/types";
import { Journey, Ring } from "./viz";

export { Shell } from "./shell";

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
  const left = Math.max(0, e.course_days - e.day);
  const rows = [[t.theory, e.scores.theory, settings.theory_pass], [t.field, e.scores.field, settings.field_pass],
    [t.critical, e.scores.critical, settings.critical_pass]] as const;
  const next = mode !== "self" ? null : !e.tests.length && !e.checklists.length ? t.emptyStateHint
    : e.scores.theory === null || e.scores.theory < settings.theory_pass ? t.doTest
    : e.scores.field === null ? t.waitField : t.allClear;
  return (
    <section className="space-y-4">
      <div className="hero">
        <div className="relative z-[1] flex flex-wrap items-center gap-6">
          <Ring value={e.day === 0 ? 0 : Math.min(100, (e.day / e.course_days) * 100)} size={132} stroke={11} tone="dark">
            <div><bdi className="block text-3xl font-bold leading-none">{Math.min(Math.max(e.day, 0), e.course_days)}</bdi><span className="text-xs text-white/70">{t.of} <bdi>{e.course_days}</bdi></span></div>
          </Ring>
          <div className="min-w-56 flex-1 space-y-2">
            <p className="text-sm text-white/70">{t.stage}</p>
            <h2 className="text-2xl font-bold sm:text-3xl">{pick(locale, e.stage.name_ar, e.stage.name_en)}</h2>
            <p className="text-sm text-white/80">
              {pick(locale, e.branch?.name_ar ?? null, e.branch?.name_en ?? null)} · <bdi>{e.start_date}</bdi> · {day}
              {e.day > 0 && e.day <= e.course_days && <> · <bdi>{left}</bdi> {t.daysLeft}</>}
            </p>
          </div>
          <div className="glass space-y-1 px-5 py-4 text-center">
            <p className="text-xs text-white/70">{t.readiness}</p>
            <p className="text-xl font-bold">{t[e.readiness]}</p>
            {settings.criteria_status !== "approved" && <p className="text-xs text-white/70">{t.provisional}</p>}
          </div>
        </div>
      </div>
      {next && <p className="card rise flex items-center gap-3 font-semibold" style={{ ["--i" as string]: 1 }}><span className="grid size-8 place-items-center rounded-full bg-corn text-white" aria-hidden>→</span><span><span className="block text-xs font-medium text-slate-600">{t.nextStep}</span>{next}</span></p>}
      <dl className="grid gap-3 sm:grid-cols-3">
        {rows.map(([label, score, pass], i) => (
          <div key={label} className="card rise flex items-center gap-4" style={{ ["--i" as string]: i + 2 }}>
            <Ring value={score} pass={pass} size={84} stroke={8}>
              <dd className={`text-lg font-bold ${score === null ? "text-slate-400" : score >= pass ? "text-royal" : "text-danger"}`}>{score === null ? "—" : <bdi>{Math.round(score)}%</bdi>}</dd>
            </Ring>
            <div>
              <dt className="font-semibold">{label}</dt>
              <dd className="text-sm text-slate-600">{score === null ? t.notAssessed : <bdi>{score}%</bdi>}</dd>
              <dd className="text-xs text-slate-600">{t.passMark}: <bdi dir="ltr">≥ {pass}%</bdi></dd>
            </div>
          </div>
        ))}
      </dl>
      <div className="card space-y-3">
        <h3 className="font-bold">{t.courseJourney}</h3>
        <Journey day={e.day} days={e.course_days} label={day} />
      </div>
      <ul className="space-y-2">
        {mode === "self" && (e.tests.length ? e.tests.map((x) => (
          <li key={x.id} className="card flex flex-wrap items-center gap-3">
            <span className="font-medium">{pick(locale, x.title_ar, x.title_en)}</span><ApprovalBadge status={x.approval} t={t} />
            <Link className="btn ms-auto" href={`/${locale}/test/${x.id}?e=${e.id}`}>{e.attempts.some((a) => a.test_id === x.id) ? t.retake : t.startTest}</Link>
          </li>
        )) : <li className="card">{t.noTests}</li>)}
        {mode === "assess" && (e.checklists.length ? e.checklists.map((x) => (
          <li key={x.id} className="card flex flex-wrap items-center gap-3">
            <span className="font-medium">{pick(locale, x.title_ar, x.title_en)}</span><ApprovalBadge status={x.approval} t={t} />
            <Link className="btn ms-auto" href={`/${locale}/assess/${x.id}?e=${e.id}`}>{t.assess}</Link>
          </li>
        )) : <li className="card">{t.noChecklists}</li>)}
      </ul>
    </section>
  );
}
