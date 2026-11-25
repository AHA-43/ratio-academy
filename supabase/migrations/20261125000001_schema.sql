-- Ratio Coffee Academy: core schema
create type app_role as enum ('trainee', 'supervisor', 'admin');
create type approval_status as enum ('draft', 'pending_quality', 'approved');
create type check_result as enum ('meets', 'does_not_meet');

create table branches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text,
  is_demo boolean not null default false
);

create table employees (
  id uuid primary key default gen_random_uuid(),
  employee_no text not null unique,
  auth_user_id uuid unique references auth.users (id) on delete set null,
  full_name_ar text not null,
  full_name_en text,
  email text check (email = lower(email)),
  role app_role not null default 'trainee',
  branch_id uuid not null references branches (id),
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index employees_email_key on employees (email) where email is not null;
create index on employees (branch_id);

create table stages (
  code text primary key check (code in ('foundational', 'intermediate', 'advanced')),
  sort int not null unique,
  name_ar text not null,
  name_en text not null
);

-- Domain names are not approved yet, so they stay null.
create table domains (
  code text primary key check (code ~ '^[A-H]$'),
  name_ar text,
  name_en text,
  approval approval_status not null default 'draft'
);

-- Single row. The pass criteria are an unapproved draft and editable.
create table academy_settings (
  id int primary key default 1 check (id = 1),
  course_days int not null check (course_days between 1 and 365),
  theory_pass numeric(5,2) not null check (theory_pass between 0 and 100),
  field_pass numeric(5,2) not null check (field_pass between 0 and 100),
  critical_pass numeric(5,2) not null check (critical_pass between 0 and 100),
  criteria_status approval_status not null default 'draft',
  updated_at timestamptz not null default now(),
  updated_by uuid references employees (id)
);

create table enrollments (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id),
  stage_code text not null references stages (code),
  start_date date not null,
  course_days int not null check (course_days > 0), -- snapshot of the setting
  unique (employee_id, stage_code)
);

create table theory_tests (
  id uuid primary key default gen_random_uuid(),
  stage_code text not null references stages (code),
  title_ar text not null,
  title_en text,
  is_published boolean not null default false,
  approval approval_status not null default 'draft',
  is_demo boolean not null default false
);

create table questions (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references theory_tests (id) on delete restrict,
  domain_code text references domains (code),
  sort int not null,
  prompt_ar text not null,
  prompt_en text,
  options jsonb not null check (jsonb_typeof(options) = 'array'), -- [{id, ar, en}]
  approval approval_status not null default 'draft',
  unique (test_id, sort)
);

-- Separate table so trainees can never read the answers.
create table question_keys (
  question_id uuid primary key references questions (id) on delete cascade,
  correct_option text not null
);

create table theory_attempts (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments (id),
  test_id uuid not null references theory_tests (id),
  answers jsonb not null, -- {question_id: option_id}
  score numeric(5,2) not null check (score between 0 and 100),
  submitted_at timestamptz not null default clock_timestamp()
);
create index on theory_attempts (enrollment_id, test_id, submitted_at desc);

create table checklists (
  id uuid primary key default gen_random_uuid(),
  stage_code text not null references stages (code),
  title_ar text not null,
  title_en text,
  is_published boolean not null default false,
  approval approval_status not null default 'draft',
  is_demo boolean not null default false
);

create table checklist_items (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references checklists (id) on delete restrict,
  domain_code text references domains (code),
  sort int not null,
  prompt_ar text not null,
  prompt_en text,
  is_critical boolean not null default false,
  approval approval_status not null default 'draft', -- pending_quality is shown but never scored
  unique (checklist_id, sort)
);

create table field_assessments (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments (id),
  checklist_id uuid not null references checklists (id),
  assessor_id uuid not null references employees (id),
  field_score numeric(5,2) not null check (field_score between 0 and 100),
  critical_score numeric(5,2) check (critical_score between 0 and 100), -- null: no critical items
  submitted_at timestamptz not null default clock_timestamp()
);
create index on field_assessments (enrollment_id, checklist_id, submitted_at desc);

create table field_results (
  assessment_id uuid not null references field_assessments (id) on delete cascade,
  item_id uuid not null references checklist_items (id),
  result check_result not null,
  note text,
  primary key (assessment_id, item_id)
);

-- Append-only log of approval decisions. Starts empty: nothing is approved.
create table approvals (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('criteria', 'domain', 'theory_test', 'question', 'checklist', 'checklist_item')),
  entity_id text not null,
  decision approval_status not null,
  decided_by uuid not null references employees (id),
  note text,
  decided_at timestamptz not null default now()
);

insert into stages (code, sort, name_ar, name_en) values
  ('foundational', 1, 'التأسيسية', 'Foundational'),
  ('intermediate', 2, 'المتوسطة', 'Intermediate'),
  ('advanced', 3, 'المتقدمة', 'Advanced');
insert into domains (code) select chr(c) from generate_series(65, 72) c;
insert into academy_settings (course_days, theory_pass, field_pass, critical_pass) values (21, 80, 90, 100);
