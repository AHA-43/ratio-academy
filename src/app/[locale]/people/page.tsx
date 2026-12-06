import Link from "next/link";
import { Icon } from "@/components/icons";
import { Shell, PageHeader } from "@/components/ui";
import { setEmployeeActive, setEmployeeRole } from "@/lib/actions";
import { HoldButton } from "@/components/motion";
import { pick } from "@/lib/i18n";
import { requireUser } from "@/lib/session";
import type { Branch, Employee } from "@/lib/types";

const PAGE = 40;

export default async function Page({ params, searchParams }: {
  params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string; b?: string; r?: string; p?: string }>;
}) {
  const { db, me, locale, t } = await requireUser((await params).locale, ["admin"]);
  const sp = await searchParams;
  const [employees, branches] = await Promise.all([db.select<Employee>("employees"), db.select<Branch>("branches")]);
  const needle = (sp.q ?? "").trim().toLowerCase();
  const all = employees.filter((e) => (!sp.b || e.branch_id === sp.b) && (!sp.r || e.role === sp.r)
    && (!needle || `${e.full_name_ar} ${e.full_name_en ?? ""} ${e.employee_no} ${e.email ?? ""}`.toLowerCase().includes(needle)))
    .sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.full_name_ar.localeCompare(b.full_name_ar, "ar"));
  const pages = Math.max(1, Math.ceil(all.length / PAGE));
  const page = Math.min(pages, Math.max(1, Number(sp.p) || 1));
  const rows = all.slice((page - 1) * PAGE, page * PAGE);
  const link = (p: number) => `/${locale}/people?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.b ? { b: sp.b } : {}), ...(sp.r ? { r: sp.r } : {}), p: String(p) })}`;
  const hidden = (n: string, v: string) => <input type="hidden" name={n} value={v} />;
  return (
    <Shell locale={locale} me={me}>
      <PageHeader icon="person" tone="corn" title={t.people} lead={t.peopleLead} />
      <form className="card flex flex-wrap items-end gap-3" role="search">
        <label className="min-w-48 flex-1 space-y-1"><span className="text-sm">{t.search}</span><input name="q" type="search" defaultValue={sp.q} className="field" /></label>
        <label className="space-y-1"><span className="text-sm">{t.branch}</span>
          <select name="b" defaultValue={sp.b ?? ""} className="field"><option value="">{t.allBranches}</option>{branches.map((b) => <option key={b.id} value={b.id}>{pick(locale, b.name_ar, b.name_en)}</option>)}</select></label>
        <label className="space-y-1"><span className="text-sm">{t.role}</span>
          <select name="r" defaultValue={sp.r ?? ""} className="field"><option value="">{t.allRoles}</option>{(["trainee", "supervisor", "admin"] as const).map((r) => <option key={r} value={r}>{t[`role_${r}`]}</option>)}</select></label>
        <button className="btn gap-2"><Icon name="search" className="size-[18px]" />{t.search}</button>
      </form>
      <p className="text-sm text-slate-600"><bdi className="font-bold">{all.length}</bdi> {t.results}</p>
      <ul className="card divide-y divide-line p-0!">
        {rows.map((e) => {
          const name = pick(locale, e.full_name_ar, e.full_name_en), branch = branches.find((b) => b.id === e.branch_id);
          return (
            <li key={e.id} className={`flex flex-wrap items-center gap-3 px-5 py-3 ${e.is_active ? "" : "opacity-55"}`}>
              <span className="grid size-11 place-items-center rounded-full bg-navy font-bold text-white" aria-hidden>{name.charAt(0)}</span>
              <Link href={`/${locale}/people/${e.id}`} className="min-w-0 flex-1 basis-40 hover:underline">
                <span className="block truncate font-semibold">{name}</span>
                <span className="text-sm text-slate-500"><bdi>{e.employee_no}</bdi> · {branch ? pick(locale, branch.name_ar, branch.name_en) : "—"}</span>
              </Link>
              <span className={`badge ${e.role === "admin" ? "bg-navy text-white" : e.role === "supervisor" ? "bg-corn/20 text-navy" : "bg-milk"}`}>{t[`role_${e.role}`]}</span>
              {!e.is_active && <span className="badge bg-slate-100 text-slate-600">{t.inactive}</span>}
              {e.role !== "admin" && e.id !== me.id && (
                <div className="flex w-full flex-wrap justify-end gap-1 sm:w-auto">
                  <form action={setEmployeeRole}>{hidden("locale", locale)}{hidden("employee", e.id)}{hidden("role", e.role === "trainee" ? "supervisor" : "trainee")}
                    <button className="btn-soft min-h-10! px-3! text-sm">{e.role === "trainee" ? t.makeSupervisor : t.makeTrainee}</button></form>
                  <form action={setEmployeeActive}>{hidden("locale", locale)}{hidden("employee", e.id)}{hidden("active", e.is_active ? "0" : "1")}
                    {e.is_active ? <HoldButton hint={t.holdToConfirm} className="min-h-10 rounded-xl px-3 text-sm font-semibold text-red-800 hover:bg-red-50">{t.deactivate}</HoldButton>
                      : <button className="min-h-10 cursor-pointer rounded-xl px-3 text-sm font-semibold text-royal hover:bg-green-50">{t.activate}</button>}</form>
                </div>
              )}
            </li>
          );
        })}
        {!rows.length && <li className="p-10 text-center text-slate-500">{t.empty}</li>}
      </ul>
      {pages > 1 && (
        <nav aria-label={t.page} className="flex items-center justify-center gap-3">
          {page > 1 ? <Link href={link(page - 1)} className="btn-soft">{t.prev}</Link> : <span />}
          <span className="tabular text-sm">{t.page} <bdi>{page} / {pages}</bdi></span>
          {page < pages ? <Link href={link(page + 1)} className="btn-soft">{t.next}</Link> : <span />}
        </nav>
      )}
    </Shell>
  );
}
