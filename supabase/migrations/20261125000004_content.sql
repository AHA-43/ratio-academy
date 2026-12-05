-- Content authoring and the approval log. Nothing is approved by default, and nothing here invents content.

-- Who may record "approved" is a decision made in the database, never through the app:
--   update employees set can_approve = true where employee_no = '<رقم>';  -- admins only
alter table employees add column can_approve boolean not null default false;

create function require_approver() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid;
begin
  select id into v from public.employees
  where auth_user_id = auth.uid() and is_active and role = 'admin' and can_approve;
  if v is null then raise exception 'forbidden' using errcode = '42501'; end if;
  return v;
end $$;

-- Naming a domain returns it to draft; its name must be approved again.
create function save_domain(p_code text, p_name_ar text, p_name_en text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.domains set name_ar = nullif(trim(p_name_ar), ''), name_en = nullif(trim(p_name_en), ''), approval = 'draft'
  where code = p_code;
  if not found then raise exception 'unknown domain'; end if;
end $$;

-- Creates an unpublished draft theory test or checklist.
create function create_content(p_kind text, p_stage text, p_title_ar text, p_title_en text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.require_admin();
  if coalesce(trim(p_title_ar), '') = '' then raise exception 'title required'; end if;
  if p_kind = 'theory_test' then
    insert into public.theory_tests (stage_code, title_ar, title_en) values (p_stage, trim(p_title_ar), nullif(trim(p_title_en), ''))
    returning id into v_id;
  elsif p_kind = 'checklist' then
    insert into public.checklists (stage_code, title_ar, title_en) values (p_stage, trim(p_title_ar), nullif(trim(p_title_en), ''))
    returning id into v_id;
  else raise exception 'invalid kind'; end if;
  return v_id;
end $$;

-- p_options: [{id, ar, en}] with at least two options; p_correct is one of their ids. The key is stored apart.
create function add_question(p_test uuid, p_domain text, p_prompt_ar text, p_prompt_en text, p_options jsonb, p_correct text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_ids text[];
begin
  perform public.require_admin();
  if not exists (select 1 from public.theory_tests where id = p_test) then raise exception 'unknown test'; end if;
  if coalesce(trim(p_prompt_ar), '') = '' then raise exception 'prompt required'; end if;
  if jsonb_typeof(p_options) <> 'array' or jsonb_array_length(p_options) < 2 then raise exception 'at least two options'; end if;
  select array_agg(o->>'id') into v_ids from jsonb_array_elements(p_options) o;
  if exists (select 1 from jsonb_array_elements(p_options) o where coalesce(o->>'id', '') = '' or coalesce(trim(o->>'ar'), '') = '')
    or (select count(distinct x) from unnest(v_ids) x) <> array_length(v_ids, 1) then raise exception 'invalid options'; end if;
  if not (p_correct = any (v_ids)) then raise exception 'correct option must be one of the options'; end if;
  insert into public.questions (test_id, domain_code, sort, prompt_ar, prompt_en, options)
  select p_test, nullif(p_domain, ''), coalesce(max(sort), 0) + 1, trim(p_prompt_ar), nullif(trim(p_prompt_en), ''), p_options
  from public.questions where test_id = p_test returning id into v_id;
  insert into public.question_keys (question_id, correct_option) values (v_id, p_correct);
  return v_id;
end $$;

create function add_item(p_checklist uuid, p_domain text, p_prompt_ar text, p_prompt_en text, p_critical boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.require_admin();
  if not exists (select 1 from public.checklists where id = p_checklist) then raise exception 'unknown checklist'; end if;
  if coalesce(trim(p_prompt_ar), '') = '' then raise exception 'prompt required'; end if;
  insert into public.checklist_items (checklist_id, domain_code, sort, prompt_ar, prompt_en, is_critical)
  select p_checklist, nullif(p_domain, ''), coalesce(max(sort), 0) + 1, trim(p_prompt_ar), nullif(trim(p_prompt_en), ''),
    coalesce(p_critical, false)
  from public.checklist_items where checklist_id = p_checklist returning id into v_id;
  return v_id;
end $$;

create function set_published(p_kind text, p_id uuid, p_published boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if p_kind = 'theory_test' then update public.theory_tests set is_published = p_published where id = p_id;
  elsif p_kind = 'checklist' then update public.checklists set is_published = p_published where id = p_id;
  else raise exception 'invalid kind'; end if;
  if not found then raise exception 'not found'; end if;
end $$;

-- Append-only log. Admins may send something to Quality or back to draft; only an approver may record "approved".
create function record_approval(p_type text, p_id text, p_decision public.approval_status, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_by uuid;
begin
  if p_decision = 'approved' then v_by := public.require_approver(); else v_by := public.require_admin(); end if;
  if p_type = 'criteria' then
    update public.academy_settings set criteria_status = p_decision where id = 1;
  elsif p_type = 'domain' then
    if p_decision = 'approved' and exists (select 1 from public.domains where code = p_id and name_ar is null) then
      raise exception 'name the domain first'; end if;
    update public.domains set approval = p_decision where code = p_id;
  elsif p_type = 'theory_test' then update public.theory_tests set approval = p_decision where id = p_id::uuid;
  elsif p_type = 'question' then update public.questions set approval = p_decision where id = p_id::uuid;
  elsif p_type = 'checklist' then update public.checklists set approval = p_decision where id = p_id::uuid;
  elsif p_type = 'checklist_item' then update public.checklist_items set approval = p_decision where id = p_id::uuid;
  else raise exception 'invalid type'; end if;
  if not found then raise exception 'not found'; end if;
  insert into public.approvals (entity_type, entity_id, decision, decided_by, note) values (p_type, p_id, p_decision, v_by, nullif(trim(p_note), ''));
end $$;

do $$
declare f text;
begin
  foreach f in array array['require_approver()','save_domain(text,text,text)','create_content(text,text,text,text)',
    'add_question(uuid,text,text,text,jsonb,text)','add_item(uuid,text,text,text,boolean)','set_published(text,uuid,boolean)',
    'record_approval(text,text,public.approval_status,text)']
  loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
