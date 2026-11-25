import { expect, test } from "vitest";
import { courseDay, readinessOf, scoresFor } from "@/lib/readiness";

const c = { theory_pass: 80, field_pass: 90, critical_pass: 100 };
test.each([
  [{ theory: 80, field: 90, critical: 100 }, "fully"],
  [{ theory: 79.99, field: 90, critical: 100 }, "partially"],
  [{ theory: 80, field: 89.99, critical: 100 }, "partially"],
  [{ theory: 100, field: 100, critical: 99 }, "not"],
  [{ theory: 80, field: null, critical: null }, "partially"],
  [{ theory: 100, field: 100, critical: null }, "partially"],
  [{ theory: null, field: null, critical: null }, "not"],
  [{ theory: 50, field: 50, critical: 100 }, "not"],
])("%o is %s", (s, r) => expect(readinessOf(s, c)).toBe(r));

test("changing the settings changes the outcome", () => {
  const s = { theory: 75, field: 90, critical: 100 };
  expect(readinessOf(s, c)).toBe("partially");
  expect(readinessOf(s, { ...c, theory_pass: 70 })).toBe("fully");
});

test("the latest result counts and a missing test leaves no score", () => {
  const at = (test_id: string, score: number, d: string) => ({ id: d, enrollment_id: "e", test_id, score, submitted_at: d });
  const rows = [at("a", 100, "2026-01-01T00:00:00Z"), at("a", 60, "2026-01-02T00:00:00Z")];
  expect(scoresFor(["a"], [], rows, []).theory).toBe(60);
  expect(scoresFor(["a", "b"], [], rows, []).theory).toBeNull();
  expect(scoresFor([], [], [], [])).toEqual({ theory: null, field: null, critical: null });
});

test("course day uses Riyadh time", () => {
  expect(courseDay("2026-11-25", new Date("2026-11-24T20:59:00Z"))).toBe(0);
  expect(courseDay("2026-11-25", new Date("2026-11-24T21:00:00Z"))).toBe(1);
  expect(courseDay("2026-11-25", new Date("2026-12-15T12:00:00Z"))).toBe(21);
});
