-- Harden free-avatar claims and wallet-owned coin associations.
-- User-editable profile fields are separate from server-managed artwork state.
revoke insert, update, truncate, trigger on table public.characters from authenticated, anon;
grant insert (user_id, name, archetype, bio, look, style) on table public.characters to authenticated;
grant update (name, archetype, bio, look, style) on table public.characters to authenticated;
revoke truncate, trigger on table public.coin_drafts from authenticated, anon;

alter policy "Creators can create their own coin drafts" on public.coin_drafts
  with check ((select auth.uid()) = user_id and (character_id is null or exists (
    select 1 from public.characters c where c.id = coin_drafts.character_id and c.user_id = (select auth.uid())
  )));
alter policy "Creators can update their own coin drafts" on public.coin_drafts
  with check ((select auth.uid()) = user_id and (character_id is null or exists (
    select 1 from public.characters c where c.id = coin_drafts.character_id and c.user_id = (select auth.uid())
  )));

create schema if not exists idolab_private;
revoke all on schema idolab_private from public, anon, authenticated;
create table idolab_private.free_avatar_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  character_id uuid not null,
  requested_at timestamptz not null default now()
);
alter table idolab_private.free_avatar_attempts enable row level security;
revoke all on table idolab_private.free_avatar_attempts from public, anon, authenticated;
create index free_avatar_attempts_time_idx on idolab_private.free_avatar_attempts (requested_at);
create index free_avatar_attempts_wallet_time_idx on idolab_private.free_avatar_attempts (user_id, requested_at);

-- Serialize attempt claims, including requests for different characters, so concurrent calls cannot bypass limits.
create function idolab_private.guard_free_avatar_attempt() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.avatar_attempts = old.avatar_attempts then return new; end if;
  if new.avatar_attempts <> old.avatar_attempts + 1 or new.avatar_status <> 'generating' then
    raise exception 'Invalid avatar attempt transition' using errcode = 'P0001';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('idolab-free-avatar-limit'));
  if (select count(*) from idolab_private.free_avatar_attempts
      where user_id = new.user_id and requested_at >= pg_catalog.now() - interval '24 hours') >= 2 then
    raise exception 'Free artwork limit reached for this wallet. Try again after 24 hours.' using errcode = 'P0001';
  end if;
  if (select count(*) from idolab_private.free_avatar_attempts
      where requested_at >= pg_catalog.now() - interval '24 hours') >= 20 then
    raise exception 'Free artwork is at daily capacity. Try again later.' using errcode = 'P0001';
  end if;
  insert into idolab_private.free_avatar_attempts (user_id, character_id) values (new.user_id, new.id);
  return new;
end;
$$;
revoke all on function idolab_private.guard_free_avatar_attempt() from public, anon, authenticated;
create trigger guard_free_avatar_attempt before update of avatar_attempts on public.characters
  for each row execute function idolab_private.guard_free_avatar_attempt();
