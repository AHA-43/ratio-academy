export type ImportRow = Record<(typeof COLUMNS)[number], string>;
export type CsvError = { row: number; message: string };

const REQUIRED = ["employee_no", "full_name_ar", "role", "branch_code"] as const;
const COLUMNS = [...REQUIRED, "full_name_en", "email", "stage", "start_date"] as const;
const STAGES = ["foundational", "intermediate", "advanced"];

/** Parses quoted CSV. Accepts a BOM, CRLF, and comma or semicolon (Excel) separators. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const header = text.split(/\r?\n/, 1)[0];
  const sep = header.includes(",") ? "," : header.includes(";") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const endRow = () => {
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
    row = []; cell = "";
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell.trim()); cell = ""; }
    else if (ch === "\n" || (ch === "\r" && text[i + 1] !== "\n")) endRow();
    else if (ch !== "\r") cell += ch;
  }
  if (quoted) throw new Error("unclosed quote");
  endRow();
  return rows;
}

const isDate = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

export function validateEmployees(text: string, branchCodes: string[]): { rows: ImportRow[]; errors: CsvError[] } {
  let table: string[][];
  try { table = parseCsv(text); } catch { return { rows: [], errors: [{ row: 0, message: "unclosed quote" }] }; }
  const header = (table[0] ?? []).map((h) => h.toLowerCase());
  const missing = REQUIRED.filter((c) => !header.includes(c));
  if (missing.length) return { rows: [], errors: [{ row: 1, message: `missing columns: ${missing.join(", ")}` }] };
  if (table.length < 2) return { rows: [], errors: [{ row: 1, message: "no data rows" }] };

  const errors: CsvError[] = [];
  const seenNo = new Set<string>(), seenEmail = new Set<string>();
  const rows = table.slice(1).map((cells, i) => {
    const r = Object.fromEntries(COLUMNS.map((c) => [c, cells[header.indexOf(c)] ?? ""])) as ImportRow;
    r.email = r.email.toLowerCase(); r.role = r.role.toLowerCase(); r.stage = r.stage.toLowerCase();
    const bad = (message: string) => errors.push({ row: i + 2, message });
    if (cells.length !== header.length) bad("column count does not match the header");
    for (const c of REQUIRED) if (!r[c]) bad(`${c} is required`);
    if (r.role && !["trainee", "supervisor"].includes(r.role)) bad("role must be trainee or supervisor");
    if (r.branch_code && !branchCodes.includes(r.branch_code)) bad(`unknown branch_code: ${r.branch_code}`);
    if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) bad("invalid email");
    if (r.stage && !STAGES.includes(r.stage)) bad(`stage must be one of: ${STAGES.join(", ")}`);
    if (r.stage && !isDate(r.start_date)) bad("start_date must be a valid YYYY-MM-DD when stage is set");
    if (!r.stage && r.start_date) bad("stage is required when start_date is set");
    if (seenNo.has(r.employee_no)) bad("duplicate employee_no"); else seenNo.add(r.employee_no);
    if (r.email && seenEmail.has(r.email)) bad("duplicate email"); else seenEmail.add(r.email);
    return r;
  });
  return { rows: errors.length ? [] : rows, errors };
}

export type BranchRow = Record<(typeof BRANCH_COLUMNS)[number], string>;
const BRANCH_REQUIRED = ["code", "name_ar"] as const;
const BRANCH_COLUMNS = [...BRANCH_REQUIRED, "name_en", "region_code", "region_name_ar", "region_name_en"] as const;

/** Branch list: one row per branch; a new region needs its Arabic name once in the file. */
export function validateBranches(text: string, knownRegions: string[]): { rows: BranchRow[]; errors: CsvError[] } {
  let table: string[][];
  try { table = parseCsv(text); } catch { return { rows: [], errors: [{ row: 0, message: "unclosed quote" }] }; }
  const header = (table[0] ?? []).map((h) => h.toLowerCase());
  const missing = BRANCH_REQUIRED.filter((c) => !header.includes(c));
  if (missing.length) return { rows: [], errors: [{ row: 1, message: `missing columns: ${missing.join(", ")}` }] };
  if (table.length < 2) return { rows: [], errors: [{ row: 1, message: "no data rows" }] };
  const named = new Set(knownRegions), seen = new Set<string>(), errors: CsvError[] = [];
  const rows = table.slice(1).map((cells, i) => {
    const r = Object.fromEntries(BRANCH_COLUMNS.map((c) => [c, cells[header.indexOf(c)] ?? ""])) as BranchRow;
    const bad = (message: string) => errors.push({ row: i + 2, message });
    if (cells.length !== header.length) bad("column count does not match the header");
    for (const c of BRANCH_REQUIRED) if (!r[c]) bad(`${c} is required`);
    if (seen.has(r.code)) bad("duplicate code"); else seen.add(r.code);
    if (r.region_code) {
      if (r.region_name_ar) named.add(r.region_code);
      else if (!named.has(r.region_code)) bad(`region_name_ar is required for new region ${r.region_code}`);
    } else if (r.region_name_ar || r.region_name_en) bad("region_code is required when a region name is given");
    return r;
  });
  return { rows: errors.length ? [] : rows, errors };
}
