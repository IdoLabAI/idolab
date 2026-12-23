# Creator-funded AI generation

## Non-negotiable business rule

IDOLAB does not subsidize character content generation. Every AI operation (text, image, audio, video, or other media) must be charged to the creator account associated with the coin/character before the provider is called.

## Money flow

1. Attribute creator-fee receipts to the correct creator using verified settlement records.
2. Credit only fees actually received and available for use. Do not credit projected fees, trading volume, unsettled claims, or unverified dashboard estimates.
3. Keep creator funds and IDOLAB platform revenue in separate accounting buckets.
4. Before an AI job starts, calculate its maximum expected cost and reserve that amount from the creator's available balance.
5. If the reservation cannot be made atomically, do not call the AI provider.
6. On completion, settle the reservation against actual provider cost and release any unused amount. On failure, release the reservation or record a provider charge if one was actually incurred.
7. Never allow a negative creator balance. Never spend another creator's balance.
8. Allow optional creator-funded top-ups, clearly distinguished from coin-derived fees.
9. Provide a ledger showing fee credits, reservations, actual AI costs, refunds, and available balance.

## Required states

- pending: fee receipt or AI job is not yet settled.
- available: cleared creator funds.
- reserved: funds held for an AI job.
- spent: confirmed provider cost.
- released: unused reservation returned to available funds.

## Important integration boundary

Do not assume Pump.fun supports the creator-fee split or routing IDOLAB needs. Before promising or automating a revenue share, verify the current official fee configuration and settlement mechanism. If creator fees cannot be programmatically attributed and collected, AI generation must remain disabled for fee-funded accounts until a transparent alternative (such as a creator-funded top-up) is available.

## Security and accounting requirements

- Use server-side provider keys only; never expose them in the browser or commit them to Git.
- Use idempotency keys for fee receipts and AI jobs to prevent duplicate credits or charges.
- Make ledger entries append-only; corrections use compensating entries, not edits.
- Reserve funds atomically in a database transaction before invoking a provider.
- Store provider, model, usage units, estimated cost, actual cost, creator ID, character ID, token mint, and job ID for each AI operation.
- Set per-job and per-creator spending limits.
- Display estimated cost and the funding source before generation.
- Do not describe estimated or accrued fees as withdrawable cash.

## Initial implementation order

1. Database ledger and atomic reservation/settlement functions.
2. Creator/character/token ownership relationships.
3. Verified creator-fee ingestion and attribution.
4. AI provider adapter with cost estimation and usage metering.
5. UI balance, cost confirmation, job status, and ledger history.
6. End-to-end tests proving insufficient balances block provider calls and creator balances cannot cross-fund one another.
