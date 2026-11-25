"use server";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { validateEmployees, type CsvError } from "./csv";
import { DEMO_COOKIE, isConfigured, isDemo, supabase } from "./db";
import { isLocale } from "./i18n";
import { requireUser } from "./session";
import type { Branch, Item } from "./types";

export type State = { ok?: boolean; error?: string; count?: number; errors?: CsvError[] };
const str = (f: FormData, k: string) => { const v = f.get(k); return typeof v === "string" ? v.trim() : ""; };
const loc = (f: FormData) => (isLocale(str(f, "locale")) ? str(f, "locale") : "ar");

export async function signIn(_: State, f: FormData): Promise<State> {
  if (!isConfigured) return { error: "failed" };
  const origin = (await headers()).get("origin");
  const sb = await supabase();
  const { error } = await sb.auth.signInWithOtp({
    email: str(f, "email").toLowerCase(),
    options: { emailRedirectTo: `${origin}/auth/callback?locale=${loc(f)}` },
  });
  return error ? { error: "failed" } : { ok: true };
}

export async function signOut(f: FormData) {
  if (isConfigured) await (await supabase()).auth.signOut();
  redirect(`/${loc(f)}/login`);
}

export async function switchDemoUser(f: FormData) {
  if (isDemo) (await cookies()).set(DEMO_COOKIE, str(f, "user"), { httpOnly: true, sameSite: "lax", path: "/" });
  redirect(`/${loc(f)}`);
}

export async function importCsv(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  const file = f.get("file");
  if (!(file instanceof File) || !file.size) return { error: "failed" };
  const branches = await db.select<Branch>("branches");
  const { rows, errors } = validateEmployees(await file.text(), branches.map((b) => b.code));
  if (errors.length) return { errors };
  try {
    const count = await db.rpc<number>("import_employees", { p_rows: rows });
    revalidatePath("/", "layout");
    return { ok: true, count };
  } catch { return { error: "failed" }; }
}

export async function saveSettings(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  const raw = ["course_days", "theory_pass", "field_pass", "critical_pass"].map((k) => str(f, k));
  const [days, theory, field, critical] = raw.map(Number);
  if (raw.includes("") || !Number.isInteger(days) || [theory, field, critical].some((n) => !(n >= 0 && n <= 100))) return { error: "failed" };
  try {
    await db.rpc("update_settings", { p_course_days: days, p_theory: theory, p_field: field, p_critical: critical });
  } catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addBranch(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  try {
    await db.rpc("add_branch", { p_code: str(f, "code"), p_name_ar: str(f, "name_ar"), p_name_en: str(f, "name_en") });
  } catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function submitTest(_: State, f: FormData): Promise<State> {
  const { db, locale } = await requireUser(loc(f));
  const answers: Record<string, string> = {};
  for (const [k, v] of f) if (k.startsWith("q_") && typeof v === "string") answers[k.slice(2)] = v;
  try {
    await db.rpc("submit_theory_attempt", { p_enrollment: str(f, "enrollment"), p_test: str(f, "test"), p_answers: answers });
  } catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  redirect(`/${locale}`);
}

export async function submitAssessment(_: State, f: FormData): Promise<State> {
  const { db, locale } = await requireUser(loc(f), ["supervisor", "admin"]);
  const enrollment = str(f, "enrollment"), checklist = str(f, "checklist");
  const items = await db.select<Item>("checklist_items", { checklist_id: checklist });
  const results = items.filter((i) => i.approval !== "pending_quality")
    .map((i) => ({ item_id: i.id, result: str(f, `r_${i.id}`), note: str(f, `n_${i.id}`) }));
  if (results.some((r) => !r.result)) return { error: "answerAll" };
  try {
    await db.rpc("submit_field_assessment", { p_enrollment: enrollment, p_checklist: checklist, p_results: results });
  } catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  redirect(`/${locale}/trainee/${enrollment}`);
}
