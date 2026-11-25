import { ActionForm } from "@/components/forms";
import { ApprovalBadge, DraftNotice, Shell } from "@/components/ui";
import { addBranch, saveSettings } from "@/lib/actions";
import { pick } from "@/lib/i18n";
import { requireUser } from "@/lib/session";
import type { Branch, Domain, Settings } from "@/lib/types";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { db, me, locale, t } = await requireUser((await params).locale, ["admin"]);
  const [[s], branches, domains] = await Promise.all([
    db.select<Settings>("academy_settings"), db.select<Branch>("branches"), db.select<Domain>("domains")]);
  const fields = [["course_days", t.courseDays, s.course_days, 1, 365, 1], ["theory_pass", t.theoryPass, s.theory_pass, 0, 100, 0.01],
    ["field_pass", t.fieldPass, s.field_pass, 0, 100, 0.01], ["critical_pass", t.criticalPass, s.critical_pass, 0, 100, 0.01]] as const;
  return (
    <Shell locale={locale} me={me}>
      <h1 className="text-2xl font-bold">{t.settings}</h1>
      <DraftNotice settings={s} t={t} />
      <section className="card">
        <ActionForm action={saveSettings} locale={locale} submit={t.save} okText={t.saved}>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map(([name, label, value, min, max, step]) => (
              <label key={name} className="space-y-1"><span>{label}</span>
                <input className="field" type="number" name={name} defaultValue={value} min={min} max={max} step={step} required /></label>
            ))}
          </div>
          <p className="text-sm text-slate-600">{t.courseDaysNote} {t.resetsDraft}</p>
        </ActionForm>
      </section>
      <section className="card space-y-4">
        <h2 className="text-xl font-bold">{t.branches}</h2>
        <ul>{branches.map((b) => <li key={b.id}><bdi>{b.code}</bdi> · {pick(locale, b.name_ar, b.name_en)}</li>)}</ul>
        <ActionForm action={addBranch} locale={locale} submit={t.add} okText={t.saved}>
          <div className="grid gap-4 sm:grid-cols-3">
            {([["code", t.code, true], ["name_ar", t.nameAr, true], ["name_en", t.nameEn, false]] as const).map(([n, label, req]) => (
              <label key={n} className="space-y-1"><span>{label}</span><input className="field" name={n} required={req} /></label>
            ))}
          </div>
        </ActionForm>
      </section>
      <section className="card space-y-3">
        <h2 className="text-xl font-bold">{t.domainsTitle}</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {domains.sort((a, b) => a.code.localeCompare(b.code)).map((d) => (
            <li key={d.code}>{t.domain} {d.code}: {pick(locale, d.name_ar, d.name_en) || t.domainUnnamed} <ApprovalBadge status={d.approval} t={t} /></li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}
