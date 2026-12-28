import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: {...cors, "Content-Type":"application/json"} });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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


type Proof = { name: string; ticker: string; metadataUri: string; launchedAt: string };
function readCreateStrings(data: Uint8Array): {name: string; ticker: string; metadataUri: string} | null {
  try {
    let cursor = 8;
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const read = (limit: number) => {
      if (cursor + 4 > data.length) throw new Error("invalid length");
      const length = view.getUint32(cursor, true); cursor += 4;
      if (!length || length > limit || cursor + length > data.length) throw new Error("invalid string");
      const value = new TextDecoder("utf-8", {fatal:true}).decode(data.subarray(cursor,cursor+length)); cursor += length;
      return value;
    };
    const name = read(128).trim(), ticker = read(32).trim(), metadataUri = read(1024).trim();
    if (!name || name.length > 80 || !ticker || ticker.length > 20 || !metadataUri || cursor + 32 > data.length) return null;
    return {name,ticker,metadataUri};
  } catch { return null; }
}

async function verifyLaunch(mint: string, signature: string, wallets: Set<string>): Promise<Proof | "invalid" | "unavailable"> {
  if (!PUBKEY.test(mint) || !SIGNATURE.test(signature)) return "invalid";
  try {
    const response = await fetch(Deno.env.get("SOLANA_RPC_URL") || "https://api.mainnet-beta.solana.com", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({jsonrpc:"2.0",id:1,method:"getTransaction",params:[signature,{encoding:"jsonParsed",commitment:"confirmed",maxSupportedTransactionVersion:0}]}),
      signal:AbortSignal.timeout(8000),
    });
    if (!response.ok) return "unavailable";
    const result = await response.json();
    if (result.error || !result.result) return "unavailable";
    const tx = result.result;
    if (!tx?.meta || tx.meta.err !== null || !tx.transaction?.signatures?.includes(signature)) return "invalid";
    const message = tx.transaction.message;
    if (!Array.isArray(message?.accountKeys) || !Array.isArray(message?.instructions)) return "invalid";
    const signer = (address: string) => message.accountKeys.some((key: any) => key.pubkey === address && key.signer === true);
    if (!signer(mint)) return "invalid";
    for (const ix of message.instructions) {
      if (ix?.programId !== PUMP_PROGRAM || !Array.isArray(ix.accounts) || ix.accounts[0] !== mint) continue;
      const data = decodeBase58(ix.data);
      const variant = CREATE_VARIANTS.find(({discriminator,creatorAccount}) => data.length >= 8 && discriminator.every((byte,index)=>data[index]===byte) && wallets.has(ix.accounts[creatorAccount]) && signer(ix.accounts[creatorAccount]));
      if (!variant) continue;
      const fields = readCreateStrings(data);
      if (!fields) return "invalid";
      const launchedAt = typeof tx.blockTime === "number" ? new Date(tx.blockTime*1000).toISOString() : new Date().toISOString();
      return {...fields,launchedAt};
    }
    return "invalid";
  } catch { return "unavailable"; }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok",{headers:cors});
  if (req.method !== "POST") return json({error:"method_not_allowed"},405);
  const auth = req.headers.get("Authorization");
  const url = Deno.env.get("SUPABASE_URL");
  if (!auth?.startsWith("Bearer ") || !url) return json({error:"authentication_required"},401);
  let publishableKey: string, secretKey: string;
  try {
    publishableKey=JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}").default;
    secretKey=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}").default;
  } catch {return json({error:"server_not_configured"},503);}
  if (!publishableKey || !secretKey) return json({error:"server_not_configured"},503);
  const userClient=createClient(url,publishableKey,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data: authData,error: authError}=await userClient.auth.getUser();
  if (authError || !authData.user) return json({error:"invalid_session"},401);
  const userId=authData.user.id;
  const wallets=new Set<string>();
  for (const identity of authData.user.identities || []) {
    const match=identity.provider==="web3" && /^web3:solana:([1-9A-HJ-NP-Za-km-z]{32,44})$/.exec(identity.id);
    if(match) wallets.add(match[1]);
  }
  if(!wallets.size) return json({error:"wallet_verification_required"},403);
  let body: {action?: string; draft_id?: string; mint?: string; signature?: string; post_id?: string};
  try {body=await req.json();} catch {return json({error:"invalid_json"},400);}
  const admin=createClient(url,secretKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const receiptFields="id,character_id,name,ticker,description,token_mint,tx_signature,metadata_uri,status";
  const publish = async (draft: any, fallbackMint?: string, fallbackSignature?: string): Promise<{status:string; mint?:string}> => {
    if (!draft?.character_id || !["submitted","launched"].includes(draft.status)) return {status:"invalid"};
    const mint=draft.token_mint || fallbackMint, signature=draft.tx_signature || fallbackSignature;
    if (typeof mint!=="string" || typeof signature!=="string" || !PUBKEY.test(mint) || !SIGNATURE.test(signature)) return {status:"invalid"};
    if ((fallbackMint && fallbackMint!==mint) || (fallbackSignature && fallbackSignature!==signature)) return {status:"invalid"};
    const existing=await admin.from("public_coin_listings").select("mint,owner_user_id,character_id,tx_signature").eq("mint",mint).maybeSingle();
    if(existing.error) return {status:"unavailable"};
    if(existing.data) return existing.data.owner_user_id===userId && existing.data.character_id===draft.character_id && existing.data.tx_signature===signature ? {status:"listed",mint} : {status:"invalid"};
    const {data:character,error:characterError}=await admin.from("characters").select("id,name,archetype,bio,look,avatar_status,avatar_path").eq("id",draft.character_id).eq("user_id",userId).maybeSingle();
    if(characterError) return {status:"unavailable"};
    if(!character || character.avatar_status!=="complete" || !character.avatar_path) return {status:"invalid"};
    const proof=await verifyLaunch(mint,signature,wallets);
    if(typeof proof==="string") return {status:proof};
    // Name and ticker come from the actual on-chain Create instruction, not the mutable draft.
    const saved=await admin.from("public_coin_listings").upsert({
      mint,tx_signature:signature,owner_user_id:userId,character_id:character.id,
      coin_name:proof.name,ticker:proof.ticker,description:String(draft.description||"").slice(0,2500),
      character_name:String(character.name).slice(0,80),archetype:String(character.archetype).slice(0,100),bio:String(character.bio).slice(0,700),look:String(character.look||"").slice(0,500),avatar_path:character.avatar_path,launched_at:proof.launchedAt,
    },{onConflict:"mint",ignoreDuplicates:true});
    if(saved.error) {console.warn("Public listing save failed",saved.error.code);return {status:"unavailable"};}
    const canonical=await admin.from("public_coin_listings").select("owner_user_id,character_id,tx_signature").eq("mint",mint).maybeSingle();
    if(canonical.error||!canonical.data) return {status:"unavailable"};
    if(canonical.data.owner_user_id!==userId||canonical.data.character_id!==character.id||canonical.data.tx_signature!==signature) return {status:"invalid"};
    const updated=await admin.from("coin_drafts").update({status:"launched",name:proof.name,ticker:proof.ticker,token_mint:mint,tx_signature:signature,metadata_uri:proof.metadataUri,launched_at:proof.launchedAt,updated_at:new Date().toISOString()}).eq("id",draft.id).eq("user_id",userId);
    if(updated.error) console.warn("Verified receipt update failed",updated.error.code);
    return {status:"listed",mint};
  };
  try {
    if(body.action==="sync") {
      const {data:receipts,error}=await admin.from("coin_drafts").select(receiptFields).eq("user_id",userId).in("status",["submitted","launched"]).not("token_mint","is",null).not("tx_signature","is",null).order("updated_at",{ascending:false}).limit(8);
      if(error) return json({error:"launch_lookup_failed"},503);
      const stale=await Promise.all((receipts||[]).map(d=>publish(d)));
      return json({listed:stale.filter(r=>r.status==="listed").map(r=>r.mint),pending:stale.filter(r=>r.status==="unavailable").length});
    }
    if(body.action==="publish_post") {
      if(typeof body.post_id!=="string"||!UUID.test(body.post_id)) return json({error:"invalid_post"},400);
      const {data:draft,error}=await admin.from("character_post_drafts").select("id,owner_user_id,character_id,mint,body").eq("id",body.post_id).eq("owner_user_id",userId).maybeSingle();
      if(error||!draft) return json({error:"generated_post_not_found",message:"Generate a new post before publishing."},403);
      const listing=await admin.from("public_coin_listings").select("mint").eq("mint",draft.mint).eq("owner_user_id",userId).eq("character_id",draft.character_id).maybeSingle();
      if(listing.error||!listing.data) return json({error:"verified_listing_required",message:"Your coin must be verified in Explore before publishing. Reconnect the wallet or retry listing verification."},409);
      const post=await admin.from("public_character_posts").upsert({id:draft.id,mint:draft.mint,body:draft.body},{onConflict:"id",ignoreDuplicates:true});
      if(post.error) return json({error:"post_publish_failed",message:"The post was not published. Try again."},503);
      return json({status:"published",mint:draft.mint});
    }
    if(body.action!=="publish"||typeof body.draft_id!=="string"||!UUID.test(body.draft_id)) return json({error:"invalid_request"},400);
    const {data:draft,error}=await admin.from("coin_drafts").select(receiptFields).eq("id",body.draft_id).eq("user_id",userId).maybeSingle();
    if(error) return json({error:"launch_lookup_failed"},503);
    if(!draft) return json({error:"launch_not_owned"},403);
    const result=await publish(draft,body.mint,body.signature);
    if(result.status==="listed") return json(result);
    if(result.status==="unavailable") return json({error:"listing_verification_pending",message:"Coin created. The public listing is waiting for Solana verification; retry without launching again."},503);
    return json({error:"launch_not_verified",message:"This launch could not be verified against its wallet and Pump.fun creation transaction."},409);
  }catch{ return json({error:"listing_request_failed",message:"The public directory is temporarily unavailable."},503); }
});
