"use server";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { validateBranches, validateEmployees, type CsvError } from "./csv";
import { DEMO_COOKIE, isConfigured, isDemo, publicRpc, supabase } from "./db";
import { isLocale } from "./i18n";
import { requireUser } from "./session";
import type { Branch, Item, Region } from "./types";

export type State = { ok?: boolean; error?: string; count?: number; errors?: CsvError[] };
const str = (f: FormData, k: string) => { const v = f.get(k); return typeof v === "string" ? v.trim() : ""; };
const loc = (f: FormData) => (isLocale(str(f, "locale")) ? str(f, "locale") : "ar");

const authError = (error: { status?: number; message: string }) =>
  error.status === 429 || /rate limit/i.test(error.message) ? "loginRateLimit"
    : !error.status || error.status >= 500 ? "loginUnavailable" : "failed";

/** Email and password sign-in. Accounts exist only for people an administrator invited. */
export async function signIn(_: State, f: FormData): Promise<State> {
  if (!isConfigured) return { error: "failed" };
  const sb = await supabase();
  const { error } = await sb.auth.signInWithPassword({ email: str(f, "email").toLowerCase(), password: f.get("password")?.toString() ?? "" });
  if (error) return { error: error.status === 400 || /invalid/i.test(error.message) ? "badCredentials" : authError(error) };
  await sb.rpc("link_my_account");
  redirect(`/${loc(f)}`);
}

/** First sign-in or forgotten password: email a one-time link, but only to invited addresses. Same answer either way. */
export async function requestPasswordLink(_: State, f: FormData): Promise<State> {
  if (!isConfigured) return { error: "failed" };
  const email = str(f, "email").toLowerCase();
  if (!(await publicRpc<boolean>("is_invited", { p_email: email }))) return { ok: true };
  const origin = (await headers()).get("origin");
  const { error } = await (await supabase()).auth.signInWithOtp({
    email, options: { emailRedirectTo: `${origin}/auth/callback?locale=${loc(f)}&next=password` },
  });
  return error ? { error: authError(error) } : { ok: true };
}

export async function setPassword(_: State, f: FormData): Promise<State> {
  if (!isConfigured) return { error: "failed" };
  await requireUser(loc(f));
  const pw = f.get("password")?.toString() ?? "";
  if (pw.length < 8) return { error: "passwordShort" };
  if (pw !== f.get("confirm")?.toString()) return { error: "passwordMismatch" };
  const { error } = await (await supabase()).auth.updateUser({ password: pw });
  if (error) return { error: /different|same/i.test(error.message) ? "passwordSame" : /weak|pwned/i.test(error.message) ? "passwordWeak" : authError(error) };
  return { ok: true };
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

const KINDS = ["theory_test", "checklist", "course"];

export async function saveDomain(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  try { await db.rpc("save_domain", { p_code: str(f, "code"), p_name_ar: str(f, "name_ar"), p_name_en: str(f, "name_en") }); }
  catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function createContent(_: State, f: FormData): Promise<State> {
  const { db, locale } = await requireUser(loc(f), ["admin"]);
  const kind = str(f, "kind");
  if (!KINDS.includes(kind)) return { error: "failed" };
  let id: string;
  try {
    id = await db.rpc<string>("create_content", { p_kind: kind, p_stage: str(f, "stage"), p_title_ar: str(f, "title_ar"), p_title_en: str(f, "title_en") });
  } catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  redirect(`/${locale}/content/${kind}/${id}`);
}

export async function addQuestion(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  const options = [1, 2, 3, 4].flatMap((n) => {
    const ar = str(f, `opt_ar_${n}`);
    return ar ? [{ n, id: "abcd"[n - 1], ar, en: str(f, `opt_en_${n}`) || undefined }] : [];
  });
  const correct = options.find((o) => String(o.n) === str(f, "correct"));
  if (!correct) return { error: "failed" };
  try {
    await db.rpc("add_question", {
      p_test: str(f, "parent"), p_domain: str(f, "domain"), p_prompt_ar: str(f, "prompt_ar"), p_prompt_en: str(f, "prompt_en"),
      p_options: options.map(({ id, ar, en }) => ({ id, ar, ...(en ? { en } : {}) })), p_correct: correct.id,
    });
  } catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addItem(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  try {
    await db.rpc("add_item", { p_checklist: str(f, "parent"), p_domain: str(f, "domain"), p_prompt_ar: str(f, "prompt_ar"),
      p_prompt_en: str(f, "prompt_en"), p_critical: f.get("critical") === "on" });
  } catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function togglePublish(f: FormData) {
  const { db } = await requireUser(loc(f), ["admin"]);
  if (!KINDS.includes(str(f, "kind"))) return;
  await db.rpc("set_published", { p_kind: str(f, "kind"), p_id: str(f, "id"), p_published: str(f, "publish") === "1" });
  revalidatePath("/", "layout");
}

export async function recordDecision(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  try {
    await db.rpc("record_approval", { p_type: str(f, "type"), p_id: str(f, "id"), p_decision: str(f, "decision"), p_note: str(f, "note") });
  } catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function importBranchesCsv(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  const file = f.get("file");
  if (!(file instanceof File) || !file.size) return { error: "failed" };
  const regions = await db.select<Region>("regions");
  const { rows, errors } = validateBranches(await file.text(), regions.map((r) => r.code));
  if (errors.length) return { errors };
  try {
    const count = await db.rpc<number>("import_branches", { p_rows: rows });
    revalidatePath("/", "layout");
    return { ok: true, count };
  } catch { return { error: "failed" }; }
}

export async function setRegionScope(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  try { await db.rpc("set_region_scope", { p_employee_no: str(f, "employee_no"), p_region_code: str(f, "region") }); }
  catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function createCourse(_: State, f: FormData): Promise<State> {
  const { db, locale } = await requireUser(loc(f), ["admin"]);
  let id: string;
  try {
    id = await db.rpc<string>("create_course", { p_stage: str(f, "stage"), p_title_ar: str(f, "title_ar"), p_title_en: str(f, "title_en"),
      p_summary_ar: str(f, "summary_ar"), p_summary_en: str(f, "summary_en") });
  } catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  redirect(`/${locale}/content/course/${id}`);
}

export async function addLesson(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  const minutes = Number(str(f, "minutes"));
  try {
    await db.rpc("add_lesson", { p_course: str(f, "parent"), p_kind: str(f, "kind"), p_title_ar: str(f, "title_ar"), p_title_en: str(f, "title_en"),
      p_body_ar: str(f, "body_ar"), p_body_en: str(f, "body_en"), p_url: str(f, "url"),
      p_minutes: Number.isInteger(minutes) && minutes > 0 ? minutes : null, p_file_path: str(f, "file_path") || null });
  } catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function completeLesson(f: FormData) {
  const { db } = await requireUser(loc(f));
  await db.rpc("complete_lesson", { p_lesson: str(f, "lesson") });
  revalidatePath("/", "layout");
}

export async function createSession(_: State, f: FormData): Promise<State> {
  const { db, locale } = await requireUser(loc(f), ["supervisor", "admin"]);
  // datetime-local inputs carry Riyadh wall time.
  const at = (k: string) => (str(f, k) ? `${str(f, k)}:00+03:00` : "");
  const cap = Number(str(f, "capacity"));
  let id: string;
  try {
    id = await db.rpc<string>("create_session", { p_title_ar: str(f, "title_ar"), p_title_en: str(f, "title_en"),
      p_course: str(f, "course") || null, p_branch: str(f, "branch") || null, p_location: str(f, "location"),
      p_starts: at("starts"), p_ends: at("ends"), p_capacity: Number.isInteger(cap) && cap > 0 ? cap : null });
  } catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  redirect(`/${locale}/sessions/${id}`);
}

export async function inviteToSession(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["supervisor", "admin"]);
  const ids = f.getAll("emp").filter((v): v is string => typeof v === "string" && v.length > 0);
  if (!ids.length) return { error: "failed" };
  try {
    const count = await db.rpc<number>("invite_to_session", { p_session: str(f, "session"), p_employees: ids });
    revalidatePath("/", "layout");
    return { ok: true, count };
  } catch { return { error: "failed" }; }
}

export async function markAttendance(f: FormData) {
  const { db } = await requireUser(loc(f), ["supervisor", "admin"]);
  await db.rpc("mark_attendance", { p_session: str(f, "session"), p_employee: str(f, "employee"), p_status: str(f, "status") });
  revalidatePath("/", "layout");
}

export async function markAllRead(f: FormData) {
  const { db } = await requireUser(loc(f));
  await db.rpc("mark_notifications_read");
  revalidatePath("/", "layout");
}

export async function issueCertificate(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  try { await db.rpc("issue_certificate", { p_enrollment: str(f, "enrollment") }); }
  catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function revokeCertificate(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  try { await db.rpc("revoke_certificate", { p_certificate: str(f, "certificate"), p_reason: str(f, "reason") }); }
  catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addGoal(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["supervisor", "admin"]);
  try {
    await db.rpc("add_goal", { p_employee: str(f, "employee"), p_title_ar: str(f, "title_ar"), p_title_en: str(f, "title_en"), p_due: str(f, "due") || null });
  } catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setGoalStatus(f: FormData) {
  const { db } = await requireUser(loc(f));
  await db.rpc("set_goal_status", { p_goal: str(f, "goal"), p_status: str(f, "status") });
  revalidatePath("/", "layout");
}

export async function setEmployeeActive(f: FormData) {
  const { db } = await requireUser(loc(f), ["admin"]);
  await db.rpc("set_employee_active", { p_employee: str(f, "employee"), p_active: str(f, "active") === "1" });
  revalidatePath("/", "layout");
}

export async function setEmployeeRole(f: FormData) {
  const { db } = await requireUser(loc(f), ["admin"]);
  await db.rpc("set_employee_role", { p_employee: str(f, "employee"), p_role: str(f, "role") });
  revalidatePath("/", "layout");
}

export async function enrollEmployee(_: State, f: FormData): Promise<State> {
  const { db } = await requireUser(loc(f), ["admin"]);
  try { await db.rpc("enroll_employee", { p_employee: str(f, "employee"), p_stage: str(f, "stage"), p_start: str(f, "start") }); }
  catch { return { error: "failed" }; }
  revalidatePath("/", "layout");
  return { ok: true };
}
