import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/forms";
import { ApprovalBadge, Shell } from "@/components/ui";
import { addItem, addQuestion, togglePublish } from "@/lib/actions";
import { pick } from "@/lib/i18n";
import { requireUser } from "@/lib/session";
import { CourseEditor } from "@/components/course-editor";
import type { Content, Domain, Item, Question } from "@/lib/types";

export default async function Page({ params }: { params: Promise<{ locale: string; kind: string; id: string }> }) {
  const p = await params;
  const ctx = await requireUser(p.locale, ["admin"]);
  const { db, me, locale, t } = ctx;
  if (p.kind === "course") return <CourseEditor ctx={ctx} id={p.id} />;
  if (p.kind !== "theory_test" && p.kind !== "checklist") notFound();
  const isTest = p.kind === "theory_test";
  const [parent] = await db.select<Content>(isTest ? "theory_tests" : "checklists", { id: p.id });
  if (!parent) notFound();
  const [rows, domains, keys] = await Promise.all([
    isTest ? db.select<Question>("questions", { test_id: p.id }) : db.select<Item>("checklist_items", { checklist_id: p.id }),
    db.select<Domain>("domains"), isTest ? db.select<{ question_id: string; correct_option: string }>("question_keys") : Promise.resolve([]),
  ]);
  rows.sort((a, b) => a.sort - b.sort);
  domains.sort((a, b) => a.code.localeCompare(b.code));
  const domainSelect = (
    <label className="space-y-1"><span>{t.domain}</span>
      <select name="domain" className="field"><option value="">{t.noDomain}</option>
        {domains.map((d) => <option key={d.code} value={d.code}>{d.code}{d.name_ar ? ` · ${pick(locale, d.name_ar, d.name_en)}` : ""}</option>)}</select></label>
  );
  return (
    <Shell locale={locale} me={me}>
      <Link href={`/${locale}/content`} className="hover:underline">{t.back}</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{pick(locale, parent.title_ar, parent.title_en)}</h1>
        <ApprovalBadge status={parent.approval} t={t} />
        <form action={togglePublish} className="ms-auto">
          <input type="hidden" name="locale" value={locale} /><input type="hidden" name="kind" value={p.kind} /><input type="hidden" name="id" value={p.id} />
          <input type="hidden" name="publish" value={parent.is_published ? "0" : "1"} />
          <button className={parent.is_published ? "btn-soft" : "btn"}>{parent.is_published ? t.unpublish : t.publish}</button>
        </form>
      </div>
      <p className="text-slate-600">{parent.is_published ? t.published : t.unpublished} · {t.draftOnly}</p>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">{isTest ? t.questions : t.items} <bdi className="text-slate-500">({rows.length})</bdi></h2>
        {rows.length ? (
          <ol className="space-y-2">
            {rows.map((r, i) => (
              <li key={r.id} className="card space-y-2">
                <p className="flex flex-wrap items-center gap-2 font-semibold"><bdi className="text-slate-500">{i + 1}.</bdi> {r.domain_code && <span className="badge bg-milk">{t.domain} {r.domain_code}</span>}
                  {pick(locale, r.prompt_ar, r.prompt_en)} {"is_critical" in r && r.is_critical && <span className="badge bg-red-100 text-red-800">{t.criticalItem}</span>}
                  <ApprovalBadge status={r.approval} t={t} /></p>
                {"options" in r && (
                  <ul className="grid gap-1 sm:grid-cols-2">
                    {r.options.map((o) => {
                      const ok = keys.find((k) => k.question_id === r.id)?.correct_option === o.id;
                      return <li key={o.id} className={`rounded-lg px-3 py-1.5 text-sm ${ok ? "bg-green-100 font-semibold text-royal" : "bg-milk"}`}>{ok && "✓ "}{pick(locale, o.ar, o.en ?? null)}</li>;
                    })}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        ) : <p className="card text-slate-600">{t.noContent}</p>}
      </section>
      <section className="card space-y-4">
        <h2 className="text-xl font-bold">{isTest ? t.addQuestion : t.addItem}</h2>
        {isTest ? (
          <ActionForm action={addQuestion} locale={locale} submit={t.add} okText={t.saved}>
            <input type="hidden" name="parent" value={p.id} />
            <div className="grid gap-4 sm:grid-cols-3">
              {domainSelect}
              <label className="space-y-1 sm:col-span-1"><span>{t.promptAr}</span><textarea name="prompt_ar" className="field py-2" rows={2} required /></label>
              <label className="space-y-1"><span>{t.promptEn}</span><textarea name="prompt_en" className="field py-2" dir="ltr" rows={2} /></label>
            </div>
            <fieldset className="space-y-2"><legend className="text-sm text-slate-600">{t.optionsHint}</legend>
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="grid items-center gap-2 sm:grid-cols-[auto_1fr_1fr]">
                  <label className="flex items-center gap-2 text-sm"><input type="radio" name="correct" value={n} defaultChecked={n === 1} className="size-5" />{t.correctOne}</label>
                  <input name={`opt_ar_${n}`} className="field" placeholder={`${t.optionN} ${n}`} aria-label={`${t.optionN} ${n}`} required={n <= 2} />
                  <input name={`opt_en_${n}`} className="field" dir="ltr" placeholder={`${t.optionN} ${n} (EN)`} aria-label={`${t.optionN} ${n} (EN)`} />
                </div>
              ))}
            </fieldset>
          </ActionForm>
        ) : (
          <ActionForm action={addItem} locale={locale} submit={t.add} okText={t.saved}>
            <input type="hidden" name="parent" value={p.id} />
            <div className="grid gap-4 sm:grid-cols-3">
              {domainSelect}
              <label className="space-y-1"><span>{t.promptAr}</span><textarea name="prompt_ar" className="field py-2" rows={2} required /></label>
              <label className="space-y-1"><span>{t.promptEn}</span><textarea name="prompt_en" className="field py-2" dir="ltr" rows={2} /></label>
            </div>
            <label className="flex items-center gap-3"><input type="checkbox" name="critical" className="size-5" />{t.criticalCheck}</label>
          </ActionForm>
        )}
      </section>
    </Shell>
  );
}
