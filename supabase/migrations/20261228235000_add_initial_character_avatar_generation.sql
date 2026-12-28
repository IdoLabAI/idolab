alter table public.characters
  add column if not exists avatar_status text not null default 'not_started'
    check (avatar_status in ('not_started','generating','complete','failed')),
  add column if not exists avatar_path text,
  add column if not exists avatar_attempts smallint not null default 0
    check (avatar_attempts between 0 and 2),
  add column if not exists avatar_generation_started_at timestamptz,
  add column if not exists avatar_generated_at timestamptz,
  add column if not exists avatar_last_error text;

create index if not exists characters_avatar_status_idx
  on public.characters (avatar_status, avatar_generation_started_at)
  where avatar_status in ('generating','failed');