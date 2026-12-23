import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return json({ error: "method_not_allowed" }, 405 });
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "authentication_required" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const publishableRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  const secretRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (!url || !publishableRaw || !secretRaw) return json({ error: "server_not_configured" }, 503);
  let publishable: string;
  let secret: string;
  try {
    publishable = JSON.parse(publishableRaw).default;
    secret = JSON.parse(secretRaw).default;
  } catch { return json({ error: "server_key_configuration_invalid" }, 503); }

  const userClient = createClient(url, publishable, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: "invalid_session" }, 401);

  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const userId = authData.user.id;
  let { data: account, error } = await admin.from("creator_accounts").select("id").eq("owner_user_id", userId).maybeSingle();
  if (error) return json({ error: "account_lookup_failed" }, 500);
  if (!account) {
    const created = await admin.from("creator_accounts").insert({ owner_user_id: userId }).select("id").single();
    if (created.error) return json({ error: "account_creation_failed" }, 500);
    account = created.data;
  }

  const [ledger, reservations] = await Promise.all([
    admin.from("creator_fee_ledger").select("entry_type,amount_usd").eq("creator_account_id", account.id),
    admin.from("ai_generation_reservations").select("estimated_cost_usd").eq("creator_account_id", account.id).eq("status", "reserved"),
  ]);
  if (ledger.error || reservations.error) return json({ error: "balance_lookup_failed" }, 500);

  const entries = ledger.data || [];
  const available = entries.reduce((sum, row) => sum + Number(row.amount_usd), 0);
  const reserved = (reservations.data || []).reduce((sum, row) => sum + Number(row.estimated_cost_usd), 0);
  const funded = entries.filter(row => ["creator_fee_credit", "creator_topup_credit", "manual_adjustment"].includes(row.entry_type) && Number(row.amount_usd) > 0).reduce((sum, row) => sum + Number(row.amount_usd), 0);
  const spent = entries.filter(row => row.entry_type === "ai_usage_debit").reduce((sum, row) => sum + Math.abs(Number(row.amount_usd)), 0);
  return json({
    available_usd: Math.max(0, available - reserved),
    reserved_usd: reserved,
    lifetime_funded_usd: funded,
    lifetime_spent_usd: spent,
    funding_status: funded > 0 ? "funded" : "awaiting_cleared_fees_or_top_up",
  });
});
