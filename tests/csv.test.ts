import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parseCsv, validateEmployees } from "@/lib/csv";

const H = "employee_no,full_name_ar,role,branch_code,email,stage,start_date\n";
const errs = (body: string) => validateEmployees(H + body, ["B1"]).errors.map((e) => e.message).join("|");

test("parses BOM, CRLF, quotes and semicolons", () => {
  expect(parseCsv('﻿a,b\r\n"x, ""y""",2\r\n\r\n')).toEqual([["a", "b"], ['x, "y"', "2"]]);
  expect(parseCsv("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
});
test("accepts the sample file", () => {
  const { rows, errors } = validateEmployees(readFileSync("supabase/demo/employees.csv", "utf8"), ["DEMO-01"]);
  expect(errors).toEqual([]);
  expect(rows).toHaveLength(2);
});
test("rejects bad rows and imports none of them", () => {
  expect(errs("1,أ,admin,B1,,,")).toContain("role must be");
  expect(errs("1,أ,trainee,XX,,,")).toContain("unknown branch_code");
  expect(errs("1,أ,trainee,B1,nope,,")).toContain("invalid email");
  expect(errs("1,أ,trainee,B1,,foundational,2026-02-30")).toContain("start_date");
  expect(errs("1,أ,trainee,B1,,,\n1,ب,trainee,B1,,,")).toContain("duplicate employee_no");
  expect(errs("1,أ,trainee,B1")).toContain("column count");
  expect(validateEmployees("x,y\n1,2", []).errors[0].message).toContain("missing columns");
  expect(validateEmployees(H + "1,أ,trainee,B1,,,\n2,,trainee,B1,,,", ["B1"]).rows).toEqual([]);
});
