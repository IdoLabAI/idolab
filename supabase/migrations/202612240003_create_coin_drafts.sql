create table if not exists public.coin_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid references public.characters(id) on delete set null,
  name text not null,
  ticker text not null check (ticker ~ '^[A-Z0-9]{1,10}$'),
  description text not null default '',
  status text not null default 'draft' check (status in ('draft','submitted','launched','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.coin_drafts
  add column if not exists token_mint text,
  add column if not exists tx_signature text,
  add column if not exists metadata_uri text,
  add column if not exists launched_at timestamptz;

create index if not exists coin_drafts_user_created_at_idx
  on public.coin_drafts (user_id, created_at desc);

alter table public.coin_drafts enable row level security;

create policy "Creators can view their own coin drafts"
  on public.coin_drafts for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Creators can create their own coin drafts"
  on public.coin_drafts for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Creators can update their own coin drafts"
  on public.coin_drafts for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Creators can delete their own coin drafts"
  on public.coin_drafts for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.coin_drafts to authenticated;
revoke all on public.coin_drafts from anon;
