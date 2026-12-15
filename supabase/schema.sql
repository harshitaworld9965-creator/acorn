-- Acorn: run this whole file in Supabase → SQL Editor.
-- It's safe to run again: it only adds what's missing, so it also updates an older Acorn.
-- Safe to use in the same Supabase project as Lumi & Mimi and Nest (the table names are different).

-- ---------- Tasks and thoughts ----------
create table if not exists acorn_items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  kind text not null default 'task',        -- 'task' or 'thought'
  urgency text not null default 'now',      -- 'now', 'soon' or 'someday'
  tag text,                                 -- the category: 'work', 'home' or your own name
  notes text,                               -- optional notes, bullets or numbered steps
  due_date date,                            -- optional date (with an optional time = a reminder)
  due_time time,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table acorn_items add column if not exists notes text;
alter table acorn_items add column if not exists priority text;   -- 'high', 'medium', 'low' or empty
alter table acorn_items add column if not exists status text;     -- 'todo', 'doing', 'waiting' or empty
alter table acorn_items add column if not exists deadline date;   -- optional deadline
alter table acorn_items add column if not exists repeat text;     -- e.g. 'daily', 'weekly:1,3', 'monthly:15', 'every:3'
alter table acorn_items add column if not exists next_id uuid;    -- the next repeat made when this one was ticked
alter table acorn_items add column if not exists archived_at timestamptz; -- set when a task is archived (tucked away)
alter table acorn_items add column if not exists optional boolean not null default false; -- "if I feel like it": no pressure, no pings

alter table acorn_items enable row level security;

drop policy if exists "own acorn items" on acorn_items;
create policy "own acorn items" on acorn_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- Push notifications ----------
-- One row for each device where you turned notifications on.
create table if not exists acorn_push_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  time_zone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now()
);

alter table acorn_push_subs enable row level security;

drop policy if exists "own acorn devices" on acorn_push_subs;
create policy "own acorn devices" on acorn_push_subs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Which reminders have already been sent, so nothing is sent twice.
-- Only the notification sender can see this table (no policies on purpose).
create table if not exists acorn_sent (
  item_id uuid not null,
  due_key text not null,                   -- the date and time it was sent for, e.g. '2026-12-14 09:30'
  sent_at timestamptz not null default now(),
  primary key (item_id, due_key)
);
alter table acorn_sent enable row level security;

-- Reminders whose time arrived in the last few minutes and haven't been sent yet,
-- one row per device. Times are read in the time zone of each device.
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

-- Only the notification sender (service role) may use it.
revoke execute on function acorn_due_reminders(int) from public, anon, authenticated;
