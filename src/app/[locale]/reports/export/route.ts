import { loadReports } from "@/lib/reports";
import { requireUser } from "@/lib/session";

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  // Quote everything and neutralise spreadsheet formulas.
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

/** Readiness per enrollment as CSV, with a BOM so Excel shows Arabic correctly. */
export async function GET(_: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { db } = await requireUser((await params).locale, ["admin"]);
  const r = await loadReports(db);
  const certOf = (id: string) => r.certs.find((c) => c.enrollment_id === id && !c.revoked_at)?.code;
  const head = ["employee_no", "full_name_ar", "full_name_en", "branch_code", "branch", "region", "stage", "start_date", "course_day",
    "theory", "field", "critical", "readiness", "provisional", "certificate_code"];
  const rows = r.list.map((e) => [e.employee.employee_no, e.employee.full_name_ar, e.employee.full_name_en, e.branch?.code, e.branch?.name_ar,
    r.regionOf(e)?.name_ar, e.stage.code, e.start_date, e.day, e.scores.theory, e.scores.field, e.scores.critical, e.readiness,
    r.settings.criteria_status !== "approved", certOf(e.id)]);
  const csv = "﻿" + [head, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(new Date());
  return new Response(csv, { headers: {
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="ratio-academy-readiness-${day}.csv"`,
    "cache-control": "no-store",
  } });
}
