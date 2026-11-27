import Link from "next/link";
import { ActionForm } from "@/components/forms";
import { ApprovalBadge, Shell } from "@/components/ui";
import { createContent, createCourse, saveDomain } from "@/lib/actions";
import { pick, type Dict, type Locale } from "@/lib/i18n";
import { requireUser } from "@/lib/session";
import type { Content, Course, Domain, Item, Lesson, Question, Stage } from "@/lib/types";

function Create({ kind, label, stages, locale, t }: { kind: string; label: string; stages: Stage[]; locale: Locale; t: Dict }) {
  return (
    <details className="card">
      <summary className="cursor-pointer font-bold">+ {label}</summary>
      <div className="pt-4">
        <ActionForm action={createContent} locale={locale} submit={t.create}>
          <input type="hidden" name="kind" value={kind} />
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="space-y-1"><span>{t.stage}</span>
              <select name="stage" className="field">{stages.map((s) => <option key={s.code} value={s.code}>{pick(locale, s.name_ar, s.name_en)}</option>)}</select></label>
            <label className="space-y-1"><span>{t.titleAr}</span><input name="title_ar" className="field" required /></label>
            <label className="space-y-1"><span>{t.titleEn}</span><input name="title_en" className="field" dir="ltr" /></label>
          </div>
        </ActionForm>
      </div>
    </details>
  );
}

function Rows({ rows, kind, counts, stages, locale, t }: { rows: Content[]; kind: string; counts: Record<string, number>; stages: Stage[]; locale: Locale; t: Dict }) {
  return rows.length ? (
    <ul className="space-y-2">
      {rows.map((c) => (
        <li key={c.id} className="card flex flex-wrap items-center gap-3">
          <div>
            <p className="font-semibold">{pick(locale, c.title_ar, c.title_en)}</p>
            <p className="text-sm text-slate-600">{pick(locale, stages.find((s) => s.code === c.stage_code)?.name_ar ?? null, stages.find((s) => s.code === c.stage_code)?.name_en ?? null)} · <bdi>{counts[c.id] ?? 0}</bdi></p>
          </div>
          <span className={`badge ${c.is_published ? "bg-green-100 text-royal" : "bg-slate-100 text-slate-700"}`}>{c.is_published ? t.published : t.unpublished}</span>
          <ApprovalBadge status={c.approval} t={t} />
          <Link className="btn-soft ms-auto" href={`/${locale}/content/${kind}/${c.id}`}>{t.view}</Link>
        </li>
      ))}
    </ul>
  ) : <p className="card text-slate-600">{t.noContent}</p>;
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { db, me, locale, t } = await requireUser((await params).locale, ["admin"]);
  const [tests, lists, questions, items, stages, domains, courses, lessons] = await Promise.all([
    db.select<Content>("theory_tests"), db.select<Content>("checklists"), db.select<Question>("questions"),
    db.select<Item>("checklist_items"), db.select<Stage>("stages"), db.select<Domain>("domains"), db.select<Course>("courses"), db.select<Lesson>("lessons")]);
  stages.sort((a, b) => a.sort - b.sort);
  const tally = <T,>(rows: T[], key: (r: T) => string) => rows.reduce<Record<string, number>>((m, r) => ((m[key(r)] = (m[key(r)] ?? 0) + 1), m), {});
  return (
    <Shell locale={locale} me={me}>
      <h1 className="text-2xl font-bold">{t.content}</h1>
      <p className="text-slate-600">{t.draftOnly}</p>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t.coursesTitle}</h2>
        <details className="card">
          <summary className="cursor-pointer font-bold">+ {t.newCourse}</summary>
          <div className="pt-4">
            <ActionForm action={createCourse} locale={locale} submit={t.create}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1"><span>{t.titleAr}</span><input name="title_ar" className="field" required /></label>
                <label className="space-y-1"><span>{t.titleEn}</span><input name="title_en" className="field" dir="ltr" /></label>
                <label className="space-y-1"><span>{t.stageOptional}</span>
                  <select name="stage" className="field"><option value="">{t.allStages}</option>{stages.map((s) => <option key={s.code} value={s.code}>{pick(locale, s.name_ar, s.name_en)}</option>)}</select></label>
                <label className="space-y-1 sm:col-span-2"><span>{t.summaryAr}</span><textarea name="summary_ar" className="field py-2" rows={2} /></label>
                <label className="space-y-1 sm:col-span-2"><span>{t.summaryEn}</span><textarea name="summary_en" className="field py-2" rows={2} dir="ltr" /></label>
              </div>
            </ActionForm>
          </div>
        </details>
        {courses.length ? (
          <ul className="space-y-2">
            {courses.sort((a, b) => a.sort - b.sort).map((c) => (
              <li key={c.id} className="card flex flex-wrap items-center gap-3">
                <div><p className="font-semibold">{pick(locale, c.title_ar, c.title_en)}</p>
                  <p className="text-sm text-slate-600">{c.stage_code ? pick(locale, stages.find((s) => s.code === c.stage_code)?.name_ar ?? null, stages.find((s) => s.code === c.stage_code)?.name_en ?? null) : t.allStages} · <bdi>{lessons.filter((l) => l.course_id === c.id).length}</bdi> {t.lessons}</p></div>
                <span className={`badge ${c.is_published ? "bg-green-100 text-royal" : "bg-slate-100 text-slate-700"}`}>{c.is_published ? t.published : t.unpublished}</span>
                <ApprovalBadge status={c.approval} t={t} />
                <Link className="btn-soft ms-auto" href={`/${locale}/content/course/${c.id}`}>{t.view}</Link>
              </li>
            ))}
          </ul>
        ) : <p className="card text-slate-600">{t.noContent}</p>}
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t.testsTitle}</h2>
        <Create kind="theory_test" label={t.newTest} stages={stages} locale={locale} t={t} />
        <Rows rows={tests} kind="theory_test" counts={tally(questions, (q) => q.test_id)} stages={stages} locale={locale} t={t} />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t.checklistsTitle}</h2>
        <Create kind="checklist" label={t.newChecklist} stages={stages} locale={locale} t={t} />
        <Rows rows={lists} kind="checklist" counts={tally(items, (i) => i.checklist_id)} stages={stages} locale={locale} t={t} />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t.domainsTitle}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {domains.sort((a, b) => a.code.localeCompare(b.code)).map((d) => (
            <div key={d.code} className="card space-y-3">
              <p className="flex items-center gap-2 font-bold"><span className="grid size-8 place-items-center rounded-lg bg-navy text-white">{d.code}</span><ApprovalBadge status={d.approval} t={t} /></p>
              <ActionForm action={saveDomain} locale={locale} submit={t.save} okText={t.saved}>
                <input type="hidden" name="code" value={d.code} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input name="name_ar" className="field" defaultValue={d.name_ar ?? ""} placeholder={t.nameAr} aria-label={`${t.nameAr} ${d.code}`} />
                  <input name="name_en" className="field" dir="ltr" defaultValue={d.name_en ?? ""} placeholder={t.nameEn} aria-label={`${t.nameEn} ${d.code}`} />
                </div>
              </ActionForm>
            </div>
          ))}
        </div>
      </section>
    </Shell>
  );
}
