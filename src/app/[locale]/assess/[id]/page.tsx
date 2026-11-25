import { notFound } from "next/navigation";
import { ActionForm } from "@/components/forms";
import { ApprovalBadge, Shell } from "@/components/ui";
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
  return (
    <Shell locale={locale} me={me}>
      <h1 className="text-2xl font-bold">{pick(locale, checklist.title_ar, checklist.title_en)} <ApprovalBadge status={checklist.approval} t={t} /></h1>
      <p>{pick(locale, e.employee.full_name_ar, e.employee.full_name_en)}</p>
      <ActionForm action={submitAssessment} locale={locale} submit={t.submit}>
        <input type="hidden" name="enrollment" value={e.id} />
        <input type="hidden" name="checklist" value={checklist.id} />
        {items.map((i) => (
          <fieldset key={i.id} className="card">
            <legend className="float-start mb-3 w-full font-semibold">
              {i.domain_code && <>{t.domain} {i.domain_code} · </>}{pick(locale, i.prompt_ar, i.prompt_en)}{" "}
              {i.is_critical && <span className="badge bg-red-100 text-red-800">{t.criticalItem}</span>}
            </legend>
            {i.approval === "pending_quality" ? <p className="clear-both"><ApprovalBadge status={i.approval} t={t} /> {t.noScore}</p> : (
              <div className="clear-both space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  {([["meets", t.meets], ["does_not_meet", t.doesNotMeet]] as const).map(([v, label]) => (
                    <label key={v} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 has-checked:border-navy has-checked:bg-milk">
                      <input type="radio" name={`r_${i.id}`} value={v} required className="size-5" />{label}
                    </label>
                  ))}
                </div>
                <input className="field" name={`n_${i.id}`} placeholder={t.note} aria-label={t.note} maxLength={500} />
              </div>
            )}
          </fieldset>
        ))}
      </ActionForm>
    </Shell>
  );
}
