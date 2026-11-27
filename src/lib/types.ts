export type Role = "trainee" | "supervisor" | "admin";
export type Approval = "draft" | "pending_quality" | "approved";
export type Region = { id: string; code: string; name_ar: string; name_en: string | null };
export type Branch = { id: string; code: string; name_ar: string; name_en: string | null; region_id: string | null };
export type Employee = {
  id: string; employee_no: string; auth_user_id: string | null; full_name_ar: string; full_name_en: string | null;
  email: string | null; role: Role; branch_id: string; is_active: boolean; can_approve: boolean; scope_region_id: string | null;
};
export type Stage = { code: string; sort: number; name_ar: string; name_en: string };
export type Domain = { code: string; name_ar: string | null; name_en: string | null; approval: Approval };
export type Settings = {
  course_days: number; theory_pass: number; field_pass: number; critical_pass: number; criteria_status: Approval;
};
export type Enrollment = { id: string; employee_id: string; stage_code: string; start_date: string; course_days: number };
/** A theory test or a checklist. */
export type Content = {
  id: string; stage_code: string; title_ar: string; title_en: string | null; is_published: boolean; approval: Approval;
};
export type Question = {
  id: string; test_id: string; domain_code: string | null; sort: number; prompt_ar: string; prompt_en: string | null;
  options: { id: string; ar: string; en?: string }[]; approval: Approval;
};
export type Item = {
  id: string; checklist_id: string; domain_code: string | null; sort: number; prompt_ar: string; prompt_en: string | null;
  is_critical: boolean; approval: Approval;
};
export type Attempt = { id: string; enrollment_id: string; test_id: string; score: number; submitted_at: string };
export type Assessment = {
  id: string; enrollment_id: string; checklist_id: string; assessor_id: string; field_score: number; critical_score: number | null; submitted_at: string;
};
export type FieldResult = { assessment_id: string; item_id: string; result: "meets" | "does_not_meet"; note: string | null };
export type ApprovalRecord = {
  id: string; entity_type: string; entity_id: string; decision: Approval; decided_by: string; note: string | null; decided_at: string;
};
