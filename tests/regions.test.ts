import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, expect, test } from "vitest";
import { validateBranches } from "@/lib/csv";
import { createLocalDb, queryAs } from "@/lib/local-db";

const id = (s: string) => `00000000-0000-4000-8000-${s.padStart(12, "0")}`;
const ADMIN = id("1"), SUP = id("2"), REGIONAL = id("7");
let db: PGlite;
beforeEach(async () => { db = await createLocalDb({ seed: true }); });
const q = <T = Record<string, unknown>>(u: string, sql: string, p: unknown[] = []) => queryAs<T>(db, u, sql, p);
const count = async (u: string, t: string) => (await q<{ n: number }>(u, `select count(*)::int n from ${t}`))[0].n;

test("a regional supervisor sees the whole region, a branch supervisor only the branch", async () => {
  expect(await count(SUP, "enrollments")).toBe(3);
  expect(await count(REGIONAL, "enrollments")).toBe(4);
  await q(ADMIN, "select set_region_scope('DEMO-007', null)");
  expect(await count(REGIONAL, "enrollments")).toBe(3);
});
test("region scope is admin-only and for supervisors only", async () => {
  await expect(q(SUP, "select set_region_scope('DEMO-002', 'DEMO-R1')")).rejects.toThrow(/forbidden/);
  await expect(q(ADMIN, "select set_region_scope('DEMO-003', 'DEMO-R1')")).rejects.toThrow(/supervisor not found/);
  await expect(q(ADMIN, "select set_region_scope('DEMO-002', 'NOPE')")).rejects.toThrow(/unknown region/);
  await q(ADMIN, "select set_region_scope('DEMO-002', 'DEMO-R1')");
  expect(await count(SUP, "enrollments")).toBe(4);
});
test("branch import is atomic, admin-only and creates regions", async () => {
  const csv = readFileSync("supabase/demo/branches.csv", "utf8");
  const { rows, errors } = validateBranches(csv, []);
  expect(errors).toEqual([]);
  await expect(q(SUP, "select import_branches($1)", [JSON.stringify(rows)])).rejects.toThrow(/forbidden/);
  await expect(q(ADMIN, "select import_branches($1)", [JSON.stringify([...rows, { code: "", name_ar: "x" }])])).rejects.toThrow();
  expect(await count(ADMIN, "branches")).toBe(2);
  await q(ADMIN, "select import_branches($1)", [JSON.stringify(rows)]);
  expect(await count(ADMIN, "branches")).toBe(4);
  expect((await q<{ n: number }>(ADMIN, "select count(*)::int n from branches where region_id = (select id from regions where code = 'DEMO-R2')"))[0].n).toBe(2);
});
test("branch csv validation", () => {
  const H = "code,name_ar,region_code,region_name_ar\n";
  const e = (b: string, known: string[] = []) => validateBranches(H + b, known).errors.map((x) => x.message).join("|");
  expect(e("A,أ,R1,")).toContain("region_name_ar is required");
  expect(e("A,أ,R1,منطقة\nB,ب,R1,")).toBe("");
  expect(e("A,أ,R1,", ["R1"])).toBe("");
  expect(e("A,أ,,\nA,ب,,")).toContain("duplicate code");
  expect(e("A,,,")).toContain("name_ar is required");
  expect(validateBranches("x\n1", []).errors[0].message).toContain("missing columns");
});
