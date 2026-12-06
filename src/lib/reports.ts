import "server-only";
import type { Db } from "./db";
import { loadEnrollments, type EnrollmentView } from "./session";
import type { Assessment, Attendee, Certificate, Content, Course, FieldResult, Item, Lesson, Progress, Region } from "./types";

type Row = { key: string; n: number; fully: number; theory: number | null; field: number | null };
const mean = (v: (number | null)[]) => { const x = v.filter((n): n is number => n !== null); return x.length ? Math.round(x.reduce((a, b) => a + b, 0) / x.length) : null; };
const group = (list: EnrollmentView[], key: (e: EnrollmentView) => string | undefined): Row[] => {
  const m = new Map<string, EnrollmentView[]>();
  for (const e of list) { const k = key(e); if (k) m.set(k, [...(m.get(k) ?? []), e]); }
  return [...m].map(([k, rows]) => ({ key: k, n: rows.length, fully: rows.filter((e) => e.readiness === "fully").length,
    theory: mean(rows.map((e) => e.scores.theory)), field: mean(rows.map((e) => e.scores.field)) }))
    .sort((a, b) => b.fully / b.n - a.fully / a.n || b.n - a.n);
};

/** Everything the reports page and the CSV export need, computed from what the admin can read. */
export async function loadReports(db: Db) {
  const [{ list, settings }, regions, results, items, checklists, assessments, courses, lessons, progress, attendees, certs] = await Promise.all([
    loadEnrollments(db), db.select<Region>("regions"), db.select<FieldResult>("field_results"), db.select<Item>("checklist_items"),
    db.select<Content>("checklists"), db.select<Assessment>("field_assessments"), db.select<Course>("courses"), db.select<Lesson>("lessons"),
    db.select<Progress>("lesson_progress"), db.select<Attendee>("session_attendees"), db.select<Certificate>("certificates")]);
  const regionOf = (e: EnrollmentView) => regions.find((r) => r.id === e.branch?.region_id);
  const misses = new Map<string, number>();
  for (const r of results) if (r.result === "does_not_meet") misses.set(r.item_id, (misses.get(r.item_id) ?? 0) + 1);
  const missed = [...misses].sort((a, b) => b[1] - a[1]).slice(0, 10).flatMap(([id, n]) => {
    const item = items.find((i) => i.id === id);
    return item ? [{ item, n, checklist: checklists.find((c) => c.id === item.checklist_id) }] : [];
  });
  const published = new Set(courses.filter((c) => c.is_published).map((c) => c.id));
  const countable = lessons.filter((l) => published.has(l.course_id) && l.approval !== "pending_quality");
  const trainees = new Set(list.map((e) => e.employee_id));
  const doneByTrainees = progress.filter((p) => trainees.has(p.employee_id) && countable.some((l) => l.id === p.lesson_id)).length;
  const marked = attendees.filter((a) => a.status === "attended" || a.status === "absent");
  return {
    list, settings, assessments, certs,
    byRegion: group(list, (e) => regionOf(e)?.id).map((r) => ({ ...r, label: regions.find((x) => x.id === r.key) })),
    byBranch: group(list, (e) => e.branch?.id).map((r) => ({ ...r, label: list.find((e) => e.branch?.id === r.key)?.branch })),
    missed, regionOf,
    completion: countable.length && trainees.size ? Math.round((100 * doneByTrainees) / (countable.length * trainees.size)) : null,
    attendance: marked.length ? Math.round((100 * marked.filter((a) => a.status === "attended").length) / marked.length) : null,
    theory: mean(list.map((e) => e.scores.theory)), field: mean(list.map((e) => e.scores.field)),
  };
}
