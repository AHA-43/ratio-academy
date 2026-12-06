import Link from "next/link";
import { DraftNotice, ReadinessBadge, Shell, PageHeader } from "@/components/ui";
import { Ring, Segments } from "@/components/viz";
import { pick } from "@/lib/i18n";
import { Icon } from "@/components/icons";
import { domainScores } from "@/lib/readiness";
import type { Assessment, Domain, FieldResult, Item } from "@/lib/types";
import type { Readiness } from "@/lib/readiness";
import { loadEnrollments, requireUser } from "@/lib/session";

const avg = (v: (number | null)[]) => {
  const x = v.filter((n): n is number => n !== null);
  return x.length ? Math.round(x.reduce((a, b) => a + b, 0) / x.length) : null;
};

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ r?: string; q?: string; view?: string }> }) {
  const { db, me, locale, t } = await requireUser((await params).locale, ["supervisor", "admin"]);
  const { r, q, view } = await searchParams;
  const matrix = view === "matrix";
  const { list, settings } = await loadEnrollments(db);
  const count = (k: Readiness) => list.filter((e) => e.readiness === k).length;
  const filter = (["fully", "partially", "not"] as const).find((k) => k === r);
  const needle = (q ?? "").trim().toLowerCase();
  const shown = list.filter((e) => (!filter || e.readiness === filter)
    && (!needle || `${e.employee.full_name_ar} ${e.employee.full_name_en ?? ""}`.toLowerCase().includes(needle)));
  const tiles = [[t.theory, avg(list.map((e) => e.scores.theory)), settings.theory_pass], [t.field, avg(list.map((e) => e.scores.field)), settings.field_pass]] as const;
  const chip = (key: string | undefined, label: string) => (
    <Link key={label} href={`/${locale}/team?${new URLSearchParams({ ...(key ? { r: key } : {}), ...(matrix ? { view: "matrix" } : {}) })}`} aria-current={filter === key || (!filter && !key) ? "page" : undefined}
      className="badge border border-line bg-white px-4 py-2 text-sm aria-[current=page]:border-navy aria-[current=page]:bg-navy aria-[current=page]:text-white">{label}</Link>
  );
  return (
    <Shell locale={locale} me={me}>
      <PageHeader icon="users" title={t.team} lead={t.cohort} />
      <DraftNotice settings={settings} t={t} />
      <section className="card space-y-4" aria-label={t.cohort}>
        <div className="flex flex-wrap items-center gap-6">
          <div><p className="text-sm text-slate-600">{t.traineesCount}</p><p className="text-4xl font-bold"><bdi>{list.length}</bdi></p></div>
          {tiles.map(([label, v, pass]) => (
            <div key={label} className="flex items-center gap-3">
              <Ring value={v} pass={pass} size={64} stroke={7}><span className="text-sm font-bold">{v === null ? "—" : <bdi>{v}%</bdi>}</span></Ring>
              <div><p className="font-semibold">{label}</p><p className="text-xs text-slate-600">{t.average}</p></div>
            </div>
          ))}
        </div>
        <Segments parts={[{ label: t.fully, n: count("fully"), cls: "bg-royal" }, { label: t.partially, n: count("partially"), cls: "bg-camel" }, { label: t.not, n: count("not"), cls: "bg-danger" }]} />
      </section>
      <div className="flex flex-wrap items-center gap-2">
        {chip(undefined, t.all)}{chip("fully", t.fully)}{chip("partially", t.partially)}{chip("not", t.not)}
        <form className="ms-auto"><input className="field w-56!" type="search" name="q" defaultValue={q} placeholder={t.search} aria-label={t.search} />
          {filter && <input type="hidden" name="r" value={filter} />}{matrix && <input type="hidden" name="view" value="matrix" />}</form>
        <div className="flex rounded-full border border-line bg-white p-1" role="group" aria-label={t.skillsMatrix}>
          <Link href={`/${locale}/team${filter ? `?r=${filter}` : ""}`} aria-current={!matrix ? "page" : undefined} aria-label={t.team} className="grid size-9 place-items-center rounded-full aria-[current=page]:bg-navy aria-[current=page]:text-white"><Icon name="list" className="size-[18px]" /></Link>
          <Link href={`/${locale}/team?${new URLSearchParams({ ...(filter ? { r: filter } : {}), view: "matrix" })}`} aria-current={matrix ? "page" : undefined} aria-label={t.skillsMatrix} className="grid size-9 place-items-center rounded-full aria-[current=page]:bg-navy aria-[current=page]:text-white"><Icon name="grid" className="size-[18px]" /></Link>
        </div>
      </div>
      {matrix && <Matrix db={db} shown={shown} locale={locale} t={t} />}
      <ul className={`space-y-3 ${matrix ? "hidden" : ""}`}>
        {shown.map((e, i) => (
          <li key={e.id} className="card rise flex flex-wrap items-center gap-4" style={{ ["--i" as string]: Math.min(i, 8) }}>
            <span className="grid size-11 place-items-center rounded-full bg-navy font-bold text-white" aria-hidden>{(pick(locale, e.employee.full_name_ar, e.employee.full_name_en)).trim().charAt(0)}</span>
            <div>
              <p className="font-bold">{pick(locale, e.employee.full_name_ar, e.employee.full_name_en)}</p>
              <p className="text-sm text-slate-600">{pick(locale, e.stage.name_ar, e.stage.name_en)} · {pick(locale, e.branch?.name_ar ?? null, e.branch?.name_en ?? null)}</p>
            </div>
            <div className="ms-auto flex flex-wrap items-center gap-4">
              <ReadinessBadge value={e.readiness} settings={settings} t={t} />
              <Link className="btn-soft" href={`/${locale}/trainee/${e.id}`}>{t.view}</Link>
            </div>
          </li>
        ))}
      </ul>
      {!shown.length && (me.role === "admin" && !list.length ? (
        <div className="card flex flex-col items-center gap-4 py-10 text-center">
          <span className="grid size-16 place-items-center rounded-2xl bg-milk text-navy"><Icon name="upload" className="size-8" /></span>
          <h2 className="text-xl font-bold">{t.noTraineesYet}</h2>
          <p className="max-w-md text-slate-600">{t.noTraineesHow}</p>
          <Link href={`/${locale}/import`} className="btn gap-2"><Icon name="upload" />{t.import}</Link>
        </div>
      ) : <p className="card">{t.empty}</p>)}
    </Shell>
  );
}

async function Matrix({ db, shown, locale, t }: { db: Awaited<ReturnType<typeof requireUser>>["db"]; shown: Awaited<ReturnType<typeof loadEnrollments>>["list"]; locale: "ar" | "en"; t: Awaited<ReturnType<typeof requireUser>>["t"] }) {
  const [assessments, results, items, domains] = await Promise.all([
    db.select<Assessment>("field_assessments"), db.select<FieldResult>("field_results"), db.select<Item>("checklist_items"), db.select<Domain>("domains")]);
  const codes = "ABCDEFGH".split("");
  const rows = shown.map((e) => {
    const latest = e.checklists.flatMap((c) => assessments.filter((a) => a.enrollment_id === e.id && a.checklist_id === c.id)
      .sort((a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at)).slice(0, 1));
    return { e, d: domainScores(items, results.filter((r) => latest.some((a) => a.id === r.assessment_id))) };
  });
  // Red below 50, camel to 89, green at 90 and above; empty when not assessed.
  const tone = (v: number | null) => v === null ? "bg-milk text-slate-400" : v >= 90 ? "bg-royal text-white" : v >= 70 ? "bg-[#6f8f5c] text-white" : v >= 50 ? "bg-camel text-white" : "bg-danger text-white";
  return (
    <section className="card space-y-3">
      <div><h2 className="text-xl font-bold">{t.skillsMatrix}</h2><p className="text-sm text-slate-600">{t.skillsLead}</p></div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] border-separate border-spacing-1 text-sm">
          <thead><tr>
            <th scope="col" className="p-2 text-start font-semibold text-slate-600">{t.name}</th>
            {codes.map((c) => { const d = domains.find((x) => x.code === c); return <th key={c} scope="col" title={d ? pick(locale, d.name_ar, d.name_en) || undefined : undefined} className="w-14 p-2 text-center font-bold">{c}</th>; })}
          </tr></thead>
          <tbody className="tabular">
            {rows.map(({ e, d }) => (
              <tr key={e.id}>
                <th scope="row" className="p-2 text-start font-semibold"><Link href={`/${locale}/trainee/${e.id}`} className="hover:underline">{pick(locale, e.employee.full_name_ar, e.employee.full_name_en)}</Link></th>
                {codes.map((c) => <td key={c} className={`h-11 rounded-lg text-center font-bold ${tone(d[c])}`}><bdi>{d[c] ?? "·"}</bdi></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
        {[["bg-danger", "< 50"], ["bg-camel", "50–69"], ["bg-[#6f8f5c]", "70–89"], ["bg-royal", "≥ 90"]].map(([c, l]) => <span key={l} className="inline-flex items-center gap-1"><span className={`size-3 rounded ${c}`} /><bdi dir="ltr">{l}</bdi></span>)}
      </p>
    </section>
  );
}
