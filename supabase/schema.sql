-- Acorn: run this once in Supabase → SQL Editor.
-- Safe to use in the same Supabase project as Lumi & Mimi and Nest (the table name is different).

create table if not exists acorn_items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  kind text not null default 'task',        -- 'task' or 'thought'
  urgency text not null default 'now',      -- 'now', 'soon' or 'someday'
  tag text,                                 -- 'work', 'home' or empty
  notes text,                               -- optional notes, bullets or numbered steps
  due_date date,                            -- optional
  due_time time,                            -- optional
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- If you already ran this file before notes existed, this adds the notes column:
alter table acorn_items add column if not exists notes text;

alter table acorn_items enable row level security;

drop policy if exists "own acorn items" on acorn_items;
create policy "own acorn items" on acorn_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
