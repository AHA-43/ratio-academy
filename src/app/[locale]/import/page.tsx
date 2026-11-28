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
        <p>{t.csvHelp}</p>
        <p>{t.csvAtomic}</p>
        <ActionForm action={importCsv} locale={locale} submit={t.importBtn} okText={t.imported}>
          <label className="block space-y-1"><span>{t.csvFile}</span>
            <input className="field py-2" type="file" name="file" accept=".csv,text/csv" required /></label>
        </ActionForm>
      </section>
      <section className="card space-y-4">
        <h2 className="text-xl font-bold">{t.importBranches}</h2>
        <p>{t.branchesCsvHelp}</p>
        <p>{t.csvAtomic}</p>
        <ActionForm action={importBranchesCsv} locale={locale} submit={t.importBtn} okText={t.importedBranches}>
          <label className="block space-y-1"><span>{t.csvFile}</span>
            <input className="field py-2" type="file" name="file" accept=".csv,text/csv" required /></label>
        </ActionForm>
      </section>
    </Shell>
  );
}
