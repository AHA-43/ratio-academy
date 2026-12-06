import { Icon } from "@/components/icons";
import { ActionForm } from "@/components/forms";
import { Shell, PageHeader } from "@/components/ui";
import { importBranchesCsv, importCsv } from "@/lib/actions";
import { requireUser } from "@/lib/session";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { me, locale, t } = await requireUser((await params).locale, ["admin"]);
  return (
    <Shell locale={locale} me={me}>
      <PageHeader icon="upload" tone="camel" title={t.import} lead={t.csvAtomic} />
      <section className="card space-y-4">
        <h2 className="text-xl font-bold"><bdi className="text-camel">1.</bdi> {t.importBranches}</h2>
        <p>{t.branchesCsvHelp}</p>
        <a href="/templates/branches.csv" download className="btn-soft gap-2 text-sm"><Icon name="download" className="size-4" />{t.downloadTemplate}</a>
        <p>{t.csvAtomic}</p>
        <ActionForm action={importBranchesCsv} locale={locale} submit={t.importBtn} okText={t.importedBranches}>
          <label className="block space-y-1"><span>{t.csvFile}</span>
            <input className="field py-2" type="file" name="file" accept=".csv,text/csv" required /></label>
        </ActionForm>
      </section>
      <section className="card space-y-4">
        <h2 className="text-xl font-bold"><bdi className="text-camel">2.</bdi> {t.importEmployees}</h2>
        <p>{t.csvHelp}</p>
        <p className="text-sm text-slate-600">{t.stageCodesHelp}</p>
        <a href="/templates/employees.csv" download className="btn-soft gap-2 text-sm"><Icon name="download" className="size-4" />{t.downloadTemplate}</a>
        <p>{t.csvAtomic}</p>
        <ActionForm action={importCsv} locale={locale} submit={t.importBtn} okText={t.imported}>
          <label className="block space-y-1"><span>{t.csvFile}</span>
            <input className="field py-2" type="file" name="file" accept=".csv,text/csv" required /></label>
        </ActionForm>
      </section>
    </Shell>
  );
}
