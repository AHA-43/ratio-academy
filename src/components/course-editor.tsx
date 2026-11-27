import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "./forms";
import { Icon, type IconName } from "./icons";
import { ApprovalBadge, Shell } from "./ui";
import { FileUpload } from "./file-upload";
import { isDemo } from "@/lib/db";
import { addLesson, togglePublish } from "@/lib/actions";
import { pick } from "@/lib/i18n";
import type { requireUser } from "@/lib/session";
import type { Course, Lesson, Stage } from "@/lib/types";

const KIND_ICON: Record<string, IconName> = { article: "text", video: "play", document: "file", link: "link" };
type Ctx = Awaited<ReturnType<typeof requireUser>>;

/** Admin authoring for one course: its lessons, publishing, and a form to add a lesson. */
export async function CourseEditor({ ctx, id }: { ctx: Ctx; id: string }) {
  const { db, me, locale, t } = ctx;
  const [[c], lessons, stages] = await Promise.all([
    db.select<Course>("courses", { id }), db.select<Lesson>("lessons", { course_id: id }), db.select<Stage>("stages")]);
  if (!c) notFound();
  lessons.sort((a, b) => a.sort - b.sort);
  const stage = stages.find((s) => s.code === c.stage_code);
  return (
    <Shell locale={locale} me={me}>
      <Link href={`/${locale}/content`} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-navy"><Icon name="arrow" flip className="size-4 rotate-180" />{t.content}</Link>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0"><p className="text-sm text-slate-500">{stage ? pick(locale, stage.name_ar, stage.name_en) : t.allStages}</p>
          <h1 className="text-3xl font-bold">{pick(locale, c.title_ar, c.title_en)}</h1></div>
        <ApprovalBadge status={c.approval} t={t} />
        <div className="ms-auto flex gap-2">
          {c.is_published && <Link href={`/${locale}/learn/${c.id}`} className="btn-soft">{t.view}</Link>}
          <form action={togglePublish}>
            <input type="hidden" name="locale" value={locale} /><input type="hidden" name="kind" value="course" /><input type="hidden" name="id" value={c.id} />
            <input type="hidden" name="publish" value={c.is_published ? "0" : "1"} />
            <button className={c.is_published ? "btn-soft" : "btn"}>{c.is_published ? t.unpublish : t.publish}</button>
          </form>
        </div>
      </div>
      <p className="text-slate-600">{c.is_published ? t.published : t.unpublished} · {t.draftOnly}</p>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t.lessons} <bdi className="text-slate-500">({lessons.length})</bdi></h2>
        {lessons.length ? (
          <ol className="space-y-2">
            {lessons.map((l, i) => (
              <li key={l.id} className="card flex flex-wrap items-center gap-3">
                <bdi className="text-slate-500">{i + 1}.</bdi>
                <span className="grid size-9 place-items-center rounded-xl bg-milk"><Icon name={KIND_ICON[l.kind]} className="size-[18px]" /></span>
                <span className="min-w-0 flex-1"><span className="block font-semibold">{pick(locale, l.title_ar, l.title_en)}</span>
                  <span className="text-xs text-slate-500">{t[`kind_${l.kind}`]}{l.minutes ? <> · <bdi>{l.minutes}</bdi> {t.minutes}</> : null}{l.url && <> · <bdi dir="ltr">{l.url}</bdi></>}{l.file_path && <> · {t.attachedFile}</>}</span></span>
                <ApprovalBadge status={l.approval} t={t} />
              </li>
            ))}
          </ol>
        ) : <p className="card text-slate-600">{t.noContent}</p>}
      </section>
      <section className="card space-y-4">
        <h2 className="text-xl font-bold">{t.addLesson}</h2>
        <ActionForm action={addLesson} locale={locale} submit={t.add} okText={t.saved}>
          <input type="hidden" name="parent" value={c.id} />
          <fieldset className="space-y-2"><legend className="mb-2 text-sm text-slate-600">{t.lessonKind}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(["article", "video", "document", "link"] as const).map((k, i) => (
                <label key={k} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-line px-3 has-checked:border-navy has-checked:bg-milk">
                  <input type="radio" name="kind" value={k} defaultChecked={i === 0} className="size-4 accent-navy" /><Icon name={KIND_ICON[k]} className="size-[18px]" />{t[`kind_${k}`]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1"><span>{t.titleAr}</span><input name="title_ar" className="field" required /></label>
            <label className="space-y-1"><span>{t.titleEn}</span><input name="title_en" className="field" dir="ltr" /></label>
            <label className="space-y-1 sm:col-span-2"><span>{t.bodyAr}</span><textarea name="body_ar" className="field py-2" rows={5} /></label>
            <label className="space-y-1 sm:col-span-2"><span>{t.bodyEn}</span><textarea name="body_en" className="field py-2" rows={3} dir="ltr" /></label>
            <label className="space-y-1"><span>{t.url}</span><input name="url" type="url" pattern="https://.*" className="field" dir="ltr" placeholder="https://" /></label>
            <label className="space-y-1"><span>{t.minutes}</span><input name="minutes" type="number" min={1} max={600} className="field" /></label>
          </div>
          <div className="space-y-1"><p className="text-sm text-slate-600">{t.uploadFile}</p>
            <FileUpload courseId={c.id} enabled={!isDemo} labels={{ choose: t.uploadFile, uploading: t.uploading, done: t.uploaded, tooBig: t.fileTooBig, failed: t.uploadFailed, demo: t.uploadDemo }} /></div>
        </ActionForm>
      </section>
    </Shell>
  );
}
