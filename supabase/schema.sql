-- Run this once in the Supabase SQL Editor (Dashboard → SQL → New query).

create table if not exists public.cupboard_states (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.cupboard_states enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.cupboard_states to anon, authenticated;

-- Personal grocery list: anyone with the long household id can read/write that row.
drop policy if exists "cupboard_states_select" on public.cupboard_states;
drop policy if exists "cupboard_states_insert" on public.cupboard_states;
drop policy if exists "cupboard_states_update" on public.cupboard_states;

create policy "cupboard_states_select"
  on public.cupboard_states for select
  to anon, authenticated
  using (true);

create policy "cupboard_states_insert"
  on public.cupboard_states for insert
  to anon, authenticated
  with check (true);

create policy "cupboard_states_update"
  on public.cupboard_states for update
  to anon, authenticated
  using (true)
  with check (true);
