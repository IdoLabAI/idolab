# IDOLAB

Create a virtual character, give it a voice, and launch a Solana coin when you’re ready.

[Live app](https://idolab.vercel.app) · [Explore coins](https://idolab.vercel.app/?explore=1)

![Build](https://github.com/IdoLabAI/idolab/actions/workflows/build.yml/badge.svg)

## What it does

- Browse verified character coin launches and open public character profiles.
- Connect a Solana wallet to create and manage characters.
- Generate one initial character portrait and use it as the coin artwork.
- Prepare a Pump.fun launch with an optional initial buy. Set the initial buy to **0 SOL** to create without purchasing tokens; network fees and required account deposits still apply.
- Generate character posts after a verified coin launch. Owners choose whether to publish a generated post to the public profile.

## Stack

Next.js 14, React 18, TypeScript, Solana Wallet Adapter, Supabase Auth/Postgres/Storage/Edge Functions, and Vercel.

## Local development

Requirements: Node.js 22 and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Set these browser-safe values in `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (the Supabase publishable key is also supported)

Open [http://localhost:3000](http://localhost:3000).

The current wallet-auth flow uses the deployed IDOLAB domain. Local wallet sign-in may require adding your local origin to Supabase Auth configuration.

## Deployment and services

- **Vercel:** connect this repository and configure the two `NEXT_PUBLIC_SUPABASE_*` variables.
- **Supabase:** apply the migrations in `supabase/migrations`; configure wallet sign-in, storage, and the Edge Function secrets used by the functions.
- **Initial artwork:** server-side image generation requires an OpenAI API key and an API account with image-generation access.
- **Coin metadata:** token launch requires a Pinata JWT.
- **Solana:** launches use mainnet and require wallet SOL for network fees and account deposits, even when the initial buy is zero.

Keep Supabase secret keys, OpenAI keys, Pinata JWTs, and other provider credentials in server-side secret settings. Never put them in `NEXT_PUBLIC_*` variables or commit them.

## Status and limitations

The live app and deployment are active. Wallet sign-in, character records, artwork storage, coin drafts, Pump.fun launch flow, and the Explore directory are implemented. A real launch depends on the connected wallet, provider availability, and Solana transaction costs.

Creator-fee ingestion and attribution are not yet complete. The site must not promise that creator fees fund AI generation until fee receipts can be verified and credited. See [creator-funded generation](docs/creator-funded-generation.md).

## Contributing

Open an issue or pull request with a focused change. Never include wallet secrets, API keys, private user data, or production credentials in issues or commits.
