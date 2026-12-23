# IDOLAB Supabase setup

IDOLAB uses Supabase Auth (email magic links) and Postgres Row Level Security for private creator character profiles.

## Required environment variables

Set these in your hosting provider (not in GitHub):

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase publishable/anon key

Never put the Supabase `service_role` key in browser code or a `NEXT_PUBLIC_*` variable.

## Database

Run `supabase/migrations/0002_characters.sql` in the Supabase SQL Editor. It creates the `characters` table and policies so signed-in creators can only read or modify their own profiles.

## Email sign-in

In Supabase Authentication → URL Configuration, add the deployed IDOLAB URL to the allowed redirect URLs. Configure an email provider / SMTP before public launch so magic links are reliably delivered.

## Current behavior

- Mira and Kairo are sample concepts and are not stored in any account.
- New characters are saved to the signed-in user's account when Supabase is configured.
- Without Supabase environment variables, the UI stays in preview mode and character additions last only for the current browser session.
- Token drafts, wallet connection, AI generation, Live2D rigging and Pump.fun launch execution are separate integrations and are not made live by this setup.
