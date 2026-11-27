import { DecisionForm } from "@/components/decision";
import { ApprovalBadge, Shell } from "@/components/ui";
import { pick } from "@/lib/i18n";
import { requireUser } from "@/lib/session";
import type { Approval, ApprovalRecord, Content, Course, Domain, Employee, Item, Lesson, Question, Settings } from "@/lib/types";

type Row = { type: string; id: string; kind: string; title: string; status: Approval };

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { db, me, locale, t } = await requireUser((await params).locale, ["admin"]);
  const [[s], domains, tests, questions, lists, items, log, people, courses, lessons] = await Promise.all([
    db.select<Settings>("academy_settings"), db.select<Domain>("domains"), db.select<Content>("theory_tests"), db.select<Question>("questions"),
    db.select<Content>("checklists"), db.select<Item>("checklist_items"), db.select<ApprovalRecord>("approvals"), db.select<Employee>("employees"),
    db.select<Course>("courses"), db.select<Lesson>("lessons")]);
  const kinds: Record<string, string> = { criteria: t.entCriteria, domain: t.entDomain, theory_test: t.entTest, question: t.entQuestion, checklist: t.entChecklist, checklist_item: t.entItem, course: t.entCourse, lesson: t.entLesson };
  const rows: Row[] = [
    { type: "criteria", id: "1", kind: kinds.criteria, title: `${t.theory} ≥${s.theory_pass}% · ${t.field} ≥${s.field_pass}% · ${t.critical} ${s.critical_pass}%`, status: s.criteria_status },
    ...domains.filter((d) => d.name_ar).map((d) => ({ type: "domain", id: d.code, kind: kinds.domain, title: `${d.code} · ${pick(locale, d.name_ar, d.name_en)}`, status: d.approval })),
    ...tests.map((x) => ({ type: "theory_test", id: x.id, kind: kinds.theory_test, title: pick(locale, x.title_ar, x.title_en), status: x.approval })),
    ...questions.map((x) => ({ type: "question", id: x.id, kind: kinds.question, title: pick(locale, x.prompt_ar, x.prompt_en), status: x.approval })),
    ...lists.map((x) => ({ type: "checklist", id: x.id, kind: kinds.checklist, title: pick(locale, x.title_ar, x.title_en), status: x.approval })),
    ...items.map((x) => ({ type: "checklist_item", id: x.id, kind: kinds.checklist_item, title: pick(locale, x.prompt_ar, x.prompt_en), status: x.approval })),
    ...courses.map((x) => ({ type: "course", id: x.id, kind: kinds.course, title: pick(locale, x.title_ar, x.title_en), status: x.approval })),
    ...lessons.map((x) => ({ type: "lesson", id: x.id, kind: kinds.lesson, title: pick(locale, x.title_ar, x.title_en), status: x.approval })),
  ];
  const open = rows.filter((r) => r.status !== "approved");
  const when = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" }).format(new Date(iso));
  return (
    <Shell locale={locale} me={me}>
      <h1 className="text-2xl font-bold">{t.approvals}</h1>
      <p className="text-slate-600">{t.approverOnly}</p>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t.pendingApproval} <bdi className="text-slate-500">({open.length})</bdi></h2>
        {open.length ? open.map((r) => (
          <div key={r.type + r.id} className="card">
            <p className="flex flex-wrap items-center gap-2"><span className="badge bg-milk">{r.kind}</span><span className="font-semibold">{r.title}</span><ApprovalBadge status={r.status} t={t} /></p>
            <DecisionForm locale={locale} type={r.type} id={r.id} canApprove={me.can_approve} />
          </div>
        )) : <p className="card text-slate-600">{t.nothingPending}</p>}
      </section>
      <section className="card space-y-3">
        <h2 className="text-xl font-bold">{t.approvalLog}</h2>
        {log.length ? (
          <ul className="divide-y divide-line">
            {log.sort((a, b) => Date.parse(b.decided_at) - Date.parse(a.decided_at)).map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                <span className="badge bg-milk">{kinds[l.entity_type] ?? l.entity_type}</span><ApprovalBadge status={l.decision} t={t} />
                <span>{t.by}: {pick(locale, people.find((x) => x.id === l.decided_by)?.full_name_ar ?? null, people.find((x) => x.id === l.decided_by)?.full_name_en ?? null)}</span>
                {l.note && <span className="text-slate-600">“{l.note}”</span>}<bdi className="ms-auto text-xs text-slate-500">{when(l.decided_at)}</bdi>
              </li>
            ))}
          </ul>
        ) : <p className="text-slate-600">{t.logEmpty}</p>}
      </section>
    </Shell>
  );
}
