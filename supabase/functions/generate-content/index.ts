import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, idempotency-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });


// The official Pump IDL identifies both currently supported token-creation instructions.
// https://github.com/pump-fun/pump-public-docs/blob/main/idl/pump.json
const PUMP_PROGRAM = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const PUBKEY = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,88}$/;
const CREATE_VARIANTS = [
  { discriminator: [24,30,200,40,5,28,7,119], creatorAccount: 7 },
  { discriminator: [214,144,76,236,95,139,49,180], creatorAccount: 5 },
];

function decodeBase58(data: string): Uint8Array {
  if (typeof data !== "string" || !data.length || data.length > 4096) return new Uint8Array();
  let value = 0n;
  for (const ch of data) {
    const digit = BASE58.indexOf(ch);
    if (digit < 0) return new Uint8Array();
    value = value * 58n + BigInt(digit);
  }
  const bytes: number[] = [];
  while (value > 0n) { bytes.push(Number(value & 255n)); value >>= 8n; }
  for (const ch of data) { if (ch !== "1") break; bytes.push(0); }
  return Uint8Array.from(bytes.reverse());
}

function isConfirmedPumpCreate(tx: any, mint: string, signature: string, wallets: Set<string>): boolean {
  if (!tx?.meta || tx.meta.err !== null || !tx.transaction?.signatures?.includes(signature)) return false;
  const message = tx.transaction.message;
  if (!Array.isArray(message?.accountKeys) || !Array.isArray(message?.instructions)) return false;
  const signer = (address: string) => message.accountKeys.some((key: any) => key.pubkey === address && key.signer === true);
  if (!signer(mint)) return false;
  return message.instructions.some((ix: any) => {
    if (ix?.programId !== PUMP_PROGRAM || !Array.isArray(ix.accounts) || ix.accounts[0] !== mint) return false;
    const data = decodeBase58(ix.data);
    return CREATE_VARIANTS.some(({discriminator, creatorAccount}) => {
      const creator = ix.accounts[creatorAccount];
      return data.length >= 8 && discriminator.every((byte, index) => data[index] === byte) &&
        wallets.has(creator) && signer(creator);
    });
  });
}

async function verifyLaunch(mint: string, signature: string, wallets: Set<string>): Promise<"verified" | "invalid" | "unavailable"> {
  if (!PUBKEY.test(mint) || !SIGNATURE.test(signature)) return "invalid";
  try {
    const response = await fetch(Deno.env.get("SOLANA_RPC_URL") || "https://api.mainnet-beta.solana.com", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransaction", params: [signature, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 }] }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return "unavailable";
    const result = await response.json();
    if (result.error || !result.result) return "unavailable";
    return isConfirmedPumpCreate(result.result, mint, signature, wallets) ? "verified" : "invalid";
  } catch { return "unavailable"; }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  const inputRate = Number(Deno.env.get("OPENAI_INPUT_USD_PER_1M") || "0.75");
  const outputRate = Number(Deno.env.get("OPENAI_OUTPUT_USD_PER_1M") || "4.50");

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKeysRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (!supabaseUrl || !publishableKeysRaw || !secretKeysRaw) return json({ error: "server_not_configured" }, 503);

  let publishableKey: string;
  let serviceKey: string;
  try {
    publishableKey = JSON.parse(publishableKeysRaw).default;
    serviceKey = JSON.parse(secretKeysRaw).default;
  } catch {
    return json({ error: "server_key_configuration_invalid" }, 503);
  }
  if (!publishableKey || !serviceKey) return json({ error: "server_keys_missing" }, 503);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "authentication_required" }, 401);

  const userClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "invalid_session" }, 401);
  const userId = userData.user.id;

  let body: { prompt?: string; character_id?: string | null; job_type?: string; action?: string };
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const characterId = typeof body.character_id === "string" ? body.character_id : "";
  const accessOnly = body.action === "check_access";
  const jobType = body.job_type === "social_post" ? "social_post" : "text";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(characterId)) return json({ error: "character_required", message: "Create a character and launch its coin first." }, 400);
  if (!accessOnly && (!prompt || prompt.length > 6000)) return json({ error: "prompt_must_be_1_to_6000_characters" }, 400);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Identity IDs are issued by Supabase Auth after wallet signature verification.
  // Do not authorize using the editable user_metadata wallet field.
  const wallets = new Set<string>();
  for (const identity of userData.user.identities || []) {
    const match = identity.provider === "web3" && /^web3:solana:([1-9A-HJ-NP-Za-km-z]{32,44})$/.exec(identity.id);
    if (match) wallets.add(match[1]);
  }
  if (wallets.size === 0) return json({ error: "solana_wallet_required", message: "Verify your Solana wallet first." }, 403);

  const { data: character, error: characterError } = await admin.from("characters")
    .select("id,name,archetype,bio,look,avatar_status,avatar_path").eq("id", characterId).eq("user_id", userId).maybeSingle();
  if (characterError || !character) return json({ error: "character_not_found_or_not_owned" }, 403);
  const denied = (reason: string, message: string, status = 403) =>
    accessOnly ? json({ eligible: false, reason, message }) : json({ error: reason, message }, status);
  if (character.avatar_status !== "complete" || !character.avatar_path) {
    return denied("character_artwork_required", "Complete the character's initial artwork before launch.");
  }

  // A client-written launch receipt is only a candidate, never proof on its own.
  const { data: launches, error: launchError } = await admin.from("coin_drafts")
    .select("token_mint,tx_signature").eq("user_id", userId).eq("character_id", characterId)
    .eq("status", "launched").not("token_mint", "is", null).not("tx_signature", "is", null)
    .not("launched_at", "is", null).order("launched_at", { ascending: false }).limit(5);
  if (launchError) return denied("launch_lookup_failed", "Could not check launch status. Please retry.", 503);
  if (!launches?.length) return denied("coin_launch_required", "Launch this character's coin to unlock content generation.");
  let verifiedMint: string | null = null;
  let rpcUnavailable = false;
  // The newest candidate is normally the only one. Validate a bounded set if there are multiple.
  const checks = await Promise.all(launches.map(async row => ({
    mint: row.token_mint as string,
    result: await verifyLaunch(row.token_mint as string, row.tx_signature as string, wallets),
  })));
  for (const check of checks) {
    if (check.result === "verified") { verifiedMint = check.mint; break; }
    if (check.result === "unavailable") rpcUnavailable = true;
  }
  if (!verifiedMint) {
    return rpcUnavailable
      ? denied("launch_verification_pending", "Solana could not verify the launch yet. Retry shortly.", 503)
      : denied("coin_launch_not_verified", "No confirmed Pump.fun creation transaction was found for this character.");
  }
  if (accessOnly) return json({ eligible: true, token_mint: verifiedMint });
  if (!openAiKey || !Number.isFinite(inputRate) || !Number.isFinite(outputRate) || inputRate <= 0 || outputRate <= 0) {
    return json({ error: "generation_not_configured", message: "AI provider and verified pricing secrets must be configured before generation can run." }, 503);
  }

  const characterContext = [
    `Name: ${character.name}`,
    `Format: ${character.archetype}`,
    `Personality and bio: ${character.bio}`,
    `Visual direction: ${character.look || "Not specified"}`,
  ].join("\\n");

  let { data: account, error: accountError } = await admin.from("creator_accounts")
    .select("id").eq("owner_user_id", userId).maybeSingle();
  if (accountError) return json({ error: "creator_account_lookup_failed" }, 500);
  if (!account) {
    const created = await admin.from("creator_accounts")
      .insert({ owner_user_id: userId }).select("id").single();
    if (created.error) return json({ error: "creator_account_creation_failed" }, 500);
    account = created.data;
  }

  const model = "gpt-5.4-mini";
  const maxOutputTokens = 400;
  const systemPrompt = `You are the content assistant for a virtual creator. Write original, on-brand content based only on the creator brief and character profile below. Do not claim real-world experiences or facts not supplied.\\n\\nCHARACTER PROFILE\\n${characterContext}`;
  // Deliberately conservative reservation: roughly 1 token per 2 characters plus system overhead,
  // full output allowance, then a 2x safety margin. Price rates are server-side secrets.
  const estimatedInputTokens = new TextEncoder().encode(prompt).length + new TextEncoder().encode(systemPrompt).length + 1000;
  const estimatedCost = Math.max(0.0005, ((estimatedInputTokens * inputRate + maxOutputTokens * outputRate) / 1_000_000) * 2);
  const reservationKey = req.headers.get("idempotency-key") || crypto.randomUUID();

  const reservation = await admin.rpc("reserve_ai_generation", {
    p_creator_account_id: account.id,
    p_idempotency_key: reservationKey,
    p_provider: "openai",
    p_model: model,
    p_estimated_cost_usd: estimatedCost,
    p_character_id: characterId,
    p_token_mint: verifiedMint,
  });
  if (reservation.error) {
    if (reservation.error.message?.includes("Insufficient creator funds")) {
      return json({ error: "insufficient_creator_funds", message: "Generation was not started. This creator needs more cleared fee revenue or an explicit top-up." }, 402);
    }
    return json({ error: "could_not_reserve_creator_funds", message: reservation.error.message }, 400);
  }
  const reservationId = reservation.data as string;

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${openAiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "developer", content: systemPrompt },
          { role: "user", content: prompt },
        ],
        max_tokens: maxOutputTokens,
        temperature: 0.8,
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      await admin.rpc("release_ai_generation", { p_reservation_id: reservationId, p_failure_reason: `provider_http_${response.status}` });
      return json({ error: "ai_provider_failed", message: "The AI provider rejected the request. The full reservation has been released." }, 502);
    }

    const output = result.choices?.[0]?.message?.content;
    if (typeof output !== "string" || !output.trim()) {
      await admin.rpc("release_ai_generation", { p_reservation_id: reservationId, p_failure_reason: "empty_provider_response" });
      return json({ error: "empty_ai_response" }, 502);
    }

    const usage = result.usage || {};
    const inputTokens = Number(usage.prompt_tokens || estimatedInputTokens);
    const outputTokens = Number(usage.completion_tokens || maxOutputTokens);
    const actualCost = (inputTokens * inputRate + outputTokens * outputRate) / 1_000_000;
    if (actualCost > estimatedCost) {
      await admin.rpc("release_ai_generation", { p_reservation_id: reservationId, p_failure_reason: "actual_cost_exceeded_reservation" });
      return json({ error: "cost_estimate_exceeded", message: "Generation was stopped because reported usage exceeded its reserved ceiling. No creator funds were charged." }, 502);
    }

    const settled = await admin.rpc("settle_ai_generation", {
      p_reservation_id: reservationId,
      p_actual_cost_usd: actualCost,
      p_usage_units: { input_tokens: inputTokens, output_tokens: outputTokens },
      p_provider_job_id: result.id || null,
    });
    if (settled.error) {
      await admin.rpc("release_ai_generation", { p_reservation_id: reservationId, p_failure_reason: "settlement_failed" });
      return json({ error: "usage_settlement_failed", message: "The result was not delivered because billing settlement failed. Reserved funds were released where possible." }, 500);
    }
    // Keep the exact generated text private until its owner explicitly publishes it.
    const postDraft = await admin.from("character_post_drafts").insert({
      id: reservationId, owner_user_id: userId, character_id: characterId, mint: verifiedMint, body: output.slice(0,6000),
    });
    return json({ output, usage: { input_tokens: inputTokens, output_tokens: outputTokens }, charged_usd: actualCost, reservation_id: reservationId, post_draft_id: postDraft.error ? null : reservationId });
  } catch {
    await admin.rpc("release_ai_generation", { p_reservation_id: reservationId, p_failure_reason: "provider_request_exception" });
    return json({ error: "generation_request_failed", message: "Generation failed and the reservation was released." }, 502);
  }
});
