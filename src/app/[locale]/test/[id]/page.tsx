import { notFound } from "next/navigation";
import { ActionForm } from "@/components/forms";
import { ApprovalBadge, Shell } from "@/components/ui";
import { submitTest } from "@/lib/actions";
import { pick } from "@/lib/i18n";
import { loadEnrollments, requireUser } from "@/lib/session";
import type { Question } from "@/lib/types";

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
  return (
    <Shell locale={locale} me={me}>
      <h1 className="text-2xl font-bold">{pick(locale, test.title_ar, test.title_en)} <ApprovalBadge status={test.approval} t={t} /></h1>
      <ActionForm action={submitTest} locale={locale} submit={t.submit}>
        <input type="hidden" name="enrollment" value={e.id} />
        <input type="hidden" name="test" value={test.id} />
        {questions.map((q) => (
          <fieldset key={q.id} className="card space-y-2">
            <legend className="float-start mb-2 w-full font-semibold">
              {q.domain_code && <>{t.domain} {q.domain_code} · </>}{pick(locale, q.prompt_ar, q.prompt_en)}
            </legend>
            {q.approval === "pending_quality" ? <p className="clear-both"><ApprovalBadge status={q.approval} t={t} /> {t.noScore}</p>
              : q.options.map((o) => (
                <label key={o.id} className="clear-both flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 has-checked:border-navy has-checked:bg-milk">
                  <input type="radio" name={`q_${q.id}`} value={o.id} required className="size-5" />{pick(locale, o.ar, o.en ?? null)}
                </label>
              ))}
          </fieldset>
        ))}
      </ActionForm>
    </Shell>
  );
}
