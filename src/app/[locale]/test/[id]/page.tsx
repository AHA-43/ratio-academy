import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/forms";
import { Icon } from "@/components/icons";
import { QuizBar } from "@/components/quiz";
import { ApprovalBadge, PageHeader, Shell } from "@/components/ui";
import { submitTest } from "@/lib/actions";
import { pick } from "@/lib/i18n";
import { loadEnrollments, requireUser } from "@/lib/session";
import type { Question } from "@/lib/types";

const LETTERS = { ar: ["أ", "ب", "ج", "د"], en: ["A", "B", "C", "D"] };

export default async function Page({ params, searchParams }: {
  params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ e?: string }>;
}) {
  const p = await params;
  const { e: enrollmentId } = await searchParams;
  const { db, me, locale, t } = await requireUser(p.locale, ["trainee"]);
  const { list } = await loadEnrollments(db, { employee_id: me.id });
  const e = list.find((x) => x.id === enrollmentId);
  const test = e?.tests.find((x) => x.id === p.id);
  if (!e || !test) notFound();
  const questions = (await db.select<Question>("questions", { test_id: test.id })).sort((a, b) => a.sort - b.sort);
  const answerable = questions.filter((q) => q.approval !== "pending_quality").length;
  return (
    <Shell locale={locale} me={me}>
      <Link href={`/${locale}`} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-navy"><Icon name="arrow" flip className="size-4 rotate-180" />{t.back}</Link>
      <PageHeader icon="book" tone="corn" eyebrow={t.theory} title={pick(locale, test.title_ar, test.title_en)}
        lead={`${answerable} ${t.questions}`}><ApprovalBadge status={test.approval} t={t} /></PageHeader>
      <ActionForm action={submitTest} locale={locale} submit={t.submit}
        bar={<QuizBar total={answerable} prefix="q_" label={t.questions} submit={t.submit} />}>
        <input type="hidden" name="enrollment" value={e.id} />
        <input type="hidden" name="test" value={test.id} />
        {questions.map((q, i) => (
          <fieldset key={q.id} className="card space-y-4 p-5! sm:p-6!">
            <legend className="float-start mb-1 flex w-full items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-navy text-sm font-bold text-white"><bdi>{i + 1}</bdi></span>
              <span className="min-w-0 flex-1 space-y-1 pt-1">
                {q.domain_code && <span className="badge bg-milk">{t.domain} {q.domain_code}</span>}
                <span className="block text-lg font-semibold leading-relaxed">{pick(locale, q.prompt_ar, q.prompt_en)}</span>
              </span>
            </legend>
            {q.approval === "pending_quality" ? <p className="clear-both"><ApprovalBadge status={q.approval} t={t} /> {t.noScore}</p> : (
              <div className="clear-both grid gap-3 sm:grid-cols-2">
                {q.options.map((o, n) => (
                  <label key={o.id} className="group flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-line px-4 py-3 transition duration-200 hover:border-navy/40 hover:bg-milk/60 active:scale-[0.99] has-checked:border-navy has-checked:bg-navy has-checked:text-white">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-milk font-bold text-navy transition group-has-checked:bg-white">{LETTERS[locale][n] ?? n + 1}</span>
                    <span className="min-w-0 flex-1 font-medium">{pick(locale, o.ar, o.en ?? null)}</span>
                    <input type="radio" name={`q_${q.id}`} value={o.id} required className="size-5 accent-camel" />
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        ))}
      </ActionForm>
    </Shell>
  );
}
