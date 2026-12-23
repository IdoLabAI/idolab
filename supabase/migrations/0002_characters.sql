-- User-owned VTuber character profiles.
create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 48),
  archetype text not null check (char_length(archetype) between 1 and 80),
  bio text not null check (char_length(bio) between 1 and 1200),
  look text not null default '' check (char_length(look) <= 1200),
  style text not null default 'custom' check (style in ('mira','kairo','custom')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists characters_user_created_idx
  on public.characters (user_id, created_at desc);

alter table public.characters enable row level security;

drop policy if exists "Creators can view their own characters" on public.characters;
create policy "Creators can view their own characters"
  on public.characters for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Creators can create their own characters" on public.characters;
create policy "Creators can create their own characters"
  on public.characters for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Creators can update their own characters" on public.characters;
create policy "Creators can update their own characters"
  on public.characters for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Creators can delete their own characters" on public.characters;
create policy "Creators can delete their own characters"
  on public.characters for delete to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.characters to authenticated;
revoke all on public.characters from anon;
