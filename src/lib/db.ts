import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { PGlite } from "@electric-sql/pglite";
import { cookies } from "next/headers";
import { cache } from "react";
import { createLocalDb, queryAs } from "./local-db";

type Filter = Record<string, string>;
export type Db = {
  userId: string;
  select<T>(table: string, filter?: Filter): Promise<T[]>;
  rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T>;
};

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const isConfigured = Boolean(url && key);
/** Demo must be requested explicitly and never overrides a real database. */
export const isDemo = !url && process.env.DEMO_MODE === "true";
export const DEMO_COOKIE = "demo_user";
/** Fake supervisor from supabase/seed.sql. */
const DEMO_DEFAULT = "00000000-0000-4000-8000-000000000002";

export async function supabase() {
  const jar = await cookies();
  return createServerClient(url!, key!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try { list.forEach((c) => jar.set(c.name, c.value, c.options)); }
        catch { /* Server Components cannot set cookies; proxy.ts refreshes the session. */ }
      },
    },
  });
}

const store = globalThis as unknown as { demoDb?: Promise<PGlite> };
const demoDb = () => (store.demoDb ??= createLocalDb({ seed: true }));
const ident = (s: string) => { if (!/^[a-z_]+$/.test(s)) throw new Error("bad identifier"); return s; };

async function demo(): Promise<Db> {
  const pg = await demoDb();
  const userId = (await cookies()).get(DEMO_COOKIE)?.value ?? DEMO_DEFAULT;
  return {
    userId,
    async select<T>(table: string, filter: Filter = {}) {
      const keys = Object.keys(filter);
      const where = keys.map((k, i) => `${ident(k)}::text = $${i + 1}`).join(" and ");
      const rows = await queryAs<{ j: T }>(pg, userId,
        `select to_jsonb(t) j from ${ident(table)} t ${where && "where " + where}`, Object.values(filter));
      return rows.map((r) => r.j);
    },
    async rpc<T>(fn: string, args: Record<string, unknown> = {}) {
      const keys = Object.keys(args);
      const values = keys.map((k) => (typeof args[k] === "object" && args[k] !== null ? JSON.stringify(args[k]) : args[k]));
      const call = keys.map((k, i) => `${ident(k)} => $${i + 1}`).join(", ");
      const rows = await queryAs<{ r: T }>(pg, userId, `select ${ident(fn)}(${call}) r`, values);
      return rows[0].r;
    },
  };
}

/** The signed-in user's database access, or null when signed out. */
export const getDb = cache(async (): Promise<Db | null> => {
  if (isDemo) return demo();
  if (!isConfigured) return null;
  const sb = await supabase();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  return {
    userId: data.user.id,
    async select<T>(table: string, filter: Filter = {}) {
      const out: T[] = [];
      for (let from = 0; ; from += 1000) {
        const { data: rows, error } = await sb.from(table).select("*").match(filter)
          .order(ORDER[table]?.[0] ?? "id").order(ORDER[table]?.[1] ?? ORDER[table]?.[0] ?? "id").range(from, from + 999);
        if (error) throw new Error(error.message);
        out.push(...(rows as T[]));
        if (rows.length < 1000) return out;
      }
    },
    async rpc<T>(fn: string, args: Record<string, unknown> = {}) {
      const { data: r, error } = await sb.rpc(fn, args);
      if (error) throw new Error(error.message);
      return r as T;
    },
  };
});
/** Stable paging column for tables without an id. */
const ORDER: Record<string, string[]> = { stages: ["code"], domains: ["code"], field_results: ["assessment_id", "item_id"], question_keys: ["question_id"],
  lesson_progress: ["employee_id", "lesson_id"], session_attendees: ["session_id", "employee_id"] };

/** Every fake person, for the demo switcher only. */
export async function demoUsers() {
  if (!isDemo) return [];
  const pg = await demoDb();
  return (await pg.query<{ id: string; full_name_ar: string; full_name_en: string; role: string }>(
    "select id, full_name_ar, full_name_en, role::text from employees where is_demo order by employee_no")).rows;
}

/** Calls a function granted to anonymous visitors, such as the public certificate check. */
export async function publicRpc<T>(fn: string, args: Record<string, unknown>): Promise<T | null> {
  if (isDemo) {
    const pg = await demoDb();
    const keys = Object.keys(args);
    const call = keys.map((k, i) => `${ident(k)} => $${i + 1}`).join(", ");
    return pg.transaction(async (tx) => {
      await tx.exec("set local role anon");
      return (await tx.query<{ r: T }>(`select ${ident(fn)}(${call}) r`, Object.values(args))).rows[0]?.r ?? null;
    });
  }
  if (!isConfigured) return null;
  const client = createClient(url!, key!, { auth: { persistSession: false } });
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}
