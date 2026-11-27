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
export type LessonKind = "article" | "video" | "document" | "link";
export type Course = {
  id: string; stage_code: string | null; title_ar: string; title_en: string | null; summary_ar: string | null; summary_en: string | null;
  sort: number; is_published: boolean; approval: Approval;
};
export type Lesson = {
  id: string; course_id: string; sort: number; kind: LessonKind; title_ar: string; title_en: string | null;
  body_ar: string | null; body_en: string | null; url: string | null; minutes: number | null; approval: Approval; file_path: string | null;
};
export type Progress = { employee_id: string; lesson_id: string; completed_at: string };
export type Attendance = "invited" | "attended" | "absent" | "excused";
export type TrainingSession = {
  id: string; title_ar: string; title_en: string | null; course_id: string | null; branch_id: string | null; location: string | null;
  starts_at: string; ends_at: string; capacity: number | null; created_by: string;
};
export type Attendee = { session_id: string; employee_id: string; status: Attendance; marked_at: string | null };
export type Notification = {
  id: string; employee_id: string; kind: string; title_ar: string; title_en: string | null; link: string | null; created_at: string; read_at: string | null;
};
export type Certificate = {
  id: string; code: string; enrollment_id: string; issued_by: string; issued_at: string; revoked_at: string | null; revoke_reason: string | null;
};
export type GoalStatus = "open" | "done" | "dropped";
export type Goal = {
  id: string; employee_id: string; title_ar: string; title_en: string | null; due_date: string | null; status: GoalStatus;
  created_by: string; created_at: string; done_at: string | null;
};
