import "server-only";
import type { Db } from "./db";
import type { Course, Enrollment, Lesson, Progress, Stage } from "./types";

export type CourseView = Course & { stage?: Stage; lessons: Lesson[]; done: Set<string>; pct: number; minutes: number; next: Lesson | undefined };

/** Published courses this employee may take (their stages, plus courses open to all), with their progress. */
export async function loadLearning(db: Db, employeeId: string, role: string) {
  const [courses, lessons, progress, enrollments, stageRows] = await Promise.all([
    db.select<Course>("courses"), db.select<Lesson>("lessons"), db.select<Progress>("lesson_progress", { employee_id: employeeId }),
    db.select<Enrollment>("enrollments", { employee_id: employeeId }), db.select<Stage>("stages"),
  ]);
  const stages = new Set(enrollments.map((e) => e.stage_code));
  const done = new Set(progress.map((p) => p.lesson_id));
  const list: CourseView[] = courses
    .filter((c) => c.is_published && (role !== "trainee" || !c.stage_code || stages.has(c.stage_code)))
    .sort((a, b) => a.sort - b.sort)
    .map((c) => {
      const ls = lessons.filter((l) => l.course_id === c.id).sort((a, b) => a.sort - b.sort);
      const countable = ls.filter((l) => l.approval !== "pending_quality");
      const mine = new Set(countable.filter((l) => done.has(l.id)).map((l) => l.id));
      return {
        ...c, stage: stageRows.find((x) => x.code === c.stage_code), lessons: ls, done: mine, minutes: ls.reduce((m, l) => m + (l.minutes ?? 0), 0),
        pct: countable.length ? Math.round((100 * mine.size) / countable.length) : 0,
        next: countable.find((l) => !mine.has(l.id)),
      };
    });
  const resume = list.find((c) => c.done.size > 0 && c.next) ?? list.find((c) => c.next);
  return { list, resume, doneCount: progress.length };
}

/** A stable brand-palette cover for a course, derived from its id. */
export function coverOf(id: string) {
  const covers = [
    "linear-gradient(135deg,#07014f 0%,#3a3fc9 100%)", "linear-gradient(135deg,#234e31 0%,#07014f 100%)",
    "linear-gradient(135deg,#b66f4a 0%,#2d1919 100%)", "linear-gradient(135deg,#7584f7 0%,#07014f 100%)",
    "linear-gradient(135deg,#bf9bde 0%,#07014f 100%)", "linear-gradient(135deg,#2d1919 0%,#b66f4a 100%)",
  ];
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return covers[h % covers.length];
}
