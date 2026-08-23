-- Corretor Pocket V2 - Supabase
-- Execute no SQL Editor do seu projeto.

create table if not exists public.corretor_sync (
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  updated_at timestamptz not null default now(),
  payload jsonb not null,
  primary key (user_id, entity_type, entity_id)
);

alter table public.corretor_sync enable row level security;

drop policy if exists "corretor_sync_select_own" on public.corretor_sync;
create policy "corretor_sync_select_own"
on public.corretor_sync for select
using (auth.uid() = user_id);

drop policy if exists "corretor_sync_insert_own" on public.corretor_sync;
create policy "corretor_sync_insert_own"
on public.corretor_sync for insert
with check (auth.uid() = user_id);

drop policy if exists "corretor_sync_update_own" on public.corretor_sync;
create policy "corretor_sync_update_own"
on public.corretor_sync for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "corretor_sync_delete_own" on public.corretor_sync;
create policy "corretor_sync_delete_own"
on public.corretor_sync for delete
using (auth.uid() = user_id);
