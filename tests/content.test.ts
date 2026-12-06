import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, expect, test } from "vitest";
import { createLocalDb, queryAs } from "@/lib/local-db";

const id = (s: string) => `00000000-0000-4000-8000-${s.padStart(12, "0")}`;
const ADMIN = id("1"), SUP = id("2"), T1 = id("3");
let db: PGlite;
beforeEach(async () => { db = await createLocalDb({ seed: true }); });
const q = <T = Record<string, unknown>>(u: string, sql: string, p: unknown[] = []) => queryAs<T>(db, u, sql, p);
const opts = JSON.stringify([{ id: "a", ar: "أ" }, { id: "b", ar: "ب" }]);

test("only admins author content", async () => {
  for (const u of [SUP, T1]) await expect(q(u, "select create_content('theory_test', 'foundational', 'x', null)")).rejects.toThrow(/forbidden/);
});
test("new content is an unpublished, unapproved draft", async () => {
  const [{ i }] = await q<{ i: string }>(ADMIN, "select create_content('checklist', 'advanced', 'عنوان', null) i");
  const [r] = await q(ADMIN, "select is_published, approval::text a from checklists where id = $1", [i]);
  expect(r).toEqual({ is_published: false, a: "draft" });
  await expect(q(ADMIN, "select create_content('checklist', 'nope', 'x', null)")).rejects.toThrow();
  await expect(q(ADMIN, "select create_content('theory_test', 'advanced', '  ', null)")).rejects.toThrow(/title/);
});
test("questions keep the key apart and validate options", async () => {
  const t = id("a1");
  await q(ADMIN, "select add_question($1, 'A', 'سؤال', null, $2, 'b')", [t, opts]);
  expect((await q<{ n: number }>(ADMIN, "select count(*)::int n from question_keys where correct_option = 'b'"))[0].n).toBeGreaterThan(0);
  await expect(q(ADMIN, "select add_question($1, null, 'س', null, $2, 'z')", [t, opts])).rejects.toThrow(/correct option/);
  await expect(q(ADMIN, "select add_question($1, null, 'س', null, $2, 'a')", [t, JSON.stringify([{ id: "a", ar: "أ" }])])).rejects.toThrow(/two options/);
  await expect(q(ADMIN, "select add_question($1, null, 'س', null, $2, 'a')", [t, JSON.stringify([{ id: "a", ar: "أ" }, { id: "a", ar: "ب" }])])).rejects.toThrow(/invalid/);
  expect(await q(T1, "select * from question_keys")).toHaveLength(0);
});
test("approval: admins may send to Quality, only a designated approver may approve", async () => {
  const [{ i }] = await q<{ i: string }>(ADMIN, "select create_content('theory_test', 'advanced', 'x', null) i");
  await q(ADMIN, "select record_approval('theory_test', $1, 'pending_quality', 'ملاحظة')", [i]);
  await expect(q(SUP, "select record_approval('theory_test', $1, 'pending_quality', null)", [i])).rejects.toThrow(/forbidden/);
  await db.exec("update employees set can_approve = false where id = '" + ADMIN + "'");
  await expect(q(ADMIN, "select record_approval('theory_test', $1, 'approved', null)", [i])).rejects.toThrow(/forbidden/);
  await db.exec("update employees set can_approve = true where id = '" + ADMIN + "'");
  await q(ADMIN, "select record_approval('theory_test', $1, 'approved', null)", [i]);
  expect((await q(ADMIN, "select approval::text a from theory_tests where id = $1", [i]))[0]).toEqual({ a: "approved" });
  expect((await q<{ n: number }>(ADMIN, "select count(*)::int n from approvals"))[0].n).toBe(2);
  expect(await q(SUP, "select * from approvals")).toHaveLength(0);
});
test("a domain needs a name before approval, and renaming returns it to draft", async () => {
  await expect(q(ADMIN, "select record_approval('domain', 'A', 'approved', null)")).rejects.toThrow(/name the domain/);
  await q(ADMIN, "select save_domain('A', 'اسم', null)");
  await q(ADMIN, "select record_approval('domain', 'A', 'approved', null)");
  await q(ADMIN, "select save_domain('A', 'اسم آخر', null)");
  expect((await q(ADMIN, "select approval::text a from domains where code = 'A'"))[0]).toEqual({ a: "draft" });
});
