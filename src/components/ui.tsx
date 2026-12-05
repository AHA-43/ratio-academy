import Link from "next/link";
import { dicts, pick, type Dict, type Locale } from "@/lib/i18n";
import type { Readiness } from "@/lib/readiness";
import type { EnrollmentView } from "@/lib/session";
import type { Approval, Settings } from "@/lib/types";
import { Journey, Ring } from "./viz";
import { Icon, type IconName } from "./icons";
import type { ReactNode } from "react";

export { Shell } from "./shell";

export function ApprovalBadge({ status, t }: { status: Approval; t: Dict }) {
  const [label, cls, icon] = status === "approved" ? [t.approved, "bg-green-100 text-royal", "check"] as const
    : status === "pending_quality" ? [t.needsQuality, "bg-amber-100 text-amber-900", "clock"] as const : [t.draft, "bg-slate-100 text-slate-700", "pencil"] as const;
  return <span className={`badge inline-flex items-center gap-1 ${cls}`}><Icon name={icon} className="size-3.5" />{label}</span>;
}

export function ReadinessBadge({ value, settings, t }: { value: Readiness; settings: Settings; t: Dict }) {
  const [cls, icon] = { fully: ["bg-green-100 text-royal", "award"], partially: ["bg-amber-100 text-amber-900", "spark"], not: ["bg-red-100 text-red-800", "alert"] }[value] as [string, IconName];
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className={`badge inline-flex items-center gap-1 ${cls}`}><Icon name={icon} className="size-3.5" />{t[value]}</span>
      {settings.criteria_status !== "approved" && <span className="text-xs text-slate-600">{t.provisional}</span>}
    </span>
  );
}

const TONES = {
  navy: "from-navy to-[#2a2fa8]", corn: "from-corn to-[#4b5be0]", camel: "from-camel to-[#8a4a2c]",
  royal: "from-royal to-[#14301e]", violet: "from-violet to-[#7a55a8]",
} as const;

/** One header for every page: an icon tile in a brand tone, the title, a short lead and optional actions. */
export function PageHeader({ icon, title, lead, eyebrow, tone = "navy", children }: {
  icon: IconName; title: string; lead?: string; eyebrow?: string; tone?: keyof typeof TONES; children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center gap-4">
      <span className={`pop grid size-14 shrink-0 place-items-center rounded-2xl bg-linear-to-br ${TONES[tone]} text-white shadow-lg shadow-navy/15`}>
        <Icon name={icon} className="size-7" />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        {eyebrow && <p className="text-sm font-semibold text-corn">{eyebrow}</p>}
        <h1 className="focus-in text-2xl font-bold sm:text-3xl">{title}</h1>
        {lead && <p className="max-w-2xl text-slate-600">{lead}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/** A friendly empty state: a soft icon, one line, and an optional next step. */
export function Empty({ icon, text, children }: { icon: IconName; text: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 py-12 text-center">
      <span className="relative grid size-20 place-items-center">
        <span className="absolute inset-0 rounded-[1.75rem] bg-milk" />
        <span className="absolute inset-2 rounded-3xl bg-linear-to-br from-corn/20 to-camel/15" />
        <Icon name={icon} className="relative size-9 text-navy" />
      </span>
      <p className="max-w-sm text-slate-600">{text}</p>
      {children}
    </div>
  );
}

export function DraftNotice({ settings, t }: { settings: Settings; t: Dict }) {
  return settings.criteria_status === "approved" ? null
    : <p className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900"><Icon name="alert" className="size-5 shrink-0" />{t.draftCriteria}</p>;
}

export function EnrollmentCard({ e, settings, locale, mode }: {
  e: EnrollmentView; settings: Settings; locale: Locale; mode: "self" | "assess";
}) {
  const t = dicts[locale];
  const day = e.day === 0 ? t.notStarted : e.day > e.course_days ? t.courseEnded : `${t.day} ${e.day} ${t.of} ${e.course_days}`;
  const left = Math.max(0, e.course_days - e.day);
  const rows = [[t.theory, e.scores.theory, settings.theory_pass, "book"], [t.field, e.scores.field, settings.field_pass, "check"],
    [t.critical, e.scores.critical, settings.critical_pass, "alert"]] as const;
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
      {next && <p className="card glow-border rise flex items-center gap-3 font-semibold" style={{ ["--i" as string]: 1 }}><span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-corn to-[#4b5be0] text-white" aria-hidden><Icon name="spark" /></span><span><span className="block text-xs font-medium text-slate-600">{t.nextStep}</span>{next}</span></p>}
      <dl className="grid gap-3 sm:grid-cols-3">
        {rows.map(([label, score, pass, icon], i) => (
          <div key={label} className="card spotlight rise flex items-center gap-4" style={{ ["--i" as string]: i + 2 }}>
            <Ring value={score} pass={pass} size={84} stroke={8}>
              <dd className={`text-lg font-bold ${score === null ? "text-slate-400" : score >= pass ? "text-royal" : "text-danger"}`}>{score === null ? "—" : <bdi>{Math.round(score)}%</bdi>}</dd>
            </Ring>
            <div>
              <dt className="flex items-center gap-1.5 font-semibold"><Icon name={icon} className="size-4 text-slate-500" />{label}</dt>
              <dd className="text-sm text-slate-600">{score === null ? t.notAssessed : <bdi>{score}%</bdi>}</dd>
              <dd className="text-xs text-slate-600">{t.passMark}: <bdi dir="ltr">≥ {pass}%</bdi></dd>
            </div>
          </div>
        ))}
      </dl>
      <div className="card space-y-3">
        <h3 className="flex items-center gap-2 font-bold"><Icon name="calendar" className="size-5 text-corn" />{t.courseJourney}</h3>
        <Journey day={e.day} days={e.course_days} label={day} />
      </div>
      <ul className="space-y-2">
        {mode === "self" && (e.tests.length ? e.tests.map((x) => (
          <li key={x.id} className="card flex flex-wrap items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-milk"><Icon name="book" /></span>
            <span className="font-semibold">{pick(locale, x.title_ar, x.title_en)}</span><ApprovalBadge status={x.approval} t={t} />
            <Link className="btn ms-auto gap-2" href={`/${locale}/test/${x.id}?e=${e.id}`}><Icon name="play" className="size-4" />{e.attempts.some((a) => a.test_id === x.id) ? t.retake : t.startTest}</Link>
          </li>
        )) : <li><Empty icon="book" text={t.noTests} /></li>)}
        {mode === "assess" && (e.checklists.length ? e.checklists.map((x) => (
          <li key={x.id} className="card flex flex-wrap items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-milk"><Icon name="check" /></span>
            <span className="font-semibold">{pick(locale, x.title_ar, x.title_en)}</span><ApprovalBadge status={x.approval} t={t} />
            <Link className="btn ms-auto gap-2" href={`/${locale}/assess/${x.id}?e=${e.id}`}><Icon name="badge" className="size-4" />{t.assess}</Link>
          </li>
        )) : <li><Empty icon="check" text={t.noChecklists} /></li>)}
      </ul>
    </section>
  );
}
