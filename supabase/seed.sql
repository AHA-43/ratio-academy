-- FAKE DEMO DATA ONLY. No real people, recipes, scores or approvals. Never run on production.
insert into branches (id, code, name_ar, name_en, is_demo) values
  ('00000000-0000-4000-8000-0000000000b1', 'DEMO-01', 'فرع وهمي 1', 'Fake Branch 1', true),
  ('00000000-0000-4000-8000-0000000000b2', 'DEMO-02', 'فرع وهمي 2', 'Fake Branch 2', true);

insert into regions (id, code, name_ar, name_en, is_demo) values
  ('00000000-0000-4000-8000-0000000000a9', 'DEMO-R1', 'منطقة وهمية', 'Fake Region', true);
update branches set region_id = '00000000-0000-4000-8000-0000000000a9' where is_demo;

insert into employees (id, employee_no, full_name_ar, full_name_en, email, role, branch_id, is_demo) values
  ('00000000-0000-4000-8000-000000000001', 'DEMO-001', 'مسؤول وهمي', 'Fake Admin', 'admin@example.com', 'admin', '00000000-0000-4000-8000-0000000000b1', true),
  ('00000000-0000-4000-8000-000000000002', 'DEMO-002', 'مشرف وهمي', 'Fake Supervisor', 'supervisor@example.com', 'supervisor', '00000000-0000-4000-8000-0000000000b1', true),
  ('00000000-0000-4000-8000-000000000003', 'DEMO-003', 'متدرب وهمي 1', 'Fake Trainee 1', 'trainee1@example.com', 'trainee', '00000000-0000-4000-8000-0000000000b1', true),
  ('00000000-0000-4000-8000-000000000004', 'DEMO-004', 'متدرب وهمي 2', 'Fake Trainee 2', 'trainee2@example.com', 'trainee', '00000000-0000-4000-8000-0000000000b1', true),
  ('00000000-0000-4000-8000-000000000005', 'DEMO-005', 'متدرب وهمي 3', 'Fake Trainee 3', 'trainee3@example.com', 'trainee', '00000000-0000-4000-8000-0000000000b1', true),
  ('00000000-0000-4000-8000-000000000007', 'DEMO-007', 'مدير إقليمي وهمي', 'Fake Regional Manager', 'regional@example.com', 'supervisor', '00000000-0000-4000-8000-0000000000b1', true),
  ('00000000-0000-4000-8000-000000000006', 'DEMO-006', 'متدرب وهمي 4 (فرع آخر)', 'Fake Trainee 4 (other branch)', 'trainee4@example.com', 'trainee', '00000000-0000-4000-8000-0000000000b2', true);

insert into enrollments (id, employee_id, stage_code, start_date, course_days)
select ('00000000-0000-4000-8000-0000000000e' || right(employee_no, 1))::uuid, id, 'foundational', current_date - 4, 21
from employees where is_demo and role = 'trainee';

insert into theory_tests (id, stage_code, title_ar, title_en, is_published, is_demo) values
  ('00000000-0000-4000-8000-0000000000a1', 'foundational', 'اختبار تجريبي وهمي', 'Fake demo test', true, true);
insert into questions (id, test_id, domain_code, sort, prompt_ar, prompt_en, options)
select ('00000000-0000-4000-8000-00000000f00' || n)::uuid, '00000000-0000-4000-8000-0000000000a1', chr(64 + n), n,
  'سؤال وهمي ' || n || ': اختر الخيار الثاني', 'Fake question ' || n || ': choose the second option',
  '[{"id":"a","ar":"الخيار الأول","en":"First option"},{"id":"b","ar":"الخيار الثاني","en":"Second option"},{"id":"c","ar":"الخيار الثالث","en":"Third option"}]'
from generate_series(1, 5) n;
insert into question_keys select id, 'b' from questions where test_id = '00000000-0000-4000-8000-0000000000a1';

insert into checklists (id, stage_code, title_ar, title_en, is_published, is_demo) values
  ('00000000-0000-4000-8000-0000000000c1', 'foundational', 'قائمة فحص تجريبية وهمية', 'Fake demo checklist', true, true);
insert into checklist_items (id, checklist_id, domain_code, sort, prompt_ar, prompt_en, is_critical)
select ('00000000-0000-4000-8000-00000000d0' || lpad(n::text, 2, '0'))::uuid, '00000000-0000-4000-8000-0000000000c1',
  chr(65 + (n - 1) % 8), n, 'بند وهمي ' || n, 'Fake item ' || n, n <= 2
from generate_series(1, 10) n;
-- Placeholders only: no procedure and no product names are approved.
insert into checklist_items (checklist_id, sort, prompt_ar, prompt_en, approval) values
  ('00000000-0000-4000-8000-0000000000c1', 11, 'إجراء Backflush', 'Backflush procedure', 'pending_quality'),
  ('00000000-0000-4000-8000-0000000000c1', 12, 'أسماء المنتجات', 'Product names', 'pending_quality');

-- Fake results: trainee 1 passes everything, trainee 2 fails one critical item, trainee 3 has theory only.
insert into theory_attempts (enrollment_id, test_id, answers, score) values
  ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000a1', '{}', 100),
  ('00000000-0000-4000-8000-0000000000e4', '00000000-0000-4000-8000-0000000000a1', '{}', 80),
  ('00000000-0000-4000-8000-0000000000e5', '00000000-0000-4000-8000-0000000000a1', '{}', 80);
insert into field_assessments (id, enrollment_id, checklist_id, assessor_id, field_score, critical_score) values
  ('00000000-0000-4000-8000-00000000fa01', '00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000002', 100, 100),
  ('00000000-0000-4000-8000-00000000fa02', '00000000-0000-4000-8000-0000000000e4', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000002', 90, 50);
insert into field_results (assessment_id, item_id, result)
select a.id, i.id, (case when a.critical_score = 50 and i.sort = 1 then 'does_not_meet' else 'meets' end)::check_result
from field_assessments a, checklist_items i where i.approval <> 'pending_quality';

-- Fake demo admin may approve, only so the approvals screen can be shown. Real approvers are set in the database.
update employees set can_approve = true where id = '00000000-0000-4000-8000-000000000001';
update employees set scope_region_id = '00000000-0000-4000-8000-0000000000a9' where employee_no = 'DEMO-007';

-- Fake learning library, session and notifications for the demo. No real training content.
insert into courses (id, stage_code, title_ar, title_en, summary_ar, summary_en, sort, is_published, is_demo) values
  ('00000000-0000-4000-8000-0000000000c5', 'foundational', 'دورة وهمية 1', 'Fake course 1', 'وصف وهمي للعرض فقط', 'Fake description for the demo', 1, true, true),
  ('00000000-0000-4000-8000-0000000000c6', null, 'دورة وهمية عامة', 'Fake open course', 'متاحة لكل الموظفين في العرض', 'Open to every employee in the demo', 2, true, true);
insert into lessons (id, course_id, sort, kind, title_ar, title_en, body_ar, body_en, url, minutes, approval) values
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-0000000000c5', 1, 'article', 'درس وهمي 1', 'Fake lesson 1', 'هذا نص وهمي للعرض فقط.' || chr(10) || chr(10) || 'لا يحتوي محتوى تدريبيًا حقيقيًا.', 'Fake text for the demo only.', null, 5, 'draft'),
  ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-0000000000c5', 2, 'video', 'درس وهمي 2 (فيديو)', 'Fake lesson 2 (video)', null, null, 'https://example.com/fake-video', 8, 'draft'),
  ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-0000000000c5', 3, 'document', 'درس وهمي 3 (ملف)', 'Fake lesson 3 (document)', null, null, 'https://example.com/fake.pdf', 10, 'draft'),
  ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-0000000000c6', 1, 'article', 'درس وهمي عام', 'Fake open lesson', 'نص وهمي.', 'Fake text.', null, 3, 'draft'),
  ('00000000-0000-4000-8000-000000000105', '00000000-0000-4000-8000-0000000000c6', 2, 'link', 'درس ينتظر الجودة', 'Lesson awaiting Quality', null, null, 'https://example.com/pending', 4, 'pending_quality');
insert into lesson_progress (employee_id, lesson_id) values
  ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000101'),
  ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000102'),
  ('00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000101');
insert into training_sessions (id, title_ar, title_en, course_id, branch_id, location, starts_at, ends_at, capacity, created_by, is_demo) values
  ('00000000-0000-4000-8000-0000000005e1', 'جلسة تدريب وهمية', 'Fake training session', '00000000-0000-4000-8000-0000000000c5',
   '00000000-0000-4000-8000-0000000000b1', 'موقع وهمي', (current_date + 2) + time '09:00', (current_date + 2) + time '11:00', 8,
   '00000000-0000-4000-8000-000000000002', true);
insert into session_attendees (session_id, employee_id) select '00000000-0000-4000-8000-0000000005e1', id
  from employees where employee_no in ('DEMO-003', 'DEMO-004', 'DEMO-005');
insert into notifications (employee_id, kind, title_ar, title_en, link) values
  ('00000000-0000-4000-8000-000000000003', 'session', 'دعوة لجلسة تدريب: جلسة تدريب وهمية', 'Training session invite: Fake training session', '/sessions');

-- Fake development goals for the demo.
insert into development_goals (employee_id, title_ar, title_en, due_date, created_by) values
  ('00000000-0000-4000-8000-000000000003', 'هدف وهمي 1', 'Fake goal 1', current_date + 7, '00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000003', 'هدف وهمي 2', 'Fake goal 2', current_date + 30, '00000000-0000-4000-8000-000000000002');
