import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/forms";
import { Icon } from "@/components/icons";
import { QuizBar } from "@/components/quiz";
import { ApprovalBadge, PageHeader, Shell } from "@/components/ui";
import { submitAssessment } from "@/lib/actions";
import { pick } from "@/lib/i18n";
import { loadEnrollments, requireUser } from "@/lib/session";
import type { Item } from "@/lib/types";

export default async function Page({ params, searchParams }: {
  params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ e?: string }>;
}) {
  const p = await params;
  const { e: enrollmentId } = await searchParams;
  const { db, me, locale, t } = await requireUser(p.locale, ["supervisor", "admin"]);
  const { list } = await loadEnrollments(db);
  const e = list.find((x) => x.id === enrollmentId);
  const checklist = e?.checklists.find((x) => x.id === p.id);
  if (!e || !checklist) notFound();
  const items = (await db.select<Item>("checklist_items", { checklist_id: checklist.id })).sort((a, b) => a.sort - b.sort);
  const scorable = items.filter((i) => i.approval !== "pending_quality").length;
  const options = [["meets", t.meets, "check", "has-checked:border-royal has-checked:bg-royal"], ["does_not_meet", t.doesNotMeet, "x", "has-checked:border-danger has-checked:bg-danger"]] as const;
  return (
    <Shell locale={locale} me={me}>
      <Link href={`/${locale}/trainee/${e.id}`} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-navy"><Icon name="arrow" flip className="size-4 rotate-180" />{pick(locale, e.employee.full_name_ar, e.employee.full_name_en)}</Link>
      <PageHeader icon="badge" tone="royal" eyebrow={`${t.field} · ${pick(locale, e.employee.full_name_ar, e.employee.full_name_en)}`}
        title={pick(locale, checklist.title_ar, checklist.title_en)}><ApprovalBadge status={checklist.approval} t={t} /></PageHeader>
      <ActionForm action={submitAssessment} locale={locale} submit={t.submit}
        bar={<QuizBar total={scorable} prefix="r_" label={t.items} submit={t.submit} />}>
        <input type="hidden" name="enrollment" value={e.id} />
        <input type="hidden" name="checklist" value={checklist.id} />
        {items.map((i, n) => (
          <fieldset key={i.id} className={`card space-y-3 ${i.is_critical ? "border-s-4 border-s-danger" : ""}`}>
            <legend className="float-start mb-1 flex w-full flex-wrap items-center gap-2 font-semibold">
              <span className="grid size-8 place-items-center rounded-lg bg-milk text-sm font-bold"><bdi>{n + 1}</bdi></span>
              {i.domain_code && <span className="badge bg-milk">{t.domain} {i.domain_code}</span>}
              <span className="min-w-0 flex-1">{pick(locale, i.prompt_ar, i.prompt_en)}</span>
              {i.is_critical && <span className="badge inline-flex items-center gap-1 bg-red-100 text-red-800"><Icon name="alert" className="size-3.5" />{t.criticalItem}</span>}
            </legend>
            {i.approval === "pending_quality" ? <p className="clear-both"><ApprovalBadge status={i.approval} t={t} /> {t.noScore}</p> : (
              <div className="clear-both space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  {options.map(([v, label, icon, on]) => (
                    <label key={v} className={`group flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-line font-semibold transition duration-200 hover:bg-milk active:scale-[0.98] has-checked:text-white ${on}`}>
                      <input type="radio" name={`r_${i.id}`} value={v} required className="size-5 accent-white" />
                      <Icon name={icon} className="size-5" />{label}
                    </label>
                  ))}
                </div>
                <input className="field min-h-11!" name={`n_${i.id}`} placeholder={t.note} aria-label={t.note} maxLength={500} />
              </div>
            )}
          </fieldset>
        ))}
      </ActionForm>
    </Shell>
  );
}
