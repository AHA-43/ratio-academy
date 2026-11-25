import { expect, test } from "vitest";
import { createLocalDb } from "@/lib/local-db";

test("migrations apply and reference data is in place", async () => {
  const db = await createLocalDb({ seed: false });
  const one = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows[0];
  expect(await one("select count(*)::int n from domains")).toEqual({ n: 8 });
  expect(await one("select count(*)::int n from stages")).toEqual({ n: 3 });
  expect(await one("select course_days, criteria_status::text from academy_settings")).toEqual({ course_days: 21, criteria_status: "draft" });
  expect(await one("select count(*)::int n from approvals")).toEqual({ n: 0 });
  expect(await one("select count(*)::int n from domains where name_ar is not null or approval = 'approved'")).toEqual({ n: 0 });
  expect(await one("select count(*)::int n from pg_tables where schemaname = 'public' and not rowsecurity")).toEqual({ n: 0 });
});
