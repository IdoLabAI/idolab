# IDOLAB deployment and Supabase setup

IDOLAB is a public, wallet-first Solana character coin app. Visitors can explore without connecting a wallet. Wallet verification is required to create characters, save coin drafts, and launch.

## Environment variables

Set the browser-safe values in Vercel:

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase publishable key (the legacy anon key works for compatibility).

Set provider keys only in Supabase Edge Function secrets:

- `OPENAI_API_KEY`: initial character artwork and eligible text generation.
- `PINATA_JWT`: pinning coin image and metadata.
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEYS`, and `SUPABASE_SECRET_KEYS`: Supabase function runtime credentials (provided by Supabase).

Optional:

- `SOLANA_RPC_URL`: mainnet RPC used by server-side launch verification. The default is PublicNode.
- `OPENAI_IMAGE_MODEL`: override the configured image model when the account has access.

Never expose a Supabase secret/service-role key, OpenAI key, or Pinata JWT in a browser variable or commit.

## Database and wallet auth

Apply the migrations under `supabase/migrations` in order. They create the creator ledger, characters, coin drafts, token asset storage, wallet ownership protections, free-avatar limits, and public verified-coin directory.

Configure Supabase Auth for Solana wallet sign-in and add the site origin to the allowed URL configuration. Keep row-level security enabled; client writes to server-managed artwork and public listings must remain restricted.

## Deployment

1. Connect `IdoLabAI/idolab` to Vercel.
2. Add the two public Supabase variables to the required Vercel environments.
3. Set the server-side provider secrets in Supabase Edge Function secrets.
4. Deploy the Edge Functions in `supabase/functions`.
5. Verify wallet sign-in, artwork storage, metadata pinning, and mainnet transaction flow before inviting users to launch.

## Current product boundaries

- Wallet connection and character ownership are required for creation and launch.
- Initial character artwork is free to the user; the operator’s image API account pays for generation.
- Coin creation can use a zero initial buy, but Solana fees and account deposits still require SOL.
- Creator-fee ingestion and attribution are not yet complete. Do not imply AI generation is funded from creator fees until verified receipts are integrated. Review [creator-funded generation](creator-funded-generation.md).
- Explore lists only launches verified against a successful Pump.fun transaction.
