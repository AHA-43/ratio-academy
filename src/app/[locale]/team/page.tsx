import Link from "next/link";
import { DraftNotice, ReadinessBadge, Shell } from "@/components/ui";
import { Ring, Segments } from "@/components/viz";
import { pick } from "@/lib/i18n";
import type { Readiness } from "@/lib/readiness";
import { loadEnrollments, requireUser } from "@/lib/session";

const avg = (v: (number | null)[]) => {
  const x = v.filter((n): n is number => n !== null);
  return x.length ? Math.round(x.reduce((a, b) => a + b, 0) / x.length) : null;
};

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ r?: string; q?: string }> }) {
  const { db, me, locale, t } = await requireUser((await params).locale, ["supervisor", "admin"]);
  const { r, q } = await searchParams;
  const { list, settings } = await loadEnrollments(db);
  const count = (k: Readiness) => list.filter((e) => e.readiness === k).length;
  const filter = (["fully", "partially", "not"] as const).find((k) => k === r);
  const needle = (q ?? "").trim().toLowerCase();
  const shown = list.filter((e) => (!filter || e.readiness === filter)
    && (!needle || `${e.employee.full_name_ar} ${e.employee.full_name_en ?? ""}`.toLowerCase().includes(needle)));
  const tiles = [[t.theory, avg(list.map((e) => e.scores.theory)), settings.theory_pass], [t.field, avg(list.map((e) => e.scores.field)), settings.field_pass]] as const;
  const chip = (key: string | undefined, label: string) => (
    <Link key={label} href={`/${locale}/team${key ? `?r=${key}` : ""}`} aria-current={filter === key || (!filter && !key) ? "page" : undefined}
      className="badge border border-line bg-white px-4 py-2 text-sm aria-[current=page]:border-navy aria-[current=page]:bg-navy aria-[current=page]:text-white">{label}</Link>
  );
  return (
    <Shell locale={locale} me={me}>
      <h1 className="text-2xl font-bold">{t.team}</h1>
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
          {filter && <input type="hidden" name="r" value={filter} />}</form>
      </div>
      <ul className="space-y-3">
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
      {!shown.length && <p className="card">{t.empty}</p>}
    </Shell>
  );
}
