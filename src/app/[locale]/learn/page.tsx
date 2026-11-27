import Link from "next/link";
import { Icon } from "@/components/icons";
import { Shell } from "@/components/ui";
import { Ring } from "@/components/viz";
import { pick } from "@/lib/i18n";
import { coverOf, loadLearning } from "@/lib/learning";
import { requireUser } from "@/lib/session";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { db, me, locale, t } = await requireUser((await params).locale);
  const { list, resume } = await loadLearning(db, me.id, me.role);
  return (
    <Shell locale={locale} me={me}>
      <header className="space-y-1">
        <p className="text-sm font-semibold text-corn">{t.learn}</p>
        <h1 className="text-3xl font-bold">{t.library}</h1>
        <p className="max-w-2xl text-slate-600">{t.libraryLead}</p>
      </header>

      {resume?.next && (
        <Link href={`/${locale}/learn/${resume.id}?l=${resume.next.id}`}
          className="hero group flex flex-wrap items-center gap-6 transition hover:-translate-y-0.5">
          <Ring value={resume.pct} size={96} stroke={9} tone="dark"><bdi className="text-xl font-bold">{resume.pct}%</bdi></Ring>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm text-white/70">{t.continueLearning}</p>
            <p className="text-2xl font-bold">{pick(locale, resume.title_ar, resume.title_en)}</p>
            <p className="text-white/80">{t.nextLesson}: {pick(locale, resume.next.title_ar, resume.next.title_en)}</p>
          </div>
          <span className="grid size-14 place-items-center rounded-full bg-white text-navy transition group-hover:scale-105"><Icon name="play" className="size-6" /></span>
        </Link>
      )}

      {list.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c, i) => (
            <li key={c.id} className="rise" style={{ ["--i" as string]: Math.min(i, 8) }}>
              <Link href={`/${locale}/learn/${c.id}`} className="card group flex h-full flex-col overflow-hidden p-0! transition hover:-translate-y-1 hover:shadow-xl">
                <div className="relative h-32 overflow-hidden" style={{ background: coverOf(c.id) }}>
                  <div className="absolute inset-0 opacity-[0.08]" style={{ background: "url(/brand/mark-white.png) 0 0 / 38px repeat" }} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/mark-white.png" alt="" className="absolute -bottom-6 -end-4 w-32 opacity-25 transition duration-500 group-hover:rotate-6 group-hover:scale-110" />
                  <span className="absolute start-4 top-4 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                    {c.stage ? `${t.stage} ${pick(locale, c.stage.name_ar, c.stage.name_en)}` : t.openToAll}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <h2 className="text-lg font-bold leading-snug">{pick(locale, c.title_ar, c.title_en)}</h2>
                  {pick(locale, c.summary_ar, c.summary_en) && <p className="line-clamp-2 text-sm text-slate-600">{pick(locale, c.summary_ar, c.summary_en)}</p>}
                  <div className="mt-auto flex items-center gap-3 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1"><Icon name="book" className="size-4" /><bdi>{c.lessons.length}</bdi> {t.lessons}</span>
                    {c.minutes > 0 && <span className="inline-flex items-center gap-1"><Icon name="clock" className="size-4" /><bdi>{c.minutes}</bdi> {t.minutes}</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-line" role="img" aria-label={`${t.progress} ${c.pct}%`}>
                      <div className="h-full rounded-full bg-royal transition-all" style={{ width: `${c.pct}%` }} />
                    </div>
                    <bdi className="tabular text-sm font-bold">{c.pct}%</bdi>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card flex flex-col items-center gap-3 py-14 text-center">
          <span className="grid size-16 place-items-center rounded-3xl bg-milk text-navy"><Icon name="book" className="size-8" /></span>
          <p className="text-slate-600">{t.noCourses}</p>
        </div>
      )}
    </Shell>
  );
}
