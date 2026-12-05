import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, expect, test } from "vitest";
import { createLocalDb, queryAs } from "@/lib/local-db";

const id = (s: string) => `00000000-0000-4000-8000-${s.padStart(12, "0")}`;
const ADMIN = id("1"), SUP = id("2"), T1 = id("3"), T2 = id("4"), T4 = id("6");
let db: PGlite;
beforeEach(async () => { db = await createLocalDb({ seed: true }); });
const q = <T = Record<string, unknown>>(u: string, sql: string, p: unknown[] = []) => queryAs<T>(db, u, sql, p);
const count = async (u: string, t: string, w = "true") => (await q<{ n: number }>(u, `select count(*)::int n from ${t} where ${w}`))[0].n;

test("goals: managers set them for people they see, owners complete them", async () => {
  expect(await count(T1, "development_goals")).toBe(2);
  expect(await count(T2, "development_goals")).toBe(0);
  const [{ g }] = await q<{ g: string }>(SUP, "select add_goal($1, 'هدف', null, current_date) g", [T2]);
  expect(await count(T2, "notifications", "kind = 'goal'")).toBe(1);
  await expect(q(SUP, "select add_goal($1, 'x', null, null)", [T4])).rejects.toThrow(/forbidden/); // other branch
  await expect(q(SUP, "select add_goal($1, 'x', null, null)", [SUP])).rejects.toThrow(/forbidden/); // self
  await expect(q(T1, "select add_goal($1, 'x', null, null)", [T2])).rejects.toThrow(/forbidden/);
  await q(T2, "select set_goal_status($1, 'done')", [g]);
  expect((await q(T2, "select status::text s from development_goals where id = $1", [g]))[0]).toEqual({ s: "done" });
  await expect(q(T2, "select set_goal_status($1, 'dropped')", [g])).rejects.toThrow(/forbidden/);
  await expect(q(T4, "select set_goal_status($1, 'open')", [g])).rejects.toThrow(/forbidden/);
});
test("people admin: activate, role, enrol — never admins or yourself", async () => {
  await expect(q(SUP, "select set_employee_active($1, false)", [T1])).rejects.toThrow(/forbidden/);
  await expect(q(ADMIN, "select set_employee_active($1, false)", [ADMIN])).rejects.toThrow(/not allowed/);
  await q(ADMIN, "select set_employee_active($1, false)", [T1]);
  expect(await count(T1, "employees")).toBe(0); // deactivated account sees nothing
  await expect(q(ADMIN, "select set_employee_role($1, 'admin')", [T2])).rejects.toThrow(/invalid role/);
  await q(ADMIN, "select set_employee_role($1, 'supervisor')", [T2]);
  expect(await count(T2, "enrollments")).toBe(3); // now sees the branch
  await q(ADMIN, "select enroll_employee($1, 'intermediate', current_date)", [T4]);
  await expect(q(ADMIN, "select enroll_employee($1, 'intermediate', current_date)", [T4])).rejects.toThrow(); // once per stage
  expect(await count(ADMIN, "enrollments", `employee_id = '${T4}'`)).toBe(2);
});
