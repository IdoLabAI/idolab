create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  archetype text not null default 'VTuber streamer',
  bio text not null,
  look text,
  style text not null default 'custom' check (style in ('mira','kairo','custom')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.characters enable row level security;

create policy "Creators can view their own characters"
on public.characters for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Creators can create their own characters"
on public.characters for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Creators can update their own characters"
on public.characters for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Creators can delete their own characters"
on public.characters for delete to authenticated
using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.characters to authenticated;
revoke all on public.characters from anon;
