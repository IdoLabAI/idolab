-- IDOLAB creator-funded AI accounting foundation.
-- Amounts are USD-denominated numeric values for internal cost accounting.
-- This migration intentionally does not invent or assume a Pump.fun fee integration.

create extension if not exists pgcrypto;

create table if not exists public.creator_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  created_at timestamptz not null default now(),
  unique (owner_user_id)
);

create table if not exists public.creator_fee_ledger (
  id uuid primary key default gen_random_uuid(),
  creator_account_id uuid not null references public.creator_accounts(id),
  entry_type text not null check (entry_type in (
    'creator_fee_credit',
    'creator_topup_credit',
    'ai_usage_debit',
    'ai_usage_refund',
    'manual_adjustment'
  )),
  amount_usd numeric(18, 8) not null check (amount_usd <> 0),
  source text not null,
  source_event_id text not null,
  token_mint text,
  character_id uuid,
  ai_job_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (source, source_event_id)
);

create index if not exists creator_fee_ledger_creator_created_idx
  on public.creator_fee_ledger (creator_account_id, created_at desc);

create table if not exists public.ai_generation_reservations (
  id uuid primary key default gen_random_uuid(),
  creator_account_id uuid not null references public.creator_accounts(id),
  character_id uuid,
  token_mint text,
  idempotency_key text not null,
  provider text not null,
  model text not null,
  estimated_cost_usd numeric(18, 8) not null check (estimated_cost_usd > 0),
  actual_cost_usd numeric(18, 8) check (actual_cost_usd is null or actual_cost_usd >= 0),
  status text not null default 'reserved' check (status in ('reserved', 'settled', 'released', 'failed')),
  usage_units jsonb not null default '{}'::jsonb,
  provider_job_id text,
  created_at timestamptz not null default now(),
  settled_at timestamptz,
  unique (creator_account_id, idempotency_key)
);

create index if not exists ai_reservations_creator_status_idx
  on public.ai_generation_reservations (creator_account_id, status);

-- These accounting tables are server-only. RLS is enabled as defense in depth;
-- no anon/authenticated policies are defined, and only service_role receives grants.
alter table public.creator_accounts enable row level security;
alter table public.creator_fee_ledger enable row level security;
alter table public.ai_generation_reservations enable row level security;

-- Explicit backend-only policies. The service_role bypasses RLS by design,
-- but these policies document the only intended policy target for these tables.
create policy "Trusted backend manages creator accounts" on public.creator_accounts
  for all to service_role using (true) with check (true);
create policy "Trusted backend manages creator fee ledger" on public.creator_fee_ledger
  for all to service_role using (true) with check (true);
create policy "Trusted backend manages AI reservations" on public.ai_generation_reservations
  for all to service_role using (true) with check (true);

-- Ledger entries are append-only. Revoke mutation rights from ordinary app roles;
-- privileged server-side operations should use narrowly scoped database functions.
revoke update, delete on public.creator_fee_ledger from anon, authenticated;


-- Atomic reservation: call this before making any external AI provider request.
-- Credits are positive ledger amounts; AI debits are negative.
create or replace function public.reserve_ai_generation(
  p_creator_account_id uuid,
  p_idempotency_key text,
  p_provider text,
  p_model text,
  p_estimated_cost_usd numeric,
  p_character_id uuid default null,
  p_token_mint text default null
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_existing public.ai_generation_reservations%rowtype;
  v_balance numeric(18, 8);
  v_reserved numeric(18, 8);
  v_reservation_id uuid;
begin
  if p_estimated_cost_usd is null or p_estimated_cost_usd <= 0 then
    raise exception 'Estimated AI cost must be positive';
  end if;

  perform 1 from public.creator_accounts
   where id = p_creator_account_id
   for update;
  if not found then
    raise exception 'Creator account not found';
  end if;

  select * into v_existing
    from public.ai_generation_reservations
   where creator_account_id = p_creator_account_id
     and idempotency_key = p_idempotency_key;

  if found then
    if v_existing.provider <> p_provider
       or v_existing.model <> p_model
       or v_existing.estimated_cost_usd <> p_estimated_cost_usd then
      raise exception 'Idempotency key was already used with different request parameters';
    end if;
    return v_existing.id;
  end if;

  select coalesce(sum(amount_usd), 0) into v_balance
    from public.creator_fee_ledger
   where creator_account_id = p_creator_account_id;

  select coalesce(sum(estimated_cost_usd), 0) into v_reserved
    from public.ai_generation_reservations
   where creator_account_id = p_creator_account_id
     and status = 'reserved';

  if v_balance - v_reserved < p_estimated_cost_usd then
    raise exception 'Insufficient creator funds: AI generation was not started';
  end if;

  insert into public.ai_generation_reservations (
    creator_account_id, character_id, token_mint, idempotency_key,
    provider, model, estimated_cost_usd
  ) values (
    p_creator_account_id, p_character_id, p_token_mint, p_idempotency_key,
    p_provider, p_model, p_estimated_cost_usd
  ) returning id into v_reservation_id;

  return v_reservation_id;
end;
$$;

-- Settle only against the reserved ceiling. If the provider estimate is too low,
-- the server must use a higher safe estimate/limit before submitting the job.
create or replace function public.settle_ai_generation(
  p_reservation_id uuid,
  p_actual_cost_usd numeric,
  p_usage_units jsonb default '{}'::jsonb,
  p_provider_job_id text default null
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_reservation public.ai_generation_reservations%rowtype;
begin
  if p_actual_cost_usd is null or p_actual_cost_usd < 0 then
    raise exception 'Actual AI cost cannot be negative';
  end if;

  select * into v_reservation
    from public.ai_generation_reservations
   where id = p_reservation_id
   for update;

  if not found then
    raise exception 'AI reservation not found';
  end if;
  if v_reservation.status <> 'reserved' then
    raise exception 'AI reservation is already finalized';
  end if;
  if p_actual_cost_usd > v_reservation.estimated_cost_usd then
    raise exception 'Actual cost exceeds reserved ceiling; manual reconciliation required';
  end if;

  if p_actual_cost_usd > 0 then
    insert into public.creator_fee_ledger (
      creator_account_id, entry_type, amount_usd, source,
      source_event_id, token_mint, character_id, ai_job_id, metadata
    ) values (
      v_reservation.creator_account_id, 'ai_usage_debit', -p_actual_cost_usd,
      'idolab_ai', v_reservation.id::text, v_reservation.token_mint,
      v_reservation.character_id, v_reservation.id,
      jsonb_build_object('provider', v_reservation.provider, 'model', v_reservation.model)
    );
  end if;

  update public.ai_generation_reservations
     set status = 'settled',
         actual_cost_usd = p_actual_cost_usd,
         usage_units = coalesce(p_usage_units, '{}'::jsonb),
         provider_job_id = p_provider_job_id,
         settled_at = now()
   where id = p_reservation_id;
end;
$$;

create or replace function public.release_ai_generation(
  p_reservation_id uuid,
  p_failure_reason text default null
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.ai_generation_reservations
     set status = 'released',
         usage_units = jsonb_build_object('release_reason', coalesce(p_failure_reason, 'cancelled')),
         settled_at = now()
   where id = p_reservation_id
     and status = 'reserved';

  if not found then
    raise exception 'AI reservation not found or already finalized';
  end if;
end;
$$;


-- Idempotent credit primitive for a trusted fee-settlement processor.
-- The caller must verify the upstream fee event before invoking this function.
create or replace function public.credit_creator_fee(
  p_creator_account_id uuid,
  p_amount_usd numeric,
  p_source text,
  p_source_event_id text,
  p_token_mint text default null,
  p_character_id uuid default null,
  p_metadata jsonb default '{}'::jsonb
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $
declare
  v_id uuid;
begin
  if p_amount_usd is null or p_amount_usd <= 0 or p_amount_usd > 1000000 then
    raise exception 'Creator fee credit amount is invalid';
  end if;
  if nullif(trim(p_source), '') is null or nullif(trim(p_source_event_id), '') is null then
    raise exception 'Verified fee source and event id are required';
  end if;
  perform 1 from public.creator_accounts where id = p_creator_account_id;
  if not found then raise exception 'Creator account not found'; end if;

  insert into public.creator_fee_ledger (
    creator_account_id, entry_type, amount_usd, source, source_event_id,
    token_mint, character_id, metadata
  ) values (
    p_creator_account_id, 'creator_fee_credit', p_amount_usd, p_source, p_source_event_id,
    p_token_mint, p_character_id, coalesce(p_metadata, '{}'::jsonb)
  )
  on conflict (source, source_event_id) do nothing
  returning id into v_id;

  return v_id is not null;
end;
$;
revoke all on function public.credit_creator_fee(uuid,numeric,text,text,text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.credit_creator_fee(uuid,numeric,text,text,text,uuid,jsonb) to service_role;

-- Only trusted server-side code should execute these accounting functions.
revoke all on function public.reserve_ai_generation(uuid, text, text, text, numeric, uuid, text) from public, anon, authenticated;
revoke all on function public.settle_ai_generation(uuid, numeric, jsonb, text) from public, anon, authenticated;
revoke all on function public.release_ai_generation(uuid, text) from public, anon, authenticated;
grant execute on function public.reserve_ai_generation(uuid, text, text, text, numeric, uuid, text) to service_role;
grant execute on function public.settle_ai_generation(uuid, numeric, jsonb, text) to service_role;
grant execute on function public.release_ai_generation(uuid, text) to service_role;

-- Keep all accounting tables server-only until authenticated ownership/RLS policies
-- are implemented and tested. Browser clients must never write fee balances.
revoke all on table public.creator_accounts from anon, authenticated;
revoke all on table public.creator_fee_ledger from anon, authenticated;
revoke all on table public.ai_generation_reservations from anon, authenticated;
grant all on table public.creator_accounts to service_role;
grant all on table public.creator_fee_ledger to service_role;
grant all on table public.ai_generation_reservations to service_role;
