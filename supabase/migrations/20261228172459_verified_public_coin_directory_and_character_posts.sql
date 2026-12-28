-- Public snapshots are created exclusively by the verified-launch edge function.
create table public.public_coin_listings (
  mint text primary key check (mint ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  tx_signature text not null unique check (tx_signature ~ '^[1-9A-HJ-NP-Za-km-z]{64,88}$'),
  owner_user_id uuid not null,
  character_id uuid not null,
  coin_name text not null check (length(coin_name) between 1 and 80),
  ticker text not null check (length(ticker) between 1 and 20),
  description text not null default '',
  character_name text not null,
  archetype text not null,
  bio text not null,
  look text not null default '',
  avatar_path text not null,
  launched_at timestamptz not null
);
create index public_coin_listings_launched_idx on public.public_coin_listings (launched_at desc, mint);
create index public_coin_listings_owner_idx on public.public_coin_listings (owner_user_id, character_id);
alter table public.public_coin_listings enable row level security;
revoke all on public.public_coin_listings from public, anon, authenticated;
grant select (mint, tx_signature, coin_name, ticker, description, character_name, archetype, bio, look, avatar_path, launched_at) on public.public_coin_listings to anon, authenticated;
grant all on public.public_coin_listings to service_role;
create policy "Anyone can read verified coin listings" on public.public_coin_listings for select to anon, authenticated using (true);

-- Generated output remains private unless the wallet owner explicitly publishes it.
create table public.character_post_drafts (
  id uuid primary key,
  owner_user_id uuid not null,
  character_id uuid not null,
  mint text not null,
  body text not null check (length(body) between 1 and 6000),
  created_at timestamptz not null default now()
);
alter table public.character_post_drafts enable row level security;
revoke all on public.character_post_drafts from public, anon, authenticated;
grant all on public.character_post_drafts to service_role;

create table public.public_character_posts (
  id uuid primary key,
  mint text not null references public.public_coin_listings(mint) on delete cascade,
  body text not null check (length(body) between 1 and 6000),
  published_at timestamptz not null default now()
);
create index public_character_posts_mint_time_idx on public.public_character_posts (mint, published_at desc);
alter table public.public_character_posts enable row level security;
revoke all on public.public_character_posts from public, anon, authenticated;
grant select on public.public_character_posts to anon, authenticated;
grant all on public.public_character_posts to service_role;
create policy "Anyone can read published character posts" on public.public_character_posts for select to anon, authenticated using (true);