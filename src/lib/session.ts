import "server-only";
import { notFound, redirect } from "next/navigation";
import { getDb } from "./db";
import { dicts, isLocale } from "./i18n";
import { courseDay, readinessOf, scoresFor } from "./readiness";
import type { Assessment, Attempt, Branch, Content, Employee, Enrollment, Role, Settings, Stage } from "./types";

/** Loads what every signed-in page needs; redirects when signed out or not allowed. */
export async function requireUser(rawLocale: string, roles?: Role[]) {
  if (!isLocale(rawLocale)) notFound();
  const locale = rawLocale;
  const db = await getDb();
  if (!db) redirect(`/${locale}/login`);
  const [me] = await db.select<Employee>("employees", { auth_user_id: db.userId });
  if (!me || !me.is_active) redirect(`/${locale}/login?e=unlinked`);
  if (roles && !roles.includes(me.role)) redirect(`/${locale}`);
  return { db, me, locale, t: dicts[locale] };
}
type Db = Awaited<ReturnType<typeof requireUser>>["db"];

/** Enrollments visible to the user, with scores and readiness. */
export async function loadEnrollments(db: Db, filter: Record<string, string> = {}) {
  const [enrollments, employees, branches, stages, [settings], tests, checklists, attempts, assessments] = await Promise.all([
    db.select<Enrollment>("enrollments", filter), db.select<Employee>("employees"), db.select<Branch>("branches"),
    db.select<Stage>("stages"), db.select<Settings>("academy_settings"),
    db.select<Content>("theory_tests"), db.select<Content>("checklists"),
    db.select<Attempt>("theory_attempts"), db.select<Assessment>("field_assessments"),
  ]);
  const list = enrollments.flatMap((e) => {
    const employee = employees.find((x) => x.id === e.employee_id);
    const stage = stages.find((s) => s.code === e.stage_code);
    if (!employee || !stage) return [];
    const ofStage = (c: Content) => c.is_published && c.stage_code === e.stage_code;
    const myTests = tests.filter(ofStage), myLists = checklists.filter(ofStage);
    const myAttempts = attempts.filter((a) => a.enrollment_id === e.id);
    const scores = scoresFor(myTests.map((x) => x.id), myLists.map((x) => x.id), myAttempts,
      assessments.filter((a) => a.enrollment_id === e.id));
    return [{
      ...e, employee, stage, branch: branches.find((b) => b.id === employee.branch_id), tests: myTests, checklists: myLists,
      attempts: myAttempts, scores, readiness: readinessOf(scores, settings), day: courseDay(e.start_date),
    }];
  });
  list.sort((a, b) => a.employee.employee_no.localeCompare(b.employee.employee_no) || a.stage.sort - b.stage.sort);
  return { list, settings };
}
export type EnrollmentView = Awaited<ReturnType<typeof loadEnrollments>>["list"][number];
