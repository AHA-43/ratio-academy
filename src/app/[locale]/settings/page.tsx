import { ActionForm } from "@/components/forms";
import { ApprovalBadge, DraftNotice, Shell, PageHeader } from "@/components/ui";
import { addBranch, saveSettings, setRegionScope } from "@/lib/actions";
import { pick } from "@/lib/i18n";
import { requireUser } from "@/lib/session";
import type { Branch, Domain, Region, Settings } from "@/lib/types";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { db, me, locale, t } = await requireUser((await params).locale, ["admin"]);
  const [[s], branches, domains, regions] = await Promise.all([
    db.select<Settings>("academy_settings"), db.select<Branch>("branches"), db.select<Domain>("domains"), db.select<Region>("regions")]);
  const fields = [["course_days", t.courseDays, s.course_days, 1, 365, 1], ["theory_pass", t.theoryPass, s.theory_pass, 0, 100, 0.01],
    ["field_pass", t.fieldPass, s.field_pass, 0, 100, 0.01], ["critical_pass", t.criticalPass, s.critical_pass, 0, 100, 0.01]] as const;
  return (
    <Shell locale={locale} me={me}>
      <PageHeader icon="sliders" title={t.settings} />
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
        <p className="text-slate-600"><bdi>{branches.length}</bdi> {t.branches} · <bdi>{regions.length}</bdi> {t.regions}</p>
        <div className="max-h-72 overflow-auto rounded-xl border border-line">
          <table className="w-full text-start text-sm">
            <thead className="sticky top-0 bg-milk"><tr><th className="p-2 text-start">{t.code}</th><th className="p-2 text-start">{t.name}</th><th className="p-2 text-start">{t.region}</th></tr></thead>
            <tbody>{branches.map((b) => { const g = regions.find((r) => r.id === b.region_id); return (
              <tr key={b.id} className="border-t border-line"><td className="p-2"><bdi>{b.code}</bdi></td><td className="p-2">{pick(locale, b.name_ar, b.name_en)}</td>
                <td className="p-2">{g ? pick(locale, g.name_ar, g.name_en) : <span className="text-slate-500">{t.noRegion}</span>}</td></tr>); })}</tbody>
          </table>
        </div>
        <ActionForm action={addBranch} locale={locale} submit={t.add} okText={t.saved}>
          <div className="grid gap-4 sm:grid-cols-3">
            {([["code", t.code, true], ["name_ar", t.nameAr, true], ["name_en", t.nameEn, false]] as const).map(([n, label, req]) => (
              <label key={n} className="space-y-1"><span>{label}</span><input className="field" name={n} required={req} /></label>
            ))}
          </div>
        </ActionForm>
      </section>
      <section className="card space-y-3">
        <h2 className="text-xl font-bold">{t.regionalScope}</h2>
        <p className="text-slate-600">{t.regionalScopeHelp}</p>
        <ActionForm action={setRegionScope} locale={locale} submit={t.save} okText={t.saved}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1"><span>{t.employeeNo}</span><input className="field" name="employee_no" dir="ltr" required /></label>
            <label className="space-y-1"><span>{t.region}</span>
              <select name="region" className="field"><option value="">{t.noRegion}</option>
                {regions.map((r) => <option key={r.id} value={r.code}>{pick(locale, r.name_ar, r.name_en)}</option>)}</select></label>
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
