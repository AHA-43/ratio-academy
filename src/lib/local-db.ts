import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";

// Minimal stand-in for what Supabase provides, for demo mode and tests only.
const SUPABASE_STUB = `
  create role anon; create role authenticated; create schema auth;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
  alter table storage.objects enable row level security;
`;

/** In-memory Postgres with the real migrations, optionally seeded with the fake data. */
export async function createLocalDb(opts: { seed: boolean }): Promise<PGlite> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  const root = path.join(process.cwd(), "supabase");
  await db.exec(SUPABASE_STUB);
  for (const f of (await readdir(path.join(root, "migrations"))).sort())
    await db.exec(await readFile(path.join(root, "migrations", f), "utf8"));
  if (opts.seed) {
    await db.exec(await readFile(path.join(root, "seed.sql"), "utf8"));
    // Gives each fake employee a fake account whose id equals the employee id.
    await db.exec(`insert into auth.users select id, email, now() from employees where is_demo;
      update employees set auth_user_id = id where is_demo;`);
  }
  return db;
}

/** Runs one statement as a signed-in user, with row level security applied. */
export async function queryAs<T>(db: PGlite, userId: string, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    await tx.exec("set local role authenticated");
    return (await tx.query<T>(sql, params)).rows;
  });
}
