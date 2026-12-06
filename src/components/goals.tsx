import { ActionForm } from "./forms";
import { Icon } from "./icons";
import { addGoal, setGoalStatus } from "@/lib/actions";
import { HoldButton } from "./motion";
import { dicts, pick, type Locale } from "@/lib/i18n";
import type { Goal } from "@/lib/types";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(new Date());

/** A development plan: open goals first by due date, then finished ones. Managers can add and drop goals. */
export function Goals({ goals, locale, employeeId, canManage, isOwner }: {
  goals: Goal[]; locale: Locale; employeeId: string; canManage: boolean; isOwner: boolean;
}) {
  const t = dicts[locale];
  const order = { open: 0, done: 1, dropped: 2 };
  const list = [...goals].sort((a, b) => order[a.status] - order[b.status] || (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));
  const done = goals.filter((g) => g.status === "done").length, live = goals.filter((g) => g.status !== "dropped").length;
  const fmt = (d: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(`${d}T12:00:00`));
  const status = (g: Goal, s: Goal["status"], label: string, cls: string) => (
    <form action={setGoalStatus}>
      <input type="hidden" name="locale" value={locale} /><input type="hidden" name="goal" value={g.id} /><input type="hidden" name="status" value={s} />
      <button className={cls} aria-label={label || t.markGoalDone}>{label}</button>
    </form>
  );
  return (
    <section className="card reveal space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-10 place-items-center rounded-2xl bg-corn text-white"><Icon name="target" /></span>
        <div className="min-w-0 flex-1"><h2 className="text-xl font-bold">{t.goals}</h2><p className="text-sm text-slate-600">{t.goalsLead}</p></div>
        {live > 0 && <span className="tabular text-sm font-bold"><bdi>{done} / {live}</bdi></span>}
      </div>
      {live > 0 && <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-corn transition-all" style={{ width: `${(100 * done) / live}%` }} /></div>}
      {list.length ? (
        <ul className="space-y-2">
          {list.map((g) => {
            const late = g.status === "open" && g.due_date && g.due_date < today();
            return (
              <li key={g.id} className={`flex flex-wrap items-center gap-3 rounded-2xl border border-line p-3 ${g.status !== "open" ? "opacity-60" : ""}`}>
                {(isOwner || canManage) && g.status === "open" ? status(g, "done", "", "grid size-7 cursor-pointer place-items-center rounded-full border-2 border-navy/40 hover:border-navy hover:bg-milk")
                  : <span className={`grid size-7 place-items-center rounded-full ${g.status === "done" ? "bg-royal text-white" : "bg-line"}`}>{g.status === "done" && <Icon name="check" className="size-4" />}</span>}
                <span className={`min-w-0 flex-1 font-semibold ${g.status === "done" ? "line-through decoration-2" : ""}`}>{pick(locale, g.title_ar, g.title_en)}</span>
                {g.due_date && <span className={`badge ${late ? "bg-red-100 text-red-800" : "bg-milk"}`}>{late ? `${t.overdue} · ` : ""}<bdi>{fmt(g.due_date)}</bdi></span>}
                {g.status !== "open" && <span className="badge bg-milk">{t[`goal_${g.status}`]}</span>}
                {(isOwner || canManage) && g.status === "done" && status(g, "open", t.reopen, "text-sm font-semibold text-corn hover:underline")}
                {canManage && g.status === "open" && (
                  <form action={setGoalStatus}>
                    <input type="hidden" name="locale" value={locale} /><input type="hidden" name="goal" value={g.id} /><input type="hidden" name="status" value="dropped" />
                    <HoldButton hint={t.holdToConfirm} className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:text-red-800">{t.drop}</HoldButton>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      ) : <p className="text-slate-500">{t.noGoals}</p>}
      {canManage && (
        <details>
          <summary className="cursor-pointer font-semibold text-corn">+ {t.addGoal}</summary>
          <div className="pt-3">
            <ActionForm action={addGoal} locale={locale} submit={t.add} okText={t.saved}>
              <input type="hidden" name="employee" value={employeeId} />
              <div className="grid gap-3 sm:grid-cols-[2fr_2fr_1fr]">
                <label className="space-y-1"><span>{t.goalTitle}</span><input name="title_ar" className="field" required maxLength={200} /></label>
                <label className="space-y-1"><span>{t.titleEn}</span><input name="title_en" className="field" dir="ltr" maxLength={200} /></label>
                <label className="space-y-1"><span>{t.dueDate}</span><input name="due" type="date" className="field" /></label>
              </div>
            </ActionForm>
          </div>
        </details>
      )}
    </section>
  );
}
