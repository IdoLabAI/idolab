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

-- Ledger entries are append-only. Revoke mutation rights from ordinary app roles;
-- privileged server-side operations should use narrowly scoped database functions.
revoke update, delete on public.creator_fee_ledger from anon, authenticated;
