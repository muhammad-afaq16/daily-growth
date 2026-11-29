-- =============================================================================
-- Adds the "Career & Interview Preparation" categories/questions to accounts that
-- were created before they joined the built-in bank (src/lib/db/seed-data.ts).
--
-- Apply once: Supabase Dashboard → SQL Editor → paste this file → Run.
-- Safe to re-run: existing ids are left untouched (on conflict do nothing).
-- Runs as the SQL-editor role, so it inserts for every bootstrapped account.
-- New categories are appended after each user's current last category.
-- =============================================================================

begin;

with new_categories (id, name, rank) as (
  values
    ('career-backend',       'Backend Engineering (2 hours)',            1),
    ('career-javascript',    'JavaScript & Problem Solving (1.5 hours)', 2),
    ('career-flowdeck',      'Flowdeck Project (2 hours)',               3),
    ('career-communication', 'Communication & Interviews (30 minutes)',  4),
    ('career-job-search',    'Job Search (30 minutes)',                  5)
)
insert into public.categories (user_id, id, name, sort_order)
select s.user_id,
       c.id,
       c.name,
       coalesce((select max(x.sort_order) from public.categories x where x.user_id = s.user_id), 0) + c.rank
from public.user_settings s
cross join new_categories c
on conflict (user_id, id) do nothing;

with new_questions (category_id, n, text) as (
  values
    ('career-backend',       1, 'Did I study a backend engineering topic today?'),
    ('career-backend',       2, 'Did I explain the topic in my own words?'),
    ('career-backend',       3, 'Did I practise it with a small coding example?'),
    ('career-javascript',    1, 'Did I practise JavaScript concepts today?'),
    ('career-javascript',    2, 'Did I solve coding problems independently?'),
    ('career-javascript',    3, 'Did I understand the logic behind my solutions?'),
    ('career-flowdeck',      1, 'Did I make meaningful progress on Flowdeck today?'),
    ('career-flowdeck',      2, 'Did I write or improve code independently?'),
    ('career-flowdeck',      3, 'Did I understand the implementation rather than just copying it?'),
    ('career-communication', 1, 'Did I practise speaking in English?'),
    ('career-communication', 2, 'Did I answer technical or HR mock interview questions?'),
    ('career-job-search',    1, 'Did I search and apply for relevant job opportunities?'),
    ('career-job-search',    2, 'Did I follow up on any previous applications?')
)
insert into public.questions (user_id, id, category_id, text, good_answer, active, sort_order)
select s.user_id,
       q.category_id || '-' || lpad(q.n::text, 2, '0'),
       q.category_id,
       q.text,
       'yes',
       true,
       q.n
from public.user_settings s
cross join new_questions q
on conflict (user_id, id) do nothing;

commit;
