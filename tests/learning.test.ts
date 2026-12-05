import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, expect, test } from "vitest";
import { createLocalDb, queryAs } from "@/lib/local-db";

const id = (s: string) => `00000000-0000-4000-8000-${s.padStart(12, "0")}`;
const ADMIN = id("1"), SUP = id("2"), T1 = id("3"), T2 = id("4"), T4 = id("6");
const E1 = id("e3"), E2 = id("e4"), SESSION = id("5e1"), COURSE = id("c5");
let db: PGlite;
beforeEach(async () => { db = await createLocalDb({ seed: true }); });
const q = <T = Record<string, unknown>>(u: string, sql: string, p: unknown[] = []) => queryAs<T>(db, u, sql, p);
const count = async (u: string, t: string, w = "true") => (await q<{ n: number }>(u, `select count(*)::int n from ${t} where ${w}`))[0].n;
const anon = (sql: string, p: unknown[] = []) => db.transaction(async (tx) => {
  await tx.exec("set local role anon");
  return (await tx.query<Record<string, unknown>>(sql, p)).rows;
});

test("courses: drafts hidden from employees, authoring is admin-only and validated", async () => {
  const [{ c }] = await q<{ c: string }>(ADMIN, "select create_course('', 'دورة', null, null, null) c");
  expect(await count(T1, "courses", `id = '${c}'`)).toBe(0);
  await q(ADMIN, "select set_published('course', $1, true)", [c]);
  expect(await count(T1, "courses", `id = '${c}'`)).toBe(1);
  await expect(q(SUP, "select create_course('', 'x', null, null, null)")).rejects.toThrow(/forbidden/);
  await expect(q(ADMIN, "select add_lesson($1, 'video', 'x', null, null, null, null, 5, null)", [c])).rejects.toThrow(/url required/);
  await expect(q(ADMIN, "select add_lesson($1, 'link', 'x', null, null, null, 'http://insecure', 5, null)", [c])).rejects.toThrow();
  await expect(q(ADMIN, "select add_lesson($1, 'article', 'x', null, '', null, null, 5, null)", [c])).rejects.toThrow(/needs text/);
  await q(ADMIN, "select add_lesson($1, 'article', 'x', null, 'نص', null, null, 5, null)", [c]);
  await q(ADMIN, "select add_lesson($1, 'document', 'ملف', null, null, null, null, 5, $2)", [c, `lessons/${c}/guide.pdf`]);
  await expect(q(ADMIN, "select add_lesson($1, 'document', 'x', null, null, null, null, 5, $2)", [c, "lessons/../secret"])).rejects.toThrow();
  expect(await count(T1, "lessons", `course_id = '${c}'`)).toBe(2);
});
test("lesson progress: own only, pending-Quality lessons cannot be completed", async () => {
  await q(T1, "select complete_lesson($1)", [id("103")]);
  await q(T1, "select complete_lesson($1)", [id("103")]); // idempotent
  expect(await count(T1, "lesson_progress")).toBe(3);
  expect(await count(SUP, "lesson_progress")).toBe(4); // own branch
  expect(await count(T4, "lesson_progress")).toBe(0);
  await expect(q(T1, "select complete_lesson($1)", [id("105")])).rejects.toThrow(/forbidden/);
  await expect(q(T1, "update lesson_progress set completed_at = now()")).rejects.toThrow(/permission denied/);
});
test("sessions: visibility, invites with notifications, capacity and attendance", async () => {
  expect(await count(T1, "training_sessions")).toBe(1);
  expect(await count(T4, "training_sessions")).toBe(0);
  await expect(q(T1, "select create_session('x', null, null, null, null, now(), now() + interval '1 hour', null)")).rejects.toThrow(/forbidden/);
  await expect(q(SUP, "select create_session('x', null, null, $1, null, now(), now() + interval '1 hour', null)", [id("b2")])).rejects.toThrow(/forbidden/);
  await expect(q(SUP, "select invite_to_session($1, $2)", [SESSION, `{${T4}}`])).rejects.toThrow(/forbidden/); // other branch
  const [{ s }] = await q<{ s: string }>(ADMIN, "select create_session('x', null, null, null, null, now(), now() + interval '1 hour', 1) s");
  await q(ADMIN, "select invite_to_session($1, $2)", [s, `{${T4}}`]);
  expect(await count(T4, "notifications")).toBe(1);
  await expect(q(ADMIN, "select invite_to_session($1, $2)", [s, `{${T1}}`])).rejects.toThrow(/capacity/);
  await q(SUP, "select mark_attendance($1, $2, 'attended')", [SESSION, T1]);
  expect((await q(T1, "select status::text s from session_attendees where employee_id = $1", [T1]))[0]).toEqual({ s: "attended" });
  await expect(q(T1, "select mark_attendance($1, $2, 'attended')", [SESSION, T2])).rejects.toThrow(/forbidden/);
});
test("notifications: own only, marking read", async () => {
  expect(await count(T1, "notifications", "read_at is null")).toBe(2); // seeded invite + seeded assessment
  expect(await count(SUP, "notifications")).toBe(0);
  await q(T1, "select mark_notifications_read()");
  expect(await count(T1, "notifications", "read_at is null")).toBe(0);
  await expect(q(T1, "select notify($1, 'x', 'x', null, null)", [T1])).rejects.toThrow(/permission denied/);
});
test("a field assessment notifies the trainee", async () => {
  const results = Array.from({ length: 10 }, (_, i) => ({ item_id: id(`d0${String(i + 1).padStart(2, "0")}`), result: "meets" }));
  const before = await count(T2, "notifications", "kind = 'assessment'");
  await q(SUP, "select submit_field_assessment($1, $2, $3)", [E2, id("c1"), JSON.stringify(results)]);
  expect(await count(T2, "notifications", "kind = 'assessment'")).toBe(before + 1);
});
test("certificates: approver only, approved criteria, fully ready only; public verify", async () => {
  await expect(q(ADMIN, "select issue_certificate($1)", [E1])).rejects.toThrow(/criteria not approved/);
  await q(ADMIN, "select record_approval('criteria', '1', 'approved', null)");
  await expect(q(SUP, "select issue_certificate($1)", [E1])).rejects.toThrow(/forbidden/);
  await expect(q(ADMIN, "select issue_certificate($1)", [E2])).rejects.toThrow(/not fully ready/); // failed a critical item
  const [{ code }] = await q<{ code: string }>(ADMIN, "select issue_certificate($1) code", [E1]);
  await expect(q(ADMIN, "select issue_certificate($1)", [E1])).rejects.toThrow(); // one per enrollment
  expect(await count(T1, "certificates")).toBe(1);
  expect(await count(T2, "certificates")).toBe(0);
  const [{ v }] = await anon("select verify_certificate($1) v", [code.toLowerCase()]);
  expect(v).toMatchObject({ name_en: "Fake Trainee 1", revoked: false });
  expect((await anon("select verify_certificate('NOPE') v"))[0].v).toBeNull();
  await expect(anon("select * from certificates")).rejects.toThrow(/permission denied/);
  const [{ cid }] = await q<{ cid: string }>(ADMIN, "select id cid from certificates");
  await expect(q(ADMIN, "select revoke_certificate($1, '')", [cid])).rejects.toThrow(/reason/);
  await q(ADMIN, "select revoke_certificate($1, 'خطأ في الإصدار')", [cid]);
  expect((await anon("select verify_certificate($1) v", [code]))[0].v).toMatchObject({ revoked: true });
});
test("courses and lessons join the approval log", async () => {
  await q(ADMIN, "select record_approval('course', $1, 'pending_quality', null)", [COURSE]);
  expect((await q(ADMIN, "select approval::text a from courses where id = $1", [COURSE]))[0]).toEqual({ a: "pending_quality" });
});
