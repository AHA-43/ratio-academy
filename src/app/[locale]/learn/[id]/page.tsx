import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { ApprovalBadge, Shell } from "@/components/ui";
import { completeLesson } from "@/lib/actions";
import { Confetti } from "@/components/quiz";
import { ScrollProgress } from "@/components/motion";
import { pick } from "@/lib/i18n";
import { coverOf, loadLearning } from "@/lib/learning";
import { requireUser } from "@/lib/session";
import { isConfigured, supabase } from "@/lib/db";

const KIND_ICON: Record<string, IconName> = { article: "text", video: "play", document: "file", link: "link" };

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ l?: string }> }) {
  const p = await params;
  const { l } = await searchParams;
  const { db, me, locale, t } = await requireUser(p.locale);
  const { list } = await loadLearning(db, me.id, me.role);
  const c = list.find((x) => x.id === p.id);
  if (!c) notFound();
  const lesson = c.lessons.find((x) => x.id === l) ?? c.next ?? c.lessons[0];
  const idx = lesson ? c.lessons.indexOf(lesson) : -1;
  const after = c.lessons.slice(idx + 1).find((x) => x.approval !== "pending_quality");
  const isDone = lesson ? c.done.has(lesson.id) : false;
  const pending = lesson?.approval === "pending_quality";
  const body = lesson ? pick(locale, lesson.body_ar, lesson.body_en) : "";
  const isVideoFile = lesson?.kind === "video" && /\.(mp4|webm)(\?|$)/i.test(lesson.url ?? "");
  // Uploaded files live in a private bucket; a one-hour signed link is made for the viewer.
  let fileUrl: string | null = null;
  if (lesson?.file_path && !pending && isConfigured) {
    const { data } = await (await supabase()).storage.from("lesson-files").createSignedUrl(lesson.file_path, 3600);
    fileUrl = data?.signedUrl ?? null;
  }
  const ext = lesson?.file_path?.split(".").pop()?.toLowerCase() ?? "";

  return (
    <Shell locale={locale} me={me}>
      {c.pct === 100 && <Confetti storageKey={`course-${c.id}`} />}
      <ScrollProgress />
      <Link href={`/${locale}/learn`} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-navy"><Icon name="arrow" flip className="size-4 rotate-180" />{t.library}</Link>
      <header className="relative overflow-hidden rounded-3xl p-6 text-white sm:p-8" style={{ background: coverOf(c.id) }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mark-white.png" alt="" className="pointer-events-none absolute -bottom-10 -end-6 w-48 opacity-15" />
        <p className="text-sm text-white/70">{c.stage ? `${t.stage} ${pick(locale, c.stage.name_ar, c.stage.name_en)}` : t.openToAll}</p>
        <h1 className="mt-1 text-3xl font-bold">{pick(locale, c.title_ar, c.title_en)}</h1>
        {pick(locale, c.summary_ar, c.summary_en) && <p className="mt-2 max-w-2xl text-white/80">{pick(locale, c.summary_ar, c.summary_en)}</p>}
        <div className="mt-5 flex items-center gap-3">
          <div className="h-2 w-48 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-white" style={{ width: `${c.pct}%` }} /></div>
          <bdi className="text-sm font-bold">{c.pct}%</bdi>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <nav aria-label={t.lessons} className="card h-fit p-2! lg:sticky lg:top-20">
          <ol className="space-y-1">
            {c.lessons.map((x, i) => {
              const on = x.id === lesson?.id, ok = c.done.has(x.id);
              return (
                <li key={x.id}>
                  <Link href={`/${locale}/learn/${c.id}?l=${x.id}`} aria-current={on ? "step" : undefined}
                    className="flex items-center gap-3 rounded-2xl p-3 hover:bg-milk aria-[current=step]:bg-navy aria-[current=step]:text-white">
                    <span className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold ${ok ? "bg-royal text-white" : on ? "bg-white/15" : "bg-milk"}`}>
                      {ok ? <Icon name="check" className="size-4" /> : <bdi>{i + 1}</bdi>}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{pick(locale, x.title_ar, x.title_en)}</span>
                      <span className="flex items-center gap-1 text-xs opacity-70"><Icon name={KIND_ICON[x.kind]} className="size-3.5" />{t[`kind_${x.kind}`]}{x.minutes ? <> · <bdi>{x.minutes}</bdi> {t.minutes}</> : null}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>

        {lesson ? (
          <article className="card space-y-6 p-6! sm:p-8!">
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-milk"><Icon name={KIND_ICON[lesson.kind]} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-500">{t[`kind_${lesson.kind}`]}{lesson.minutes ? <> · <bdi>{lesson.minutes}</bdi> {t.minutes}</> : null}</p>
                <h2 className="text-2xl font-bold">{pick(locale, lesson.title_ar, lesson.title_en)}</h2>
              </div>
              <ApprovalBadge status={lesson.approval} t={t} />
            </div>
            {pending ? (
              <p className="rounded-2xl bg-amber-100 p-4 font-semibold text-amber-900">{t.noScore}</p>
            ) : (
              <>
                {isVideoFile && <video controls preload="metadata" className="aspect-video w-full rounded-2xl bg-black" src={lesson.url ?? undefined} />}
                {fileUrl && ["mp4", "webm"].includes(ext) && <video controls preload="metadata" className="aspect-video w-full rounded-2xl bg-black" src={fileUrl} />}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {fileUrl && ["png", "jpg", "jpeg", "webp"].includes(ext) && <img src={fileUrl} alt={pick(locale, lesson.title_ar, lesson.title_en)} className="w-full rounded-2xl" />}
                {fileUrl && ext === "pdf" && <iframe src={fileUrl} title={pick(locale, lesson.title_ar, lesson.title_en)} className="h-[70vh] w-full rounded-2xl border border-line" />}
                {fileUrl && <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="btn-soft gap-2"><Icon name="file" />{t.openFile}</a>}
                {body && <div className="max-w-[65ch] space-y-4 text-[17px] leading-8 whitespace-pre-line">{body}</div>}
                {lesson.url && !isVideoFile && (
                  <a href={lesson.url} target="_blank" rel="noopener noreferrer" className="btn gap-2"><Icon name={KIND_ICON[lesson.kind]} />{t.openResource}</a>
                )}
              </>
            )}
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
              {isDone ? (
                <span className="pop inline-flex min-h-12 items-center gap-2 rounded-xl bg-green-100 px-4 font-semibold text-royal"><Icon name="check" />{t.completed}</span>
              ) : !pending && (
                <form action={completeLesson}>
                  <input type="hidden" name="locale" value={locale} /><input type="hidden" name="lesson" value={lesson.id} />
                  <button className="btn gap-2"><Icon name="check" />{t.markDone}</button>
                </form>
              )}
              {after ? (
                <Link href={`/${locale}/learn/${c.id}?l=${after.id}`} className="btn-soft ms-auto gap-2">{t.nextLesson}<Icon name="arrow" flip className="size-4" /></Link>
              ) : c.pct === 100 && <span className="pop ms-auto inline-flex items-center gap-2 rounded-xl bg-green-100 px-4 py-2 font-semibold text-royal"><Icon name="trophy" />{t.courseDone}</span>}
            </div>
          </article>
        ) : <p className="card text-slate-600">{t.noContent}</p>}
      </div>
    </Shell>
  );
}
