import { Icon } from "@/components/icons";
import { DraftNotice, Shell } from "@/components/ui";
import { Ring } from "@/components/viz";
import { pick } from "@/lib/i18n";
import { loadReports } from "@/lib/reports";
import { requireUser } from "@/lib/session";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { db, me, locale, t } = await requireUser((await params).locale, ["admin"]);
  const r = await loadReports(db);
  const fully = r.list.filter((e) => e.readiness === "fully").length;
  const tiles = [
    [t.readyRate, r.list.length ? Math.round((100 * fully) / r.list.length) : null, undefined],
    [t.theory, r.theory, r.settings.theory_pass], [t.field, r.field, r.settings.field_pass],
    [t.completionRate, r.completion, undefined], [t.attendance, r.attendance, undefined],
  ] as const;
  const table = (rows: typeof r.byBranch | typeof r.byRegion, head: string) => (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[34rem] text-sm">
        <thead className="bg-milk text-slate-600"><tr>
          <th scope="col" className="p-3 text-start">{head}</th><th scope="col" className="p-3 text-end">{t.traineesCount}</th>
          <th scope="col" className="p-3 text-start">{t.readyRate}</th><th scope="col" className="p-3 text-end">{t.theory}</th><th scope="col" className="p-3 text-end">{t.field}</th>
        </tr></thead>
        <tbody className="tabular">
          {rows.map((x) => (
            <tr key={x.key} className="border-t border-line">
              <th scope="row" className="p-3 text-start font-semibold">{x.label ? pick(locale, x.label.name_ar, x.label.name_en) : "—"}</th>
              <td className="p-3 text-end"><bdi>{x.n}</bdi></td>
              <td className="p-3"><div className="flex items-center gap-2"><div className="h-2 w-24 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-royal" style={{ width: `${(100 * x.fully) / x.n}%` }} /></div><bdi>{Math.round((100 * x.fully) / x.n)}%</bdi></div></td>
              <td className="p-3 text-end"><bdi>{x.theory ?? "—"}{x.theory !== null && "%"}</bdi></td>
              <td className="p-3 text-end"><bdi>{x.field ?? "—"}{x.field !== null && "%"}</bdi></td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={5} className="p-6 text-center text-slate-500">{t.empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
  return (
    <Shell locale={locale} me={me}>
      <header className="flex flex-wrap items-end gap-4">
        <div className="space-y-1"><p className="text-sm font-semibold text-corn">{t.reports}</p><h1 className="text-3xl font-bold">{t.reports}</h1><p className="text-slate-600">{t.reportsLead}</p></div>
        <a href={`/${locale}/reports/export`} className="btn ms-auto gap-2" download><Icon name="download" />{t.exportCsv}</a>
      </header>
      <DraftNotice settings={r.settings} t={t} />
      <section className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {tiles.map(([label, v, pass]) => (
          <div key={label} className="card flex flex-col items-center gap-2 text-center">
            <Ring value={v} pass={pass} size={88} stroke={8}><bdi className="text-lg font-bold">{v === null ? "—" : `${v}%`}</bdi></Ring>
            <p className="text-sm font-semibold">{label}</p>
          </div>
        ))}
      </section>
      <section className="card space-y-3"><h2 className="text-xl font-bold">{t.byRegion}</h2>{table(r.byRegion, t.region)}</section>
      <section className="card space-y-3"><h2 className="text-xl font-bold">{t.byBranch}</h2>{table(r.byBranch, t.branch)}</section>
      <section className="card space-y-3">
        <h2 className="text-xl font-bold">{t.missedItems}</h2>
        {r.missed.length ? (
          <ol className="space-y-2">
            {r.missed.map(({ item, n, checklist }, i) => (
              <li key={item.id} className="flex items-center gap-3 rounded-2xl bg-milk p-3">
                <bdi className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-sm font-bold">{i + 1}</bdi>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{pick(locale, item.prompt_ar, item.prompt_en)} {item.is_critical && <span className="badge bg-red-100 text-red-800">{t.criticalItem}</span>}</p>
                  <p className="text-xs text-slate-500">{checklist && pick(locale, checklist.title_ar, checklist.title_en)}{item.domain_code && ` · ${t.domain} ${item.domain_code}`}</p>
                </div>
                <span className="text-end"><bdi className="tabular text-xl font-bold text-danger">{n}</bdi><span className="block text-xs text-slate-500">{t.misses}</span></span>
              </li>
            ))}
          </ol>
        ) : <p className="text-slate-500">{t.empty}</p>}
      </section>
    </Shell>
  );
}
