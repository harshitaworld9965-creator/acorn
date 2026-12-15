-- Acorn: archiving + optional tasks. Run this once in Supabase → SQL Editor.
-- Safe to run again.

-- 1. When a task was archived (tucked away), and whether it's optional (no pressure).
alter table acorn_items add column if not exists archived_at timestamptz;
alter table acorn_items add column if not exists optional boolean not null default false;

-- 2. Archived and optional tasks never send notifications.
create or replace function acorn_due_reminders(window_minutes int default 15)
returns table (item_id uuid, title text, due_key text, sub_id uuid, endpoint text, p256dh text, auth text)
language sql
security definer
set search_path = public
as $$
  select i.id,
         i.title,
         i.due_date::text || ' ' || to_char(i.due_time, 'HH24:MI'),
         s.id,
         s.endpoint,
         s.p256dh,
         s.auth
  from acorn_items i
  join acorn_push_subs s on s.user_id = i.user_id
  where i.kind = 'task'
    and i.done_at is null
    and i.archived_at is null
    and not i.optional
    and i.due_date is not null
    and i.due_time is not null
    and ((i.due_date + i.due_time) at time zone s.time_zone) <= now()
    and ((i.due_date + i.due_time) at time zone s.time_zone) > now() - make_interval(mins => window_minutes)
    and not exists (
      select 1 from acorn_sent x
      where x.item_id = i.id
        and x.due_key = i.due_date::text || ' ' || to_char(i.due_time, 'HH24:MI')
    )
$$;

revoke execute on function acorn_due_reminders(int) from public, anon, authenticated;
