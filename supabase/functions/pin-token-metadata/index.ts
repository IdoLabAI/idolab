import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const pinataJwt = Deno.env.get("PINATA_JWT");
  if (!pinataJwt) return json({ error: "pinata_not_configured", message: "Set PINATA_JWT in Supabase Edge Function secrets before launching." }, 503);

  const url = Deno.env.get("SUPABASE_URL");
  const publishableRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  const secretRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
  const authorization = req.headers.get("Authorization");
  if (!url || !publishableRaw || !secretRaw || !authorization?.startsWith("Bearer ")) return json({ error: "server_or_auth_not_configured" }, 401);

  let publishable: string;
  let secret: string;
  try {
    publishable = JSON.parse(publishableRaw).default;
    secret = JSON.parse(secretRaw).default;
  } catch { return json({ error: "server_key_configuration_invalid" }, 503); }

  const userClient = createClient(url, publishable, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: "invalid_session" }, 401);

  let body: { image_path?: string; name?: string; symbol?: string; description?: string };
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  const userId = authData.user.id;
  const imagePath = typeof body.image_path === "string" ? body.image_path : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const symbol = typeof body.symbol === "string" ? body.symbol.trim().toUpperCase() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const relativePath = imagePath.startsWith(`${userId}/`) ? imagePath.slice(userId.length + 1) : "";
  const isDirectUpload = /^[A-Za-z0-9._-]+\.(png|jpg|jpeg|webp)$/i.test(relativePath);
  const isCharacterAvatar = /^avatars\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:-provided)?\.(png|jpg|jpeg|webp)$/i.test(relativePath);
  if (!isDirectUpload && !isCharacterAvatar) {
    return json({ error: "invalid_image_path", message: "Select token artwork owned by your connected wallet." }, 400);
  }
  if (!name || !/^[A-Z0-9]{1,10}$/.test(symbol) || description.length > 1000) return json({ error: "invalid_token_metadata", message: "Enter a token name, valid ticker, and description of at most 1000 characters." }, 400);

  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  // Nested character artwork is accepted only if it is the verified, completed avatar of a character owned by this wallet.
  if (isCharacterAvatar) {
    const { data: character, error: lookupError } = await admin.from("characters").select("id")
      .eq("user_id", userId).eq("avatar_path", imagePath).eq("avatar_status", "complete").limit(1).maybeSingle();
    if (lookupError) return json({ error: "avatar_lookup_failed", message: "Could not check the character artwork. Please retry." }, 503);
    if (!character) return json({ error: "avatar_not_owned", message: "The selected character artwork is not an owned, completed avatar." }, 403);
  }
  const downloaded = await admin.storage.from("token-assets").download(imagePath);
  if (downloaded.error || !downloaded.data) return json({ error: "image_not_found" }, 404);

  try {
    const imageForm = new FormData();
    imageForm.append("network", "public");
    imageForm.append("file", new File([downloaded.data], imagePath.split("/").pop() || "token-image", { type: downloaded.data.type || "image/png" }));
    const imageResponse = await fetch("https://uploads.pinata.cloud/v3/files", {
      method: "POST",
      headers: { Authorization: `Bearer ${pinataJwt}` },
      body: imageForm,
    });
    const imageResult = await imageResponse.json();
    if (!imageResponse.ok || !imageResult?.data?.cid) {
      return json({ error: "pinata_image_upload_failed", message: "Pinata could not pin the token image." }, 502);
    }

    const imageUri = `https://ipfs.io/ipfs/${imageResult.data.cid}`;
    const metadata = {
      name, symbol, description,
      image: imageUri,
      createdOn: "https://pump.fun",
      showName: true,
    };
    const metadataForm = new FormData();
    metadataForm.append("network", "public");
    metadataForm.append("file", new File([JSON.stringify(metadata)], "metadata.json", { type: "application/json" }));
    const metadataResponse = await fetch("https://uploads.pinata.cloud/v3/files", {
      method: "POST",
      headers: { Authorization: `Bearer ${pinataJwt}` },
      body: metadataForm,
    });
    const metadataResult = await metadataResponse.json();
    if (!metadataResponse.ok || !metadataResult?.data?.cid) {
      return json({ error: "pinata_metadata_upload_failed", message: "Pinata could not pin token metadata." }, 502);
    }
    return json({
      image_uri: imageUri,
      metadata_uri: `https://ipfs.io/ipfs/${metadataResult.data.cid}`,
      image_cid: imageResult.data.cid,
      metadata_cid: metadataResult.data.cid,
    });
  } catch {
    return json({ error: "pinata_upload_failed" }, 502);
  }
});
