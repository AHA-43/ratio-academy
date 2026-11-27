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
