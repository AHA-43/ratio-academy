import type { Assessment, Attempt, Settings } from "./types";

export type Readiness = "fully" | "partially" | "not";
export type Scores = { theory: number | null; field: number | null; critical: number | null };

const time = (r: { submitted_at: string }) => Date.parse(r.submitted_at);
const latest = <T extends { submitted_at: string }>(rows: T[]): T | undefined =>
  rows.reduce<T | undefined>((a, b) => (!a || time(b) > time(a) ? b : a), undefined);
/** Lowest value, or null when anything is missing. */
const lowest = (v: (number | null | undefined)[]): number | null =>
  v.length && v.every((x) => x != null) ? Math.min(...(v as number[])) : null;

/** Latest result per published test or checklist; the lowest one counts. DRAFT rule, see docs/decisions.md. */
export function scoresFor(testIds: string[], checklistIds: string[], attempts: Attempt[], assessments: Assessment[]): Scores {
  const last = checklistIds.map((id) => latest(assessments.filter((a) => a.checklist_id === id)));
  const criticals = last.filter((a) => a && a.critical_score !== null).map((a) => a!.critical_score);
  return {
    theory: lowest(testIds.map((id) => latest(attempts.filter((a) => a.test_id === id))?.score)),
    field: lowest(last.map((a) => a?.field_score)),
    critical: last.every(Boolean) ? lowest(criticals) : null,
  };
}

/** DRAFT rule: Fully = all three met. Partially = theory or field met and no critical failure. Otherwise Not Ready. */
export function readinessOf(s: Scores, c: Pick<Settings, "theory_pass" | "field_pass" | "critical_pass">): Readiness {
  const theory = s.theory !== null && s.theory >= c.theory_pass;
  const field = s.field !== null && s.field >= c.field_pass;
  if (s.critical !== null && s.critical < c.critical_pass) return "not";
  if (theory && field && s.critical !== null) return "fully";
  return theory || field ? "partially" : "not";
}

/** Course day in Riyadh time: 0 before the start, above courseDays once it ended. */
export function courseDay(startDate: string, now = new Date()): number {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(now);
  return Math.max(0, Math.round((Date.parse(today) - Date.parse(startDate)) / 86_400_000) + 1);
}

/** Share of items met per domain A–H in the given results; null where a domain has no assessed item. */
export function domainScores(items: { id: string; domain_code: string | null }[], results: { item_id: string; result: string }[]) {
  const out: Record<string, number | null> = {};
  for (const code of "ABCDEFGH") {
    const ids = new Set(items.filter((i) => i.domain_code === code).map((i) => i.id));
    const rs = results.filter((r) => ids.has(r.item_id));
    out[code] = rs.length ? Math.trunc((100 * rs.filter((r) => r.result === "meets").length) / rs.length) : null;
  }
  return out;
}
