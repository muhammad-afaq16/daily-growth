-- =============================================================================
-- Row Level Security test — run AFTER migrations/0001_init.sql.
--
-- Supabase Dashboard → SQL Editor → paste this whole file → Run.
-- It creates two throwaway users (A and B) inside a transaction, acts as each
-- of them, and ROLLS EVERYTHING BACK at the end — nothing is left behind.
--
--   Passed: the result grid shows "All RLS checks passed".
--   Failed: the run stops with an error starting "FAIL:" naming the leak.
-- =============================================================================

begin;

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'rls-test-a@example.invalid', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'rls-test-b@example.invalid', 'authenticated', 'authenticated');

-- ---- User A creates data through the same calls the app uses ---------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);

select public.bootstrap_user(
  '[{"id":"cat-a","name":"A category","sort_order":1,"archived":false}]',
  '[{"id":"q-a","category_id":"cat-a","text":"A question?","good_answer":"yes","active":true,"sort_order":1},
    {"id":"q-a2","category_id":"cat-a","text":"Another?","good_answer":"yes","active":true,"sort_order":2}]',
  '{"day_start_hour":4,"week_starts_on":1,"question_bank_version":1}'
);
select public.record_answer('2026-01-02', '2026-01-01', 'q-a', 'yes');
insert into public.reflections (date, gratitude) values ('2026-01-01', 'A private note');

do $$
begin
  if (select count(*) from public.responses) <> 1 then raise exception 'FAIL: A cannot see their own answer'; end if;
  if (select question_ids from public.day_records where date = '2026-01-01') <> array['q-a', 'q-a2'] then
    raise exception 'FAIL: record_answer did not store the expected question set';
  end if;
  if public.bootstrap_user('[]', '[]', '{}') then raise exception 'FAIL: bootstrap_user ran twice'; end if;
end $$;

-- ---- User B must not see or change any of it ---------------------------------
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated"}', true);

do $$
declare
  t text;
  n integer;
  hidden integer;
begin
  -- Reads
  foreach t in array array['categories', 'questions', 'responses', 'day_records', 'reflections', 'user_settings'] loop
    execute format('select count(*) from public.%I', t) into hidden;
    if hidden <> 0 then raise exception 'FAIL: B can read A''s %', t; end if;
  end loop;
  if (public.data_summary() ->> 'answers')::int <> 0 then raise exception 'FAIL: data_summary leaks A''s answers'; end if;

  -- Direct updates / deletes silently match nothing
  update public.reflections set gratitude = 'changed by B';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B updated A''s reflection'; end if;
  delete from public.responses;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: B deleted A''s answers'; end if;

  -- Inserting a row owned by A is refused
  begin
    insert into public.categories (user_id, id, name, sort_order)
    values ('aaaaaaaa-0000-4000-8000-00000000000a', 'evil', 'Planted by B', 1);
    raise exception 'FAIL: B inserted a row owned by A';
  exception when insufficient_privilege then null;
  end;

  -- API functions can't reach A's rows either
  begin
    perform public.record_answer('2026-01-02', '2026-01-01', 'q-a', 'no');
    raise exception 'FAIL: B answered A''s question';
  exception when raise_exception then
    if sqlerrm <> 'This question no longer exists.' then raise; end if;
  end;
  begin
    perform public.delete_question('2026-01-02', 'q-a');
    raise exception 'FAIL: B deleted A''s question';
  exception when raise_exception then
    if sqlerrm <> 'Question not found.' then raise; end if;
  end;
  begin
    perform public.update_question('2026-01-02', 'q-a', p_text => 'changed by B');
    raise exception 'FAIL: B edited A''s question';
  exception when raise_exception then
    if sqlerrm <> 'Question not found.' then raise; end if;
  end;
  begin
    perform public.set_category_archived('2026-01-02', 'cat-a', true);
    raise exception 'FAIL: B archived A''s category';
  exception when raise_exception then
    if sqlerrm <> 'Category not found.' then raise; end if;
  end;
  perform public.move_question('2026-01-02', 'q-a', 1);   -- must be a no-op
  perform public.move_category('2026-01-02', 'cat-a', 1); -- must be a no-op
  perform public.delete_category('cat-a');                -- must be a no-op
  perform public.restore_backup('{}');                    -- wipes only B's (empty) data
end $$;

-- ---- Anonymous visitors get nothing ---------------------------------------
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

do $$
begin
  begin
    perform 1 from public.reflections;
    raise exception 'FAIL: anonymous visitors can read reflections';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.data_summary();
    raise exception 'FAIL: anonymous visitors can call API functions';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---- A's data is exactly as A left it -----------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}', true);

do $$
begin
  if (select gratitude from public.reflections where date = '2026-01-01') is distinct from 'A private note' then
    raise exception 'FAIL: A''s reflection was changed';
  end if;
  if (select status from public.responses where question_id = 'q-a') is distinct from 'yes' then
    raise exception 'FAIL: A''s answer was changed';
  end if;
  if (select string_agg(id || ':' || sort_order || ':' || text || ':' || (deleted_at is null), ',' order by id)
      from public.questions) <> 'q-a:1:A question?:true,q-a2:2:Another?:true' then
    raise exception 'FAIL: A''s questions were changed';
  end if;
  if not exists (select 1 from public.categories where id = 'cat-a' and not archived and sort_order = 1) then
    raise exception 'FAIL: A''s category was changed or deleted';
  end if;
  if exists (select 1 from public.categories where id = 'evil') then
    raise exception 'FAIL: a row planted by B is visible to A';
  end if;
end $$;

reset role;
rollback;

select 'All RLS checks passed' as result;
