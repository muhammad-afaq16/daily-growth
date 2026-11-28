-- =============================================================================
-- My Daily Growth — initial schema (replaces the IndexedDB "selftrack" v2 store)
--
-- Apply once: Supabase Dashboard → SQL Editor → paste this whole file → Run.
-- It runs as a single transaction: either everything is created or nothing.
-- Then run supabase/tests/rls_test.sql to prove users can't see each other.
--
-- Design notes
-- * Every row belongs to one user (user_id, defaulting to auth.uid()), and
--   every primary key starts with user_id: the built-in question bank uses
--   fixed ids like "deen-01", so ids are only unique per user.
-- * Row Level Security on every table: a signed-in user sees and changes only
--   their own rows. Anonymous visitors get no table access at all.
-- * Multi-step writes that were Dexie transactions are Postgres functions
--   (SECURITY INVOKER, so RLS still applies inside them).
-- * "Today" depends on the user's timezone and day-start hour, which only
--   the browser knows, so functions that need it take `p_today`.
-- * No foreign key from questions → categories or responses → questions:
--   answers keep a snapshot of their question (history survives edits and
--   deletes), and deleting a category may leave soft-deleted questions
--   pointing at it — both are existing app behaviour.
-- =============================================================================

begin;

create schema if not exists private; -- helpers; not exposed through the API
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.categories (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null check (char_length(id) between 1 and 100),
  name       text        not null check (char_length(btrim(name)) between 1 and 60),
  sort_order integer     not null,
  archived   boolean     not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.questions (
  user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id          text        not null check (char_length(id) between 1 and 100),
  category_id text        not null,
  text        text        not null check (char_length(btrim(text)) between 1 and 200),
  good_answer text        not null default 'yes' check (good_answer in ('yes', 'no')),
  active      boolean     not null default true,
  sort_order  integer     not null,
  deleted_at  timestamptz,                                    -- soft delete
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);
create index questions_category_idx on public.questions (user_id, category_id);

-- One answer per question per day (was the "${date}_${questionId}" id).
-- question_text / category_* / good_answer are a snapshot taken when first answered.
create table public.responses (
  user_id       uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  date          date        not null,
  question_id   text        not null,
  question_text text        not null,
  category_id   text        not null default '',
  category_name text        not null default '',
  good_answer   text        not null check (good_answer in ('yes', 'no')),
  status        text        not null check (status in ('yes', 'no', 'na')),
  answered_at   timestamptz,                                  -- null for pre-v2 answers
  primary key (user_id, date, question_id)
);

-- Which questions were expected on a day (tells "unanswered" from "didn't exist yet").
create table public.day_records (
  user_id      uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  date         date        not null,
  question_ids text[]      not null default '{}',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (user_id, date)
);

create table public.reflections (
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date            date not null,
  achievement     text not null default '',
  failure         text not null default '',
  disappointment  text not null default '',
  could_do_better text not null default '',
  triggers        text not null default '',
  hurt_others     text not null default '',
  lessons         text not null default '',
  gratitude       text not null default '',
  stop_doing      text not null default '',
  start_doing     text not null default '',
  tomorrow_goal   text not null default '',
  created_at      timestamptz default now(),                  -- null for pre-v2 reflections
  updated_at      timestamptz default now(),
  primary key (user_id, date)
);

create table public.user_settings (
  user_id               uuid        primary key default auth.uid() references auth.users (id) on delete cascade,
  day_start_hour        integer     not null default 4 check (day_start_hour between 0 and 23),
  week_starts_on        integer     not null default 1 check (week_starts_on between 0 and 6),
  question_bank_version integer,
  last_exported_at      timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- updated_at maintenance (inserts keep the value given, e.g. from a backup)
-- ---------------------------------------------------------------------------

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger set_updated_at before update on public.categories    for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.questions     for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.day_records   for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.reflections   for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.user_settings for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security + privileges
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['categories', 'questions', 'responses', 'day_records', 'reflections', 'user_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Users manage only their own rows" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon, public', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Private helpers (callable from the functions below, not from the API)
-- ---------------------------------------------------------------------------

create function private.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'You are signed out. Sign in again to continue.' using errcode = '28000';
  end if;
  return v_uid;
end $$;

-- Mirrors selectActiveQuestions() in src/lib/checklist.ts — keep them in sync:
-- active, not deleted, in an existing non-archived category; by category then question order.
create function private.active_question_ids() returns text[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(q.id order by c.sort_order, q.sort_order), '{}')
  from public.questions q
  join public.categories c on c.user_id = q.user_id and c.id = q.category_id
  where q.user_id = auth.uid() and q.active and q.deleted_at is null and not c.archived
$$;

-- Keeps today's expected set in sync after the question bank changes. Past days are never rewritten.
create function private.sync_today_snapshot(p_today date) returns void
language sql set search_path = '' as $$
  update public.day_records
  set question_ids = private.active_question_ids()
  where user_id = auth.uid() and date = p_today
$$;

-- ---------------------------------------------------------------------------
-- API functions (supabase.rpc). All SECURITY INVOKER: RLS applies inside.
-- Errors raised with plain messages are shown to the user as-is.
-- ---------------------------------------------------------------------------

-- First sign-in: creates settings and, for an empty account, the built-in
-- question bank (rows built by buildQuestionBank() in the app). Idempotent.
-- Returns true if this call created the account's data.
create function public.bootstrap_user(p_categories jsonb, p_questions jsonb, p_settings jsonb)
returns boolean
language plpgsql set search_path = '' as $$
declare v_uid uuid := private.require_user();
begin
  insert into public.user_settings (user_id, day_start_hour, week_starts_on, question_bank_version)
  select v_uid, coalesce(s.day_start_hour, 4), coalesce(s.week_starts_on, 1), s.question_bank_version
  from jsonb_populate_record(null::public.user_settings, coalesce(p_settings, '{}')) s
  on conflict (user_id) do nothing;
  if not found then return false; end if;

  if not exists (select 1 from public.categories where user_id = v_uid)
     and not exists (select 1 from public.questions where user_id = v_uid) then
    insert into public.categories (user_id, id, name, sort_order, archived)
    select v_uid, c.id, c.name, c.sort_order, c.archived
    from jsonb_populate_recordset(null::public.categories, p_categories) c;

    insert into public.questions (user_id, id, category_id, text, good_answer, active, sort_order)
    select v_uid, q.id, q.category_id, q.text, q.good_answer, q.active, q.sort_order
    from jsonb_populate_recordset(null::public.questions, p_questions) q;
  end if;
  return true;
end $$;

-- Saves (or changes) one answer and records the day's expected question set,
-- atomically. Changing an answer keeps its original snapshot.
create function public.record_answer(p_today date, p_date date, p_question_id text, p_status text)
returns void
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_question public.questions;
  v_day public.day_records;
  v_ids text[];
begin
  if p_date is null or p_today is null then raise exception 'Invalid date.'; end if;
  if p_date > p_today then raise exception 'Cannot record answers for a future date.'; end if;
  if p_status not in ('yes', 'no', 'na') then raise exception 'Invalid status: "%"', p_status; end if;

  select * into v_question from public.questions
  where user_id = v_uid and id = p_question_id and deleted_at is null;
  if not found then raise exception 'This question no longer exists.'; end if;

  insert into public.responses
    (user_id, date, question_id, question_text, category_id, category_name, good_answer, status, answered_at)
  values (
    v_uid, p_date, p_question_id, v_question.text, v_question.category_id,
    coalesce((select name from public.categories where user_id = v_uid and id = v_question.category_id), ''),
    v_question.good_answer, p_status, now()
  )
  on conflict (user_id, date, question_id)
  do update set status = excluded.status, answered_at = excluded.answered_at;

  -- Today, or a day without a record: expected = active questions (+ this one).
  -- A past day with a record: keep its set, just add this question.
  select * into v_day from public.day_records where user_id = v_uid and date = p_date for update;
  if not found or p_date = p_today then
    v_ids := private.active_question_ids();
    if not (p_question_id = any (v_ids)) then v_ids := v_ids || p_question_id; end if;
    insert into public.day_records (user_id, date, question_ids)
    values (v_uid, p_date, v_ids)
    on conflict (user_id, date) do update set question_ids = excluded.question_ids;
  elsif not (p_question_id = any (v_day.question_ids)) then
    update public.day_records set question_ids = question_ids || p_question_id
    where user_id = v_uid and date = p_date;
  end if;
end $$;

create function public.add_question(p_today date, p_category_id text, p_text text)
returns public.questions
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_question public.questions;
begin
  if not exists (select 1 from public.categories where user_id = v_uid and id = p_category_id) then
    raise exception 'Category not found.';
  end if;
  insert into public.questions (user_id, id, category_id, text, good_answer, active, sort_order)
  values (
    v_uid, gen_random_uuid()::text, p_category_id, btrim(p_text), 'yes', true,
    coalesce((select max(sort_order) from public.questions where user_id = v_uid and category_id = p_category_id), 0) + 1
  )
  returning * into v_question;
  perform private.sync_today_snapshot(p_today);
  return v_question;
end $$;

-- Null arguments leave a field unchanged. Moving to another category places
-- the question at the end of it. Past answers keep their snapshot.
create function public.update_question(
  p_today date,
  p_id text,
  p_text text default null,
  p_good_answer text default null,
  p_active boolean default null,
  p_category_id text default null
) returns void
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_question public.questions;
  v_order integer;
begin
  select * into v_question from public.questions
  where user_id = v_uid and id = p_id and deleted_at is null for update;
  if not found then raise exception 'Question not found.'; end if;

  if p_category_id is not null and p_category_id <> v_question.category_id then
    if not exists (select 1 from public.categories where user_id = v_uid and id = p_category_id) then
      raise exception 'Category not found.';
    end if;
    select coalesce(max(sort_order), 0) + 1 into v_order
    from public.questions where user_id = v_uid and category_id = p_category_id;
  end if;

  update public.questions set
    text        = coalesce(btrim(p_text), text),
    good_answer = coalesce(p_good_answer, good_answer),
    active      = coalesce(p_active, active),
    category_id = coalesce(p_category_id, category_id),
    sort_order  = coalesce(v_order, sort_order)
  where user_id = v_uid and id = p_id;
  perform private.sync_today_snapshot(p_today);
end $$;

-- Moves a question one place up (-1) or down (+1) within its category; renumbers 1..n.
create function public.move_question(p_today date, p_id text, p_direction integer)
returns void
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_category text;
  v_ids text[];
  v_from integer;
  v_to integer;
begin
  if p_direction not in (-1, 1) then raise exception 'Invalid direction.'; end if;
  select category_id into v_category from public.questions where user_id = v_uid and id = p_id;
  if not found then return; end if;

  perform 1 from public.questions where user_id = v_uid and category_id = v_category for update;
  select array_agg(id order by sort_order, id) into v_ids
  from public.questions where user_id = v_uid and category_id = v_category and deleted_at is null;

  v_from := array_position(v_ids, p_id);
  v_to := v_from + p_direction;
  if v_from is null or v_to < 1 or v_to > cardinality(v_ids) then return; end if;
  v_ids[v_from] := v_ids[v_to];
  v_ids[v_to] := p_id;

  update public.questions q set sort_order = o.pos
  from unnest(v_ids) with ordinality as o (id, pos)
  where q.user_id = v_uid and q.id = o.id and q.sort_order <> o.pos;
  perform private.sync_today_snapshot(p_today);
end $$;

-- Soft delete. Past days where it was expected but never answered drop it
-- from their expected set (so they can still reach 100%); answered days keep it.
create function public.delete_question(p_today date, p_id text)
returns void
language plpgsql set search_path = '' as $$
declare v_uid uuid := private.require_user();
begin
  update public.questions set deleted_at = now(), active = false
  where user_id = v_uid and id = p_id;
  if not found then raise exception 'Question not found.'; end if;

  update public.day_records d set question_ids = array_remove(d.question_ids, p_id)
  where d.user_id = v_uid
    and p_id = any (d.question_ids)
    and not exists (
      select 1 from public.responses r
      where r.user_id = v_uid and r.date = d.date and r.question_id = p_id
    );
  perform private.sync_today_snapshot(p_today);
end $$;

create function public.set_category_archived(p_today date, p_id text, p_archived boolean)
returns void
language plpgsql set search_path = '' as $$
declare v_uid uuid := private.require_user();
begin
  update public.categories set archived = p_archived where user_id = v_uid and id = p_id;
  if not found then raise exception 'Category not found.'; end if;
  perform private.sync_today_snapshot(p_today);
end $$;

-- Moves a category one place up (-1) or down (+1); renumbers 1..n.
create function public.move_category(p_today date, p_id text, p_direction integer)
returns void
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_ids text[];
  v_from integer;
  v_to integer;
begin
  if p_direction not in (-1, 1) then raise exception 'Invalid direction.'; end if;
  perform 1 from public.categories where user_id = v_uid for update;
  select array_agg(id order by sort_order, id) into v_ids from public.categories where user_id = v_uid;

  v_from := array_position(v_ids, p_id);
  v_to := v_from + p_direction;
  if v_from is null or v_to < 1 or v_to > cardinality(v_ids) then return; end if;
  v_ids[v_from] := v_ids[v_to];
  v_ids[v_to] := p_id;

  update public.categories c set sort_order = o.pos
  from unnest(v_ids) with ordinality as o (id, pos)
  where c.user_id = v_uid and c.id = o.id and c.sort_order <> o.pos;
  perform private.sync_today_snapshot(p_today);
end $$;

-- Deletes an empty category (non-deleted questions must be moved or deleted first).
create function public.delete_category(p_id text)
returns void
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_remaining integer;
begin
  select count(*) into v_remaining from public.questions
  where user_id = v_uid and category_id = p_id and deleted_at is null;
  if v_remaining > 0 then
    raise exception 'This category still has % question%. Move or delete them first, or archive the category instead.',
      v_remaining, case when v_remaining = 1 then '' else 's' end;
  end if;
  delete from public.categories where user_id = v_uid and id = p_id;
end $$;

-- Replaces ALL of the caller's records with a backup, atomically. The app
-- converts the backup to row shape (snake_case, ISO timestamps) first.
-- Settings are replaced only if the backup has them. Also used for
-- "Erase all data" (backup = built-in bank + default settings).
create function public.restore_backup(p_backup jsonb)
returns void
language plpgsql set search_path = '' as $$
declare v_uid uuid := private.require_user();
begin
  delete from public.responses   where user_id = v_uid;
  delete from public.day_records where user_id = v_uid;
  delete from public.reflections where user_id = v_uid;
  delete from public.questions   where user_id = v_uid;
  delete from public.categories  where user_id = v_uid;

  insert into public.categories (user_id, id, name, sort_order, archived, created_at, updated_at)
  select v_uid, r.id, r.name, r.sort_order, r.archived, coalesce(r.created_at, now()), coalesce(r.updated_at, now())
  from jsonb_populate_recordset(null::public.categories, coalesce(p_backup -> 'categories', '[]')) r;

  insert into public.questions
    (user_id, id, category_id, text, good_answer, active, sort_order, deleted_at, created_at, updated_at)
  select v_uid, r.id, r.category_id, r.text, r.good_answer, r.active, r.sort_order, r.deleted_at,
         coalesce(r.created_at, now()), coalesce(r.updated_at, now())
  from jsonb_populate_recordset(null::public.questions, coalesce(p_backup -> 'questions', '[]')) r;

  insert into public.responses
    (user_id, date, question_id, question_text, category_id, category_name, good_answer, status, answered_at)
  select v_uid, r.date, r.question_id, r.question_text, coalesce(r.category_id, ''), coalesce(r.category_name, ''),
         r.good_answer, r.status, r.answered_at
  from jsonb_populate_recordset(null::public.responses, coalesce(p_backup -> 'responses', '[]')) r;

  insert into public.day_records (user_id, date, question_ids, created_at, updated_at)
  select v_uid, r.date, coalesce(r.question_ids, '{}'), coalesce(r.created_at, now()), coalesce(r.updated_at, now())
  from jsonb_populate_recordset(null::public.day_records, coalesce(p_backup -> 'day_records', '[]')) r;

  insert into public.reflections
    (user_id, date, achievement, failure, disappointment, could_do_better, triggers, hurt_others,
     lessons, gratitude, stop_doing, start_doing, tomorrow_goal, created_at, updated_at)
  select v_uid, r.date,
         coalesce(r.achievement, ''), coalesce(r.failure, ''), coalesce(r.disappointment, ''),
         coalesce(r.could_do_better, ''), coalesce(r.triggers, ''), coalesce(r.hurt_others, ''),
         coalesce(r.lessons, ''), coalesce(r.gratitude, ''), coalesce(r.stop_doing, ''),
         coalesce(r.start_doing, ''), coalesce(r.tomorrow_goal, ''), r.created_at, r.updated_at
  from jsonb_populate_recordset(null::public.reflections, coalesce(p_backup -> 'reflections', '[]')) r;

  if jsonb_typeof(p_backup -> 'settings') = 'object' then
    insert into public.user_settings
      (user_id, day_start_hour, week_starts_on, question_bank_version, last_exported_at, created_at)
    select v_uid, s.day_start_hour, s.week_starts_on, s.question_bank_version, s.last_exported_at,
           coalesce(s.created_at, now())
    from jsonb_populate_record(null::public.user_settings, p_backup -> 'settings') s
    on conflict (user_id) do update set
      day_start_hour        = excluded.day_start_hour,
      week_starts_on        = excluded.week_starts_on,
      question_bank_version = excluded.question_bank_version,
      last_exported_at      = excluded.last_exported_at;
  end if;
end $$;

-- Counts for Settings → Data (same numbers as summarizeBackup() in the app).
create function public.data_summary()
returns jsonb
language sql stable set search_path = '' as $$
  with
    live as (
      select active from public.questions where user_id = auth.uid() and deleted_at is null
    ),
    answers as (
      select date from public.responses where user_id = auth.uid()
    ),
    written as (
      select date from public.reflections
      where user_id = auth.uid() -- any field with a non-space character (hasReflectionContent)
        and (achievement || failure || disappointment || could_do_better || triggers || hurt_others
             || lessons || gratitude || stop_doing || start_doing || tomorrow_goal) ~ '[^[:space:]]'
    )
  select jsonb_build_object(
    'categories',      (select count(*) from public.categories where user_id = auth.uid()),
    'questions',       (select count(*) from live),
    'activeQuestions', (select count(*) from live where active),
    'answers',         (select count(*) from answers),
    'answeredDays',    (select count(distinct date) from answers),
    'reflections',     (select count(*) from written),
    'firstDate',       to_char(least((select min(date) from answers), (select min(date) from written)), 'YYYY-MM-DD'),
    'lastDate',        to_char(greatest((select max(date) from answers), (select max(date) from written)), 'YYYY-MM-DD')
  )
$$;

-- Only signed-in users may call these (Postgres grants EXECUTE to PUBLIC by
-- default, and Supabase also grants it to anon). Listed explicitly so other
-- functions in the project are left alone.
do $$
declare f text;
begin
  foreach f in array array[
    'public.bootstrap_user(jsonb, jsonb, jsonb)',
    'public.record_answer(date, date, text, text)',
    'public.add_question(date, text, text)',
    'public.update_question(date, text, text, text, boolean, text)',
    'public.move_question(date, text, integer)',
    'public.delete_question(date, text)',
    'public.set_category_archived(date, text, boolean)',
    'public.move_category(date, text, integer)',
    'public.delete_category(text)',
    'public.restore_backup(jsonb)',
    'public.data_summary()',
    'private.require_user()',
    'private.active_question_ids()',
    'private.sync_today_snapshot(date)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
revoke execute on function private.set_updated_at() from public, anon; -- trigger only

commit;
