-- Authenticated users may access only their own diary; guests stay device-local.
create table public.forma_diaries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null check (revision > 0),
  snapshot text not null check (octet_length(snapshot) <= 8388608),
  updated_at timestamptz not null default now()
);
alter table public.forma_diaries enable row level security;
revoke all on public.forma_diaries from anon;
grant select, insert, update on public.forma_diaries to authenticated;
create policy own_diary_read on public.forma_diaries for select to authenticated
  using ((select auth.uid()) = user_id);
create policy own_diary_insert on public.forma_diaries for insert to authenticated
  with check ((select auth.uid()) = user_id and revision = 1);
create policy own_diary_update on public.forma_diaries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
