import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, expect, test } from "vitest";
import { createLocalDb, queryAs } from "@/lib/local-db";

const id = (s: string) => `00000000-0000-4000-8000-${s.padStart(12, "0")}`;
const ADMIN = id("1"), SUP = id("2"), T1 = id("3"), T4 = id("6");
const E1 = id("e3"), E4 = id("e6"), TEST = id("a1"), LIST = id("c1");
let db: PGlite;
beforeEach(async () => { db = await createLocalDb({ seed: true }); });
const q = <T = Record<string, unknown>>(u: string, sql: string, p: unknown[] = []) => queryAs<T>(db, u, sql, p);
const count = async (u: string, table: string) => (await q<{ n: number }>(u, `select count(*)::int n from ${table}`))[0].n;

const answers = (right: number) => JSON.stringify(Object.fromEntries([1, 2, 3, 4, 5].map((n) => [id(`f00${n}`), n <= right ? "b" : "a"])));
const submit = (u: string, e: string, a: string) =>
  q<{ s: string }>(u, "select submit_theory_attempt($1, $2, $3) s", [e, TEST, a]);
const results = (fails: number[]) => Array.from({ length: 10 }, (_, i) => ({
  item_id: id(`d0${String(i + 1).padStart(2, "0")}`), result: fails.includes(i + 1) ? "does_not_meet" : "meets" }));
const assess = (u: string, e: string, r: unknown) =>
  q<{ a: string }>(u, "select submit_field_assessment($1, $2, $3) a", [e, LIST, JSON.stringify(r)]);

test("row visibility by role", async () => {
  expect(await count(T1, "employees")).toBe(1);
  expect(await count(T1, "theory_attempts")).toBe(1);
  expect(await count(SUP, "enrollments")).toBe(3); // own branch only
  expect(await count(ADMIN, "enrollments")).toBe(4);
  expect(await count(id("999"), "branches")).toBe(0); // account with no employee
});
test("trainees and supervisors cannot read answer keys", async () => {
  expect(await count(T1, "question_keys")).toBe(0);
  expect(await count(SUP, "question_keys")).toBe(0);
});
test("no direct writes, even for an admin; anon has nothing", async () => {
  await expect(q(T1, "update employees set role = 'admin'")).rejects.toThrow(/permission denied/);
  await expect(q(ADMIN, "update theory_attempts set score = 100")).rejects.toThrow(/permission denied/);
  await expect(db.transaction(async (tx) => { await tx.exec("set local role anon; select * from branches"); })).rejects.toThrow(/permission denied/);
  await expect(db.transaction(async (tx) => { await tx.exec("set local role anon; select link_my_account()"); })).rejects.toThrow(/permission denied/);
});
test("theory is scored on the server", async () => {
  expect(Number((await submit(T1, E1, answers(4)))[0].s)).toBe(80);
  await expect(submit(T1, E1, "{}")).rejects.toThrow(/incomplete/);
  await expect(submit(T4, E1, answers(5))).rejects.toThrow(/forbidden/);
  await expect(submit(SUP, E1, answers(5))).rejects.toThrow(/forbidden/);
});
test("field assessment scores, permissions and completeness", async () => {
  const [{ a }] = await assess(SUP, E1, results([1]));
  const [r] = await q(SUP, "select field_score::float f, critical_score::float c from field_assessments where id = $1", [a]);
  expect(r).toEqual({ f: 90, c: 50 });
  await expect(assess(T1, E1, results([]))).rejects.toThrow(/forbidden/);
  await expect(assess(SUP, E4, results([]))).rejects.toThrow(/forbidden/); // other branch
  await expect(assess(SUP, E1, results([]).slice(1))).rejects.toThrow(/incomplete/);
  await expect(assess(SUP, E1, [...results([]), results([])[0]])).rejects.toThrow();
});
test("items pending Quality approval cannot be scored", async () => {
  const pending = await q<{ id: string }>(SUP, "select id from checklist_items where approval = 'pending_quality'");
  expect(pending).toHaveLength(2);
  await expect(assess(SUP, E1, [...results([]), { item_id: pending[0].id, result: "meets" }])).rejects.toThrow(/incomplete/);
});
test("settings: admin only, range checked, stay draft", async () => {
  await expect(q(SUP, "select update_settings(21, 1, 1, 1)")).rejects.toThrow(/forbidden/);
  await expect(q(ADMIN, "select update_settings(21, 101, 90, 100)")).rejects.toThrow();
  await q(ADMIN, "select update_settings(21, 85, 90, 100)");
  expect((await q(T1, "select theory_pass::float t, criteria_status::text s from academy_settings"))[0]).toEqual({ t: 85, s: "draft" });
});
test("import: admin only, atomic, repeatable, cannot touch admins", async () => {
  const row = { employee_no: "X1", full_name_ar: "وهمي", role: "trainee", branch_code: "DEMO-01", stage: "foundational", start_date: "2026-12-01" };
  const run = (u: string, rows: unknown[]) => q(u, "select import_employees($1)", [JSON.stringify(rows)]);
  await expect(run(SUP, [row])).rejects.toThrow(/forbidden/);
  await expect(run(ADMIN, [row, { ...row, employee_no: "X2", branch_code: "nope" }])).rejects.toThrow(/unknown branch/);
  expect(await count(ADMIN, "employees")).toBe(6);
  await run(ADMIN, [row]);
  await run(ADMIN, [row]);
  expect(await count(ADMIN, "employees")).toBe(7);
  expect(await count(ADMIN, "enrollments")).toBe(5);
  await expect(run(ADMIN, [{ ...row, employee_no: "DEMO-001" }])).rejects.toThrow(/admin/);
  await expect(run(ADMIN, [{ ...row, role: "admin" }])).rejects.toThrow(/invalid role/);
});
test("account linking needs a confirmed matching email", async () => {
  const U = id("777");
  await db.exec(`insert into employees (employee_no, full_name_ar, email, branch_id) values ('L1', 'وهمي', 'link@example.com', '${id("b1")}');
    insert into auth.users values ('${U}', 'link@example.com', null);`);
  await q(U, "select link_my_account()");
  expect(await count(U, "employees")).toBe(0);
  await db.exec("update auth.users set email_confirmed_at = now() where email = 'link@example.com'");
  await q(U, "select link_my_account()");
  expect(await count(U, "employees")).toBe(1);
});
