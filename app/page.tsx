"use client";

import { useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { Sparkles, Coins, Wallet, Plus, ArrowUpRight, ChevronRight, UserRound, CircleDollarSign, ShieldCheck, LockKeyhole, Check, Menu, X, Radio, Mic2, Video, Heart, WandSparkles, Headphones, Clapperboard, Upload, ExternalLink } from "lucide-react";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { Keypair, VersionedTransaction } from "@solana/web3.js";
import Explore from "./explore";
import { Compass } from "lucide-react";

type Character = { id: string; name: string; archetype: string; bio: string; look: string; style: "mira" | "kairo" | "custom"; source?: "demo" | "database"; avatarUrl?: string; avatarPath?: string; avatarStatus?: "not_started" | "generating" | "complete" | "failed"; avatarAttempts?: number; avatarError?: string; };
type CoinDraft = { name: string; ticker: string; description: string; characterId: string | null; };
type DbCharacter = { id: string; name: string; archetype: string; bio: string; look: string | null; style: string | null; avatar_path: string | null; avatar_status: "not_started" | "generating" | "complete" | "failed"; avatar_attempts: number; avatar_last_error: string | null; };

function artworkErrorMessage(code?: string | null) {
  if (!code) return undefined;
  if (code.startsWith("openai_http_429")) {
    if (/(rate_limit_exceeded|slow_down|flex_unavailable)$/.test(code)) return "The artwork service is temporarily rate-limited. Wait before retrying. Your character is saved and no SOL was charged.";
    return "The artwork service has reached an API quota, billing or request limit. Your character is saved and no SOL was charged. Retry once the service is restored.";
  }
  if (/^openai_http_(401|403)/.test(code)) return "The artwork service needs its API access fixed. Your character is saved and no SOL was charged.";
  return "Artwork generation did not finish. Your character is saved and no SOL was charged.";
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseAnonKey ? createBrowserClient(supabaseUrl, supabaseAnonKey) : null;

const starterCharacters: Character[] = [
  { id: "demo-mira", name: "Mira", archetype: "Late-night streamer", bio: "A midnight radio host who turns internet rabbit holes into conversations worth staying up for.", look: "Auburn bob, studio headphones, black tailoring and sharp coral light.", style: "mira", source: "demo", avatarUrl: "/characters/mira-hd.webp" },
  { id: "demo-kairo", name: "Kairo", archetype: "Digital storyteller", bio: "A curious, quick-witted storyteller decoding culture, music and the noise of the timeline.", look: "Dark textured hair, technical outerwear and cool blue edge lighting.", style: "kairo", source: "demo", avatarUrl: "/characters/kairo-hd.webp" },
  { id: "demo-nyx", name: "Nyx", archetype: "Electronic music curator", bio: "A nocturnal selector discovering underground sounds, forgotten scenes and the next internet obsession.", look: "Violet-black layers, sharp silhouette and electric lilac rim light.", style: "mira", source: "demo", avatarUrl: "/characters/nyx-hd.webp" },
  { id: "demo-sol", name: "Sol", archetype: "Digital fashion icon", bio: "A bold style obsessive mixing streetwear, experimental design and playful commentary on online culture.", look: "Blonde bob, sculptural silver jewelry and minimal black fashion.", style: "kairo", source: "demo", avatarUrl: "/characters/sol-hd.webp" },
  { id: "demo-ren", name: "Ren", archetype: "Gaming and esports host", bio: "A competitive but welcoming gaming personality covering clutch plays, new releases and community challenges.", look: "Messy dark hair, technical black layers and cold blue studio light.", style: "kairo", source: "demo", avatarUrl: "/characters/ren-hd.webp" },
  { id: "demo-aya", name: "Aya", archetype: "Digital artist", bio: "A visual experimenter sharing surreal concepts, creative process and the strange beauty of the digital world.", look: "Loose rose-pink hair, translucent layers and soft magenta lighting.", style: "mira", source: "demo", avatarUrl: "/characters/aya-hd.webp" },
  { id: "demo-vex", name: "Vex", archetype: "Culture commentator", bio: "A sharp, irreverent observer connecting memes, technology and the stories shaping the online zeitgeist.", look: "Dark curls, wire-frame glasses, monochrome tailoring and violet edge light.", style: "kairo", source: "demo", avatarUrl: "/characters/vex-hd.webp" }
];

function Avatar({ style, name, compact = false, imageUrl }: { style: Character["style"]; name: string; compact?: boolean; imageUrl?: string }) {
  return <div className={`vt-avatar ${style} ${compact ? "compact" : ""} ${imageUrl ? "has-image" : "no-image"}`}>
    {imageUrl ? <img className="avatar-generated-image" src={imageUrl} alt={`${name} character portrait`} width={627} height={627} decoding="async" loading={compact ? "lazy" : "eager"} /> : <div className="avatar-empty" aria-label={`${name} artwork not yet generated`}><UserRound aria-hidden="true" size={compact ? 20 : 54}/>{!compact && <span>Artwork pending</span>}</div>}
  </div>;
}

export default function Home() {
  const [section, setSection] = useState("studio");
  const [profileMint, setProfileMint] = useState<string | null>(null);
  const [directoryVersion, setDirectoryVersion] = useState(0);
  const [listingStatus, setListingStatus] = useState<"idle"|"checking"|"listed"|"pending">("idle");
  const [postDraftId, setPostDraftId] = useState<string|null>(null);
  const [publishingPost, setPublishingPost] = useState(false);
  const [publishedMint, setPublishedMint] = useState<string|null>(null);
  const [characters, setCharacters] = useState<Character[]>(starterCharacters);
  const [selectedId, setSelectedId] = useState("demo-mira");
  const [name, setName] = useState("");
  const [archetype, setArchetype] = useState("");
  const [bio, setBio] = useState("");
  const [look, setLook] = useState("");
  const [coin, setCoin] = useState<CoinDraft>({ name: "", ticker: "", description: "", characterId: null });
  const [notice, setNotice] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [walletAuthBusy, setWalletAuthBusy] = useState(false);
  const [verifiedAddress, setVerifiedAddress] = useState<string | null>(null);
  const [walletVerifyAttempt, setWalletVerifyAttempt] = useState(0);
  const launchEdited = useRef(false);
  const activeWalletRef = useRef<string | null>(null);
  const [loadingCharacters, setLoadingCharacters] = useState(false);
  const [coinDraftId, setCoinDraftId] = useState<string | null>(null);
  const [savingCoinDraft, setSavingCoinDraft] = useState(false);
  const [savingCharacter, setSavingCharacter] = useState(false);
  const [avatarGeneratingId, setAvatarGeneratingId] = useState<string | null>(null);
  const [generationPrompt, setGenerationPrompt] = useState("Write a short, engaging social post introducing this character to their audience.");
  const [generatedContent, setGeneratedContent] = useState("");
  const [generating, setGenerating] = useState(false);
  const [contentAccess, setContentAccess] = useState<{ userId: string; characterId: string; eligible: boolean; checking: boolean; reason?: string; message?: string } | null>(null);
  const [contentAccessRetry, setContentAccessRetry] = useState(0);
  const activeContentRef = useRef("");
  const [creatorBalance, setCreatorBalance] = useState<{ available_usd: number; reserved_usd: number; lifetime_funded_usd: number; lifetime_spent_usd: number } | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [tokenImage, setTokenImage] = useState<File | null>(null);
  const [initialBuySol, setInitialBuySol] = useState("0");
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState("");
  const [launchResult, setLaunchResult] = useState<{ mint: string; signature: string; status: "submitted" | "confirmed" } | null>(null);
  const wallet = useWallet();
  const { publicKey, signTransaction } = wallet;
  const { connection } = useConnection();
  const walletAddress = publicKey?.toBase58() || null;
  activeWalletRef.current = walletAddress;
  const walletVerified = Boolean(walletAddress && userId && verifiedAddress === walletAddress && !walletAuthBusy);
  const visibleCharacters = walletVerified ? characters : starterCharacters;
  const selected = visibleCharacters.find(c => c.id === selectedId) || visibleCharacters[0];
  activeContentRef.current = walletVerified ? `${userId}:${selected?.id}` : "";
  const selectedAccess = contentAccess && contentAccess.userId === userId && contentAccess.characterId === selected?.id ? contentAccess : null;
  const canGenerateContent = Boolean(walletVerified && selected?.source === "database" && selectedAccess?.eligible && !selectedAccess.checking);
  const ownedCharacters = visibleCharacters.filter(c => c.source === "database");
  const assigned = ownedCharacters.find(c => c.id === coin.characterId);
  const nav = [
    { id: "explore", label: "Explore coins", icon: Compass },
    { id: "launch", label: "Create coin", icon: Coins },
    { id: "studio", label: "Character studio", icon: UserRound },
    { id: "economy", label: "Character economy", icon: CircleDollarSign }
  ];

  // Support shareable public coin URLs without requiring a wallet.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mint = params.get("coin");
    if (mint && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) {setProfileMint(mint);setSection("explore");}
    else if (params.has("explore")) setSection("explore");
  }, []);
  // Recover verified listings from confirmed/submitted receipts if the owner left before publication.
  useEffect(() => {
    if (!supabase || !walletVerified || !userId) return;
    const client = supabase;
    let active = true;
    const sync = async () => {
      try {
        const {data,error} = await client.functions.invoke("publish-directory",{body:{action:"sync"}});
        if(active && !error && Array.isArray(data?.listed) && data.listed.length) setDirectoryVersion(v=>v+1);
      } catch { /* A failed read can retry when reconnecting or after a launch. */ }
    };
    void sync();
    return () => {active=false;};
  }, [walletVerified,userId]);
  // Fetch wallet-owned profiles only after the current wallet signs a verification message.
  useEffect(() => {
    if (!supabase) return;
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setUserId(null);
        setVerifiedAddress(null);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setUserId(null);
    setVerifiedAddress(null);
    setCharacters(starterCharacters);
    setSelectedId("demo-mira");
    if (verifiedAddress && verifiedAddress !== walletAddress) {
      setCoin({ name: "", ticker: "", description: "", characterId: null });
      setTokenImage(null);
      launchEdited.current = false;
    } else {
      setCoin(prev => ({ ...prev, characterId: null }));
    }
    setCoinDraftId(null);
    setCreatorBalance(null);
    setLaunchResult(null);
    setLoadingCharacters(false);
    if (!supabase || !wallet.connected || !walletAddress) {
      setWalletAuthBusy(false);
      return;
    }
    const client = supabase;
    const address = walletAddress;
    let active = true;
    setWalletAuthBusy(true);
    const connectWalletIdentity = async () => {
      try {
        const { data, error } = await client.auth.signInWithWeb3({
          chain: "solana",
          statement: "Verify this Solana wallet for IDOLAB character and coin ownership. This message does not authorize a transaction.",
          wallet: wallet as any,
        });
        if (!active) return;
        if (error || !data.user) {
          setNotice(`Wallet verification failed: ${error?.message || "No verified user returned"}`);
          return;
        }
        setUserId(data.user.id);
        setVerifiedAddress(address);
      } catch (error) {
        if (active) setNotice(error instanceof Error ? error.message : "Wallet verification failed. Try again.");
      } finally {
        if (active) setWalletAuthBusy(false);
      }
    };
    void connectWalletIdentity();
    return () => { active = false; };
  }, [wallet.connected, walletAddress, walletVerifyAttempt]);

  useEffect(() => {
    if (!supabase || !walletVerified || !userId) return;
    const client = supabase;
    let active = true;
    setLoadingCharacters(true);
    const load = async () => {
      try {
        const { data, error } = await client.from("characters").select("id,name,archetype,bio,look,style,avatar_path,avatar_status,avatar_attempts,avatar_last_error").eq("user_id", userId).order("created_at", { ascending: false });
        if (!active) return;
        if (error) { setNotice(`Could not load saved characters: ${error.message}`); return; }
        const saved: Character[] = (data as DbCharacter[]).map(row => ({
          id: row.id, name: row.name, archetype: row.archetype, bio: row.bio,
          look: row.look || "", style: row.style === "mira" || row.style === "kairo" ? row.style : "custom", source: "database",
          avatarUrl: row.avatar_path ? client.storage.from("token-assets").getPublicUrl(row.avatar_path).data.publicUrl : undefined,
          avatarPath: row.avatar_path || undefined,
          avatarStatus: row.avatar_status || "not_started", avatarAttempts: row.avatar_attempts || 0, avatarError: artworkErrorMessage(row.avatar_last_error),
        }));
        setCharacters([...starterCharacters, ...saved]);
        const { data: latestDraft } = await client.from("coin_drafts").select("id,name,ticker,description,character_id").eq("user_id", userId).eq("status", "draft").order("updated_at", { ascending: false }).limit(1).maybeSingle();
        if (!active) return;
        // Never overwrite a launch that was typed before connecting a wallet.
        if (latestDraft && !launchEdited.current && saved.some(c => c.id === latestDraft.character_id)) {
          setCoinDraftId(latestDraft.id);
          setCoin({ name: latestDraft.name, ticker: latestDraft.ticker, description: latestDraft.description, characterId: latestDraft.character_id });
        } else if (!launchEdited.current && !latestDraft && saved[0]?.avatarStatus === "failed") {
          setCoin(prev => ({ ...prev, characterId: saved[0].id }));
        }
      } finally {
        if (active) setLoadingCharacters(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [walletVerified, userId]);

  // Content tools are rendered only after the server verifies an owned character's launch.
  useEffect(() => {
    setContentAccess(null);
    if (section !== "studio" || !supabase || !walletVerified || !userId || selected?.source !== "database") return;
    const client = supabase;
    const characterId = selected.id;
    const ownerId = userId;
    let active = true;
    setContentAccess({ userId: ownerId, characterId, eligible: false, checking: true });
    const check = async () => {
      try {
        const { data, error } = await client.functions.invoke("generate-content", { body: { action: "check_access", character_id: characterId } });
        if (!active) return;
        setContentAccess({
          userId: ownerId, characterId, checking: false, eligible: !error && data?.eligible === true,
          reason: error ? "check_failed" : data?.reason,
          message: error ? "Launch verification is unavailable. Please retry." : data?.message,
        });
      } catch {
        if (active) setContentAccess({ userId: ownerId, characterId, checking: false, eligible: false, reason: "check_failed", message: "Launch verification is unavailable. Please retry." });
      }
    };
    void check();
    return () => { active = false; };
  }, [section, walletVerified, userId, selected?.id, selected?.source, selected?.avatarStatus, launchResult?.status, contentAccessRetry]);

  useEffect(() => {
    setGeneratedContent(""); setPostDraftId(null); setPublishedMint(null);
    setGenerationPrompt("Write a short, engaging social post introducing this character to their audience.");
  }, [userId, selected?.id]);

  const generateInitialAvatar = async (characterId: string) => {
    if (!supabase || !walletVerified || avatarGeneratingId) return false;
    const client = supabase;
    const address = walletAddress;
    setAvatarGeneratingId(characterId);
    setNotice("Generating the free initial character artwork…");
    setCharacters(prev => prev.map(c => c.id === characterId ? { ...c, avatarError: undefined } : c));
    try {
      const { data, error } = await client.functions.invoke("generate-initial-avatar", { body: { character_id: characterId } });
      if (activeWalletRef.current !== address) return false;
      if (error || data?.error || !data?.avatar_path) {
        let serverMessage = typeof data?.message === "string" ? data.message : undefined;
        try {
          const response = (error as { context?: Response } | null)?.context;
          if (response) serverMessage = (await response.clone().json())?.message || serverMessage;
        } catch { /* Fall back to the stored status. */ }
        const { data: current } = await client.from("characters").select("avatar_status,avatar_attempts,avatar_path,avatar_last_error").eq("id", characterId).single();
        if (activeWalletRef.current !== address) return false;
        const ready = current?.avatar_status === "complete" && !!current?.avatar_path;
        const message = serverMessage || artworkErrorMessage(current?.avatar_last_error) || "Artwork generation did not finish. Your character is saved. Please check its status before retrying.";
        setCharacters(prev => prev.map(c => c.id === characterId ? {
          ...c,
          avatarStatus: current?.avatar_status || data?.status || "failed",
          avatarAttempts: current?.avatar_attempts ?? c.avatarAttempts ?? 0,
          avatarUrl: current?.avatar_path ? client.storage.from("token-assets").getPublicUrl(current.avatar_path).data.publicUrl : c.avatarUrl,
          avatarPath: current?.avatar_path || c.avatarPath,
          avatarError: ready ? undefined : message,
        } : c));
        setNotice(ready ? "Character artwork generated and saved." : message);
        return ready;
      }
      const avatarUrl = data.avatar_url || client.storage.from("token-assets").getPublicUrl(data.avatar_path).data.publicUrl;
      setCharacters(prev => prev.map(c => c.id === characterId ? {
        ...c, avatarUrl, avatarPath: data.avatar_path || c.avatarPath, avatarStatus: "complete", avatarAttempts: data.attempts_used ?? c.avatarAttempts ?? 1, avatarError: undefined,
      } : c));
      setNotice("Character artwork generated and saved. IDOLAB covered your first avatar.");
      return true;
    } catch {
      if (activeWalletRef.current === address) {
        const message = "Could not finish the artwork request. Your character is saved; refresh to check its status before retrying.";
        setCharacters(prev => prev.map(c => c.id === characterId ? { ...c, avatarError: message } : c));
        setNotice(message);
      }
      return false;
    } finally {
      setAvatarGeneratingId(null);
    }
  };

  const saveCharacter = async () => {
    if (savingCharacter || avatarGeneratingId || loadingCharacters) return;
    if (!name.trim() || !archetype.trim() || !bio.trim()) { setNotice("Enter a character name, type and personality."); return; }
    if (!supabase || !walletVerified || !userId) { setNotice("Connect and verify your Solana wallet to create your character."); return; }
    const values = { name: name.trim(), archetype: archetype.trim(), bio: bio.trim(), look: look.trim(), style: "custom" };
    const address = walletAddress;
    setSavingCharacter(true);
    try {
      const { data, error } = await supabase.from("characters").insert({ ...values, user_id: userId }).select("id,name,archetype,bio,look,style,avatar_path,avatar_status,avatar_attempts,avatar_last_error").single();
      if (error) { setNotice(`Character wasn't saved: ${error.message}`); return; }
      if (activeWalletRef.current !== address) return;
      const row = data as DbCharacter;
      const item: Character = { id: row.id, name: row.name, archetype: row.archetype, bio: row.bio, look: row.look || "", style: "custom", source: "database", avatarStatus: row.avatar_status, avatarAttempts: row.avatar_attempts, avatarError: artworkErrorMessage(row.avatar_last_error) };
      setCharacters(prev => [...prev, item]);
      setSelectedId(item.id);
      launchEdited.current = true;
      setCoin(prev => ({ ...prev, characterId: item.id }));
      setName(""); setArchetype(""); setBio(""); setLook("");
      await generateInitialAvatar(item.id);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not create character. Try again.");
    } finally {
      setSavingCharacter(false);
    }
  };

  const loadCreatorBalance = async () => {
    if (!supabase || !walletVerified || !userId) { setCreatorBalance(null); return; }
    setBalanceLoading(true);
    const { data, error } = await supabase.functions.invoke("creator-balance", { method: "GET" });
    setBalanceLoading(false);
    if (error || data?.error) { setNotice(`Could not load creator balance: ${error?.message || data?.error}`); return; }
    setCreatorBalance(data);
  };

  const generateContent = async () => {
    if (!supabase || !walletVerified || !userId) { setNotice("Connect and verify your Solana wallet first. Content generation uses the wallet owner’s character balance."); return; }
    if (!selected || !canGenerateContent) { setNotice("Create this character and launch its coin before generating content."); return; }
    if (!generationPrompt.trim()) { setNotice("Enter a content brief first."); return; }
    if (generating) return;
    const contentKey = activeContentRef.current;
    setGenerating(true); setGeneratedContent(""); setPostDraftId(null); setPublishedMint(null); setNotice("");
    const { data, error } = await supabase.functions.invoke("generate-content", {
      body: { prompt: generationPrompt.trim(), character_id: selected.id, job_type: "text" },
      headers: { "Idempotency-Key": crypto.randomUUID() },
    });
    setGenerating(false);
    if (activeContentRef.current !== contentKey) return;
    if (error || data?.error) {
      let details = data;
      try {
        const response = (error as { context?: Response } | null)?.context;
        if (response) details = await response.clone().json();
      } catch { /* Fall back to the generic invocation error. */ }
      if (["coin_launch_required", "coin_launch_not_verified", "launch_verification_pending", "character_artwork_required", "character_not_found_or_not_owned", "solana_wallet_required"].includes(details?.error)) {
        setContentAccessRetry(v => v + 1);
      }
      setNotice(details?.message || error?.message || details?.error || "Content generation is unavailable.");
      return;
    }
    setGeneratedContent(data.output || ""); setPostDraftId(typeof data.post_draft_id === "string" ? data.post_draft_id : null);
    setNotice(`Content generated. Creator account charged $ ${Number(data.charged_usd || 0).toFixed(6)}.`);
  };

  const publishCharacterPost = async () => {
    if (!supabase || !walletVerified || !postDraftId || publishingPost || publishedMint) return;
    const contentKey = activeContentRef.current;
    setPublishingPost(true);
    try {
      const {data,error} = await supabase.functions.invoke("publish-directory",{body:{action:"publish_post",post_id:postDraftId}});
      if(activeContentRef.current!==contentKey)return;
      if(error||data?.status!=="published"){
        let message=data?.message;
        try{const response=(error as {context?:Response}|null)?.context;if(response)message=(await response.clone().json())?.message||message;}catch{}
        setNotice(message||"The post wasn't published. Retry after the coin is listed.");
        return;
      }
      setPublishedMint(data.mint);setDirectoryVersion(v=>v+1);setNotice("Post published to the character’s public coin profile.");
    }catch{if(activeContentRef.current===contentKey)setNotice("Couldn't publish the post. Please try again.");}
    finally{setPublishingPost(false);}
  };
  const publishListing = async (draftId: string, mint: string, signature: string) => {
    if (!supabase || !walletVerified) return false;
    setListingStatus("checking");
    try {
      const {data,error} = await supabase.functions.invoke("publish-directory",{body:{action:"publish",draft_id:draftId,mint,signature}});
      if(error||data?.status!=="listed"){
        let message=data?.message;
        try{const response=(error as {context?:Response}|null)?.context;if(response)message=(await response.clone().json())?.message||message;}catch{}
        setNotice(message||"Launch confirmed. Directory verification is pending; retry the listing, not the launch.");
        setListingStatus("pending");return false;
      }
      setListingStatus("listed");setDirectoryVersion(v=>v+1);
      setNotice("Token launch confirmed and listed in Explore.");
      return true;
    }catch{setListingStatus("pending");setNotice("Launch confirmed. Directory verification is pending; retry the listing, not the launch.");return false;}
  };

  const launchToken = async () => {
    if (launching || launchResult || savingCharacter || avatarGeneratingId) return;
    if (!publicKey) { setNotice("Connect your Solana wallet to launch this coin."); return; }
    if (!supabase || !walletVerified || !userId) { setNotice(walletAuthBusy ? "Verifying your wallet…" : "Wallet verification is required before launch."); return; }
    if (!publicKey || !signTransaction) { setNotice("Connect your Phantom wallet first. Your wallet will sign and pay for the launch."); return; }
    if (!coin.name.trim() || !/^[A-Z0-9]{1,10}$/.test(coin.ticker.trim().toUpperCase())) { setNotice("Enter a token name and a ticker of 1–10 letters or numbers."); return; }
    if (!assigned || assigned.source !== "database") {
      setNotice("Create your character and its artwork above before launching the coin.");
      return;
    }
    const ownershipCheck = await supabase.from("characters").select("id").eq("id", assigned.id).eq("user_id", userId).single();
    if (ownershipCheck.error || !ownershipCheck.data) { setNotice("That character is not owned by the connected wallet. Choose one of your own saved characters."); return; }
    if (assigned.avatarStatus !== "complete" || !assigned.avatarPath) { setNotice("Generate the character’s free initial avatar before launching your coin."); return; }
    if (tokenImage && (tokenImage.size > 5 * 1024 * 1024 || !["image/png", "image/jpeg", "image/webp"].includes(tokenImage.type))) { setNotice("Choose a PNG, JPG or WebP image of at most 5 MB."); return; }
    const buyAmount = Number(initialBuySol);
    if (!Number.isFinite(buyAmount) || buyAmount < 0 || buyAmount > 10 || (buyAmount > 0 && buyAmount < 0.0001)) { const message="Enter 0 SOL to launch without buying, or 0.0001–10 SOL for an optional initial buy."; setNotice(message); setLaunchError(message); return; }

    setLaunching(true); setNotice(""); setLaunchError(""); setLaunchResult(null); setListingStatus("idle");
    const mintKeypair = Keypair.generate();
    const mint = mintKeypair.publicKey.toBase58();
    let draftId: string | null = null;
    let submittedSignature: string | null = null;
    const extension = tokenImage?.type === "image/png" ? "png" : tokenImage?.type === "image/webp" ? "webp" : "jpg";
    const imagePath = tokenImage ? `${userId}/${mint}.${extension}` : assigned.avatarPath!;
    try {
      // Check the RPC before pinning metadata or asking for a wallet signature.
      try { await connection.getLatestBlockhash("confirmed"); } catch { throw new Error("Solana RPC is temporarily unavailable. No transaction was signed or submitted. Please retry shortly."); }
      if (tokenImage) {
        const imageUpload = await supabase.storage.from("token-assets").upload(imagePath, tokenImage, {
          contentType: tokenImage.type, upsert: false,
        });
        if (imageUpload.error) throw new Error(`Image upload failed: ${imageUpload.error.message}`);
      }
      const pinned = await supabase.functions.invoke("pin-token-metadata", {
        body: {
          image_path: imagePath,
          name: coin.name.trim(),
          symbol: coin.ticker.trim().toUpperCase(),
          description: coin.description.trim(),
        },
      });
      if (pinned.error || pinned.data?.error || !pinned.data?.metadata_uri) {
        let details = pinned.data;
        try { const response=(pinned.error as {context?:Response}|null)?.context; if(response)details=await response.clone().json(); } catch {}
        throw new Error(details?.message || details?.error || pinned.error?.message || "Could not pin token metadata to IPFS. Configure PINATA_JWT.");
      }
      const metadataUri = pinned.data.metadata_uri;

      const draftPayload = {
        user_id: userId,
        character_id: assigned.id,
        name: coin.name.trim(),
        ticker: coin.ticker.trim().toUpperCase(),
        description: coin.description.trim(),
        status: "submitted",
        updated_at: new Date().toISOString(),
      };
      const draftResult = coinDraftId
        ? await supabase.from("coin_drafts").update(draftPayload).eq("id", coinDraftId).eq("user_id", userId).eq("status", "draft").select("id").single()
        : await supabase.from("coin_drafts").insert(draftPayload).select("id").single();
      if (draftResult.error) throw new Error(`Could not save launch record: ${draftResult.error.message}`);
      draftId = draftResult.data.id;
      setCoinDraftId(draftId);

      const txResponse = await fetch("https://pumpportal.fun/api/trade-local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicKey: publicKey.toBase58(),
          action: "create",
          tokenMetadata: { name: coin.name.trim(), symbol: coin.ticker.trim().toUpperCase(), uri: metadataUri },
          mint,
          denominatedInSol: "true",
          amount: buyAmount,
          slippage: 10,
          priorityFee: 0.00005,
          pool: "pump",
        }),
      });
      if (!txResponse.ok) {
        const detail = await txResponse.text();
        throw new Error(`PumpPortal could not build the launch transaction: ${detail.slice(0, 240)}`);
      }
      const txBytes = new Uint8Array(await txResponse.arrayBuffer());
      const transaction = VersionedTransaction.deserialize(txBytes);
      // A zero-buy launch must not contain a Pump purchase instruction.
      if (buyAmount === 0) {
        const pumpId = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
        const purchaseDiscriminators = new Set(["102,6,61,18,1,218,235,234","194,171,28,70,104,77,91,47","225,247,80,30,213,179,132,136","56,252,116,8,158,223,205,95","184,23,238,97,103,197,211,61","7,5,29,196,245,23,101,80"]);
        const pumpInstructions = transaction.message.compiledInstructions.filter(ix => transaction.message.staticAccountKeys[ix.programIdIndex]?.toBase58() === pumpId);
        const tags = pumpInstructions.map(ix => Array.from(ix.data.slice(0,8)).join(","));
        if (tags.some(tag => purchaseDiscriminators.has(tag))) throw new Error("The prepared transaction included a purchase despite your 0 SOL selection. No transaction was signed. Try again.");
        if (!tags.some(tag => tag === "24,30,200,40,5,28,7,119" || tag === "214,144,76,236,95,139,49,180")) throw new Error("The prepared transaction did not contain a recognized Pump.fun create instruction. No transaction was signed.");
      }
      transaction.sign([mintKeypair]);
      const signedTransaction = await signTransaction(transaction);
      const signature = await connection.sendRawTransaction(signedTransaction.serialize(), {
        skipPreflight: false,
        maxRetries: 3,
        preflightCommitment: "confirmed",
      });
      submittedSignature = signature;
      setLaunchResult({ mint, signature, status: "submitted" });
      await supabase.from("coin_drafts").update({
        status: "submitted",
        token_mint: mint,
        tx_signature: signature,
        metadata_uri: metadataUri,
        updated_at: new Date().toISOString(),
      }).eq("id", draftId).eq("user_id", userId);

      // Poll HTTP signature status rather than relying on a shared RPC WebSocket subscription.
      let confirmation: "confirmed" | "failed" | "pending" = "pending";
      for (let attempt=0; attempt<30; attempt++) {
        try {
          const status=(await connection.getSignatureStatuses([signature],{searchTransactionHistory:true})).value[0];
          if(status?.err){confirmation="failed";break;}
          if(status?.confirmationStatus==="confirmed" || status?.confirmationStatus==="finalized"){confirmation="confirmed";break;}
        } catch { /* Preserve the submitted signature and retry only status reads. */ }
        await new Promise(resolve=>setTimeout(resolve,2000));
      }
      if (confirmation !== "confirmed") {
        const message=confirmation==="failed" ? `Solana reports the transaction failed. Check Solscan before attempting another launch: ${signature}` : `Transaction submitted; confirmation is pending. Check Solscan before retrying: ${signature}`;setNotice(message);setLaunchError(message);
        return;
      }

      const saved = await supabase.from("coin_drafts").update({
        status: "launched",
        token_mint: mint,
        tx_signature: signature,
        metadata_uri: metadataUri,
        launched_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", draftId).eq("user_id", userId);
      setLaunchResult({ mint, signature, status: "confirmed" });
      setSelectedId(assigned.id);
      if (saved.error) setNotice("Token confirmed; verifying and recovering the public listing.");
      if (draftId) await publishListing(draftId,mint,signature);
    } catch (error) {
      if (draftId && !submittedSignature) {
        await supabase.from("coin_drafts").update({ status: "draft", updated_at: new Date().toISOString() }).eq("id", draftId).eq("user_id", userId);
      }
      const message=submittedSignature
        ? `Transaction submitted; confirmation is still pending. Check Solscan: ${submittedSignature}`
        : error instanceof Error ? error.message : "Token launch failed. No success was recorded.";
      setNotice(message);setLaunchError(message);
    } finally {
      setLaunching(false);
    }
  };

  const saveCoinDraft = async () => {
    if (savingCoinDraft || launching || launchResult) return;
    if (!coin.name.trim() || !/^[A-Z0-9]{1,10}$/.test(coin.ticker.trim())) { setNotice("Add a coin name and valid ticker first."); return; }
    if (!assigned || assigned.source !== "database") { setNotice("Choose one of the characters you created with this connected wallet before saving the coin draft."); return; }
    if (!publicKey) { setNotice("Connect your Solana wallet to save this launch draft."); return; }
    if (!supabase || !walletVerified || !userId) { setNotice(walletAuthBusy ? "Verifying your wallet…" : "Wallet verification is required to save this draft."); return; }
    setSavingCoinDraft(true);
    const payload = {
      user_id: userId,
      character_id: assigned?.source === "database" ? assigned.id : null,
      name: coin.name.trim(),
      ticker: coin.ticker.trim().toUpperCase(),
      description: coin.description.trim(),
    };
    const result = coinDraftId
      ? await supabase.from("coin_drafts").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", coinDraftId).eq("user_id", userId).eq("status", "draft").select("id").single()
      : await supabase.from("coin_drafts").insert(payload).select("id").single();
    setSavingCoinDraft(false);
    if (result.error) { setNotice(`Could not save launch draft: ${result.error.message}`); return; }
    setCoinDraftId(result.data.id);
    setNotice(`Launch draft saved to your account. No token transaction has been sent.`);
  };
  const go = (id: string) => {
    setSection(id); setNotice(""); setMobileOpen(false); setProfileMint(null);
    const url=new URL(window.location.href);url.searchParams.delete("coin");
    if(id==="explore")url.searchParams.set("explore","1");else url.searchParams.delete("explore");
    window.history.replaceState(null,"",url);
    if(id==="economy") void loadCreatorBalance();
    window.scrollTo({top:0,behavior:"auto"});
  };
  const openCoinProfile = (mint: string) => {
    setProfileMint(mint);setSection("explore");setNotice("");setMobileOpen(false);
    const url=new URL(window.location.href);url.searchParams.delete("explore");url.searchParams.set("coin",mint);
    window.history.replaceState(null,"",url);window.scrollTo({top:0,behavior:"auto"});
  };
  const editCoin = (patch: Partial<CoinDraft>) => {
    launchEdited.current = true;
    setCoin(prev => ({ ...prev, ...patch }));
  };
  const startNewCoin = () => {
    launchEdited.current = true;
    setCoin({ name: "", ticker: "", description: "", characterId: null });
    setCoinDraftId(null); setTokenImage(null); setLaunchResult(null); setListingStatus("idle"); setNotice(""); setLaunchError("");
    setName(""); setArchetype(""); setBio(""); setLook(""); setInitialBuySol("0");
  };
  const characterBusy = savingCharacter || Boolean(avatarGeneratingId) || loadingCharacters;
  const avatarReady = assigned?.avatarStatus === "complete" && Boolean(assigned.avatarPath);
  const tokenReady = Boolean(coin.name.trim() && /^[A-Z0-9]{1,10}$/.test(coin.ticker.trim()));
  const characterTypes = ["Streamer", "Digital host", "Music creator", "Digital artist", "Gaming creator", "Community personality"];
  const previewCharacter = assigned?.name || name.trim();
  const previewType = assigned?.archetype || archetype.trim();

  return <main className="app-shell">
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <a className="brand" href="#" onClick={() => go("launch")}><span>IDO<span className="brand-accent">LAB</span></span><span className="brand-live">BETA</span></a>
      <div className="workspace-label">CHARACTER SPACE</div>
      <nav className="side-nav">{nav.map(item => <button key={item.id} className={section === item.id ? "side-link active" : "side-link"} onClick={() => go(item.id)}><item.icon size={17}/>{item.label}{section === item.id && <span className="active-dot"/>}</button>)}</nav>
      <div className="sidebar-feature"><div className="feature-icon"><WandSparkles size={16}/></div><b>Your character. Your coin.</b><p>Build a virtual character identity and connect it to a Solana launch.</p><span className="feature-tag"><Radio size={11}/> CHARACTER-FIRST</span></div>
      <div className="sidebar-bottom"><div className="funding-card"><div className="funding-icon"><LockKeyhole size={16}/></div><b>Character-funded AI</b><p>Generation only runs against this character’s available balance.</p><span className="status-pill"><span/> Billing integration pending</span></div><div className="profile-row"><div className="profile-avatar">I</div><div><b>{publicKey?.toBase58() || "Public workspace"}</b><small>{publicKey ? (walletAuthBusy ? "Verifying wallet…" : walletVerified ? "Character wallet verified" : "Wallet connected") : "Connect wallet to create"}</small></div></div></div>
    </aside>

    <section className="main-panel">
      <header className="topbar"><button className="mobile-menu" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X/> : <Menu/>}</button><div className="breadcrumb">Character space <ChevronRight size={14}/><b>{nav.find(n => n.id === section)?.label}</b></div><div className="top-actions">
        <a className="top-ca-link" href="https://pump.fun/coin/Fb7cZcFoCPqN2LsjBB8vBvjnkpNKrtDuTj7ijkhQpump" target="_blank" rel="noreferrer" title="Fb7cZcFoCPqN2LsjBB8vBvjnkpNKrtDuTj7ijkhQpump" aria-label="Coin contract address Fb7cZcFoCPqN2LsjBB8vBvjnkpNKrtDuTj7ijkhQpump">CA: Fb7cZcFoCPqN2LsjBB8vBvjnkpNKrtDuTj7ijkhQpump</a>
        <a className="top-social-link" href="https://x.com/IdoLabAI" target="_blank" rel="noreferrer">X</a>
        <a className="top-social-link" href="https://github.com/IdoLabAI/idolab" target="_blank" rel="noreferrer">GitHub</a>
        <span className="network-tag"><span/> SOLANA</span>
        <WalletMultiButton className="wallet-button" />
      </div></header>

      <div className="content">
        {notice && <div className="notice"><Check size={16}/><span>{notice}</span><button onClick={() => setNotice("")}>×</button></div>}
        {section === "explore" && <Explore client={supabase} mint={profileMint} onOpen={openCoinProfile} onBack={()=>go("explore")} onCreate={()=>go("launch")} revision={directoryVersion}/>}
        {section === "studio" && <>
          <div className="page-heading studio-hero"><div className="studio-hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> IDOLAB / CHARACTER STUDIO</div><h1>Create a character <em>people remember.</em></h1><p>Give your next coin a face and a voice. Build its look, shape its personality, and launch when you’re ready.</p><div className="hero-proof"><span><i/> PERSONA BUILDER</span><span>01 — 03 / STUDIO</span></div></div><div className="studio-hero-aside"><div className="hero-aside-label">THE CHARACTER COIN STUDIO</div><strong>Turn a character into a community.</strong><span>One place to create, launch, and grow your character.</span><div className="hero-orbit"><b>i</b><i/><i/><i/></div></div></div>
          <div className="studio-layout">
            <div className="panel character-list-panel"><div className="panel-heading"><div><h2>Characters</h2><p>{loadingCharacters ? "Loading your characters…" : `${visibleCharacters.length} profiles · sample characters included`}</p></div><span className="count-badge">{visibleCharacters.length} <small>CAST</small></span></div>
              <div className="character-list">{visibleCharacters.map(c=><button key={c.id} className={selectedId === c.id ? "character-row chosen" : "character-row"} onClick={() => setSelectedId(c.id)}><Avatar style={c.style} name={c.name} compact imageUrl={c.avatarUrl}/><div className="character-info"><b>{c.name}</b><small>{c.archetype}{c.source === "database" ? " · SAVED" : " · SAMPLE"}</small></div><ChevronRight size={16}/></button>)}</div>
              <div className="panel-footnote"><ShieldCheck size={14}/> {supabase ? "Your personas are linked to your connected Solana wallet." : "Connect Supabase to save and sync characters across devices."}</div>
            </div>
            <div className="panel character-detail"><div className="detail-top"><div><div className="eyebrow">VIRTUAL TALENT PROFILE</div><h2>{selected?.name || "Select a character"}</h2></div><span className="draft-tag"><span/> {selected?.source === "database" ? "SAVED PROFILE" : "SAMPLE CONCEPT"}</span></div>
              <div className="character-stage"><div className="stage-topline"><span><Radio size={12}/> CHARACTER PREVIEW</span><span>PERSONA PREVIEW</span></div><Avatar style={selected?.style || "custom"} name={selected?.name || "IDOL"} imageUrl={selected?.avatarUrl}/><div className="stage-bottom"><div><span>PERSONA TYPE</span><b>{selected?.archetype}</b></div><div className="stage-controls"><span><Mic2 size={14}/></span><span><Headphones size={14}/></span><span><Heart size={14}/></span></div></div></div>
              <div className="profile-copy"><label>PERSONALITY</label><p>{selected?.bio}</p><label>VISUAL DESIGN</label><p>{selected?.look || "Custom avatar concept. Add a visual direction to define the look."}</p></div>
              {selected?.source === "database" && selected.avatarStatus !== "complete" && avatarGeneratingId !== selected.id && selected.avatarError && <div role="alert" className="artwork-error"><b>Artwork generation unavailable</b><p>{selected.avatarError}</p></div>}
              <div className="detail-actions">{selected?.source === "database" && selected.avatarStatus !== "complete" && <button className="quiet-button" disabled={avatarGeneratingId === selected.id || (selected.avatarStatus === "failed" && (selected.avatarAttempts || 0) >= 2)} onClick={() => void generateInitialAvatar(selected.id)}><WandSparkles size={15}/> {avatarGeneratingId === selected.id || selected.avatarStatus === "generating" ? "Generating avatar…" : selected.avatarStatus === "failed" ? "Retry free avatar" : "Generate free avatar"}</button>}<button className="secondary-button" disabled={characterBusy || launching} onClick={() => {if(selected?.source === "database" && walletVerified){editCoin({characterId:selected.id});go("launch");}else{go("launch");}}}>{selected?.source === "database" && walletVerified ? "Use for my coin" : "Create your own character & coin"} <ArrowUpRight size={15}/></button>{walletVerified && selected?.source === "database" && !canGenerateContent && <span className="content-access-note"><LockKeyhole size={13}/> {selectedAccess?.checking ? "Checking coin launch…" : selectedAccess?.message || "Content unlocks after coin launch."}</span>}{walletVerified && selected?.source === "database" && !canGenerateContent && selectedAccess?.reason && ["launch_verification_pending", "launch_lookup_failed", "check_failed"].includes(selectedAccess.reason) && <button className="quiet-button" onClick={()=>setContentAccessRetry(v=>v+1)}>Retry launch verification</button>}</div>
              {canGenerateContent && <div className="generation-panel">
                <div className="eyebrow">CHARACTER CONTENT</div>
                <h3>Generate a post</h3>
                <p>Text generation reserves this character's available balance before calling the AI provider.</p>
                <textarea value={generationPrompt} onChange={e=>setGenerationPrompt(e.target.value)} placeholder="Describe the post you want..."/>
                <button className="primary-button" onClick={generateContent} disabled={generating || !canGenerateContent}>
                  {generating ? "Generating…" : "Generate content"} <WandSparkles size={15}/>
                </button>
                {generatedContent && <div className="generated-output"><label>GENERATED CONTENT</label><p>{generatedContent}</p><button className="quiet-button" onClick={() => { void navigator.clipboard.writeText(generatedContent); setNotice("Generated content copied."); }}>Copy content</button>{postDraftId && !publishedMint && <button className="primary-button" disabled={publishingPost} onClick={()=>void publishCharacterPost()}>{publishingPost?"Publishing…":"Publish to public profile"} <ArrowUpRight size={14}/></button>}{publishedMint && <button className="secondary-button" onClick={()=>openCoinProfile(publishedMint)}>View published post <ArrowUpRight size={14}/></button>}</div>}
              </div>}
            </div>
          </div>
          <div className="studio-launch-cta panel"><div><h2>Make a character of your own.</h2><p>Create the identity and its coin in one launch.</p></div><button className="primary-button" onClick={() => go("launch")}>Create coin <ArrowUpRight size={15}/></button></div>
        </>}
        {section === "launch" && <>
          <div className="page-heading launch-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> SOLANA · PUMP.FUN</div><h1>Create your <em>character &amp; coin.</em></h1><p>Design the character, generate its free first portrait, and launch its coin with a public profile — without leaving this page.</p></div>{(coinDraftId || launchResult) && <button className="secondary-button" disabled={characterBusy || launching} onClick={startNewCoin}><Plus size={15}/> New coin</button>}</div>
          <div className="launch-layout unified-launch">
            <div className="launch-main">
              <section className="panel launch-form character-form">
                <div className="panel-heading"><div><h2>Character &amp; artwork</h2><p>Create an original character or use one you already own.</p></div><span className="step-label">01 · CHARACTER</span></div>
                {ownedCharacters.length > 0 && <div className="field"><label htmlFor="launch-character">CHARACTER</label><select id="launch-character" value={assigned?.id || ""} disabled={characterBusy || launching || Boolean(launchResult)} onChange={e => editCoin({characterId: e.target.value || null})}><option value="">Create a new character</option>{ownedCharacters.map(c => <option key={c.id} value={c.id}>{c.name} — {c.archetype}</option>)}</select><small>Only characters owned by your connected wallet are selectable.</small></div>}
                {!assigned ? <>
                  <div className="form-grid">
                    <div className="field"><label htmlFor="character-name">CHARACTER NAME</label><input id="character-name" value={name} maxLength={80} disabled={characterBusy || launching} onChange={e=>{launchEdited.current=true;setName(e.target.value);}} placeholder="e.g. Nova"/></div>
                    <div className="field"><label htmlFor="character-type">CHARACTER TYPE</label><input id="character-type" value={archetype} maxLength={100} disabled={characterBusy || launching} onChange={e=>{launchEdited.current=true;setArchetype(e.target.value);}} placeholder="Type anything, e.g. Space explorer"/></div>
                    <div className="field full type-presets"><span className="preset-label">Quick picks</span><div className="preset-options">{characterTypes.map(type => <button key={type} type="button" className={archetype === type ? "type-preset active" : "type-preset"} aria-pressed={archetype === type} disabled={characterBusy || launching} onClick={()=>{launchEdited.current=true;setArchetype(type);}}>{type}</button>)}</div></div>
                    <div className="field full"><label htmlFor="character-bio">PERSONALITY / BIO</label><textarea id="character-bio" value={bio} maxLength={700} disabled={characterBusy || launching} onChange={e=>{launchEdited.current=true;setBio(e.target.value);}} placeholder="Who are they? What do they talk about, create or believe?"/></div>
                    <div className="field full"><label htmlFor="character-look">APPEARANCE / STYLE</label><textarea id="character-look" value={look} maxLength={500} disabled={characterBusy || launching} onChange={e=>{launchEdited.current=true;setLook(e.target.value);}} placeholder="Hair, clothing, expression, art style, colors and any distinctive details..."/></div>
                  </div>
                  <div className="launch-artwork-action"><div><b><Sparkles size={15}/> Free initial character artwork</b><p>No SOL required to generate the first portrait.</p></div>
                    {!publicKey ? <WalletMultiButton className="wallet-button"/> : !walletVerified ? <button type="button" className="secondary-button" disabled={walletAuthBusy} onClick={()=>setWalletVerifyAttempt(v=>v+1)}>{walletAuthBusy ? "Verifying wallet…" : "Verify wallet"}</button> : <button type="button" className="primary-button" onClick={saveCharacter} disabled={characterBusy || launching || !name.trim() || !archetype.trim() || !bio.trim()}>{savingCharacter ? "Creating artwork…" : "Generate character artwork"} <WandSparkles size={15}/></button>}
                  </div>
                </> : <>
                  <div className="attached-character"><Avatar style={assigned.style} name={assigned.name} compact imageUrl={assigned.avatarUrl}/><div><b>{assigned.name}</b><small>{assigned.archetype}</small></div><span className={avatarReady ? "art-state ready" : "art-state"}>{avatarReady ? <Check size={14}/> : <Sparkles size={14}/>} {avatarReady ? "Artwork ready" : avatarGeneratingId === assigned.id || savingCharacter ? "Generating…" : assigned.avatarStatus === "failed" ? "Artwork failed" : "Artwork pending"}</span></div>
                  <p className="attached-bio">{assigned.bio}</p>
                  {!avatarReady && !characterBusy && assigned.avatarError && <div role="alert" className="artwork-error"><b>Artwork generation unavailable</b><p>{assigned.avatarError}</p></div>}
                  {!avatarReady && <button type="button" className="primary-button" disabled={characterBusy || launching || !walletVerified || (assigned.avatarAttempts || 0) >= 2} onClick={()=>void generateInitialAvatar(assigned.id)}>{characterBusy ? "Generating artwork…" : (assigned.avatarAttempts || 0) >= 2 ? "Free attempts used" : assigned.avatarStatus === "failed" ? "Retry free artwork" : "Generate free artwork"} <WandSparkles size={15}/></button>}
                  <button type="button" className="quiet-button" disabled={characterBusy || launching || Boolean(launchResult)} onClick={()=>editCoin({characterId:null})}><Plus size={15}/> Create a different character</button>
                </>}
                {characterBusy && <p role="status" className="launch-status">{loadingCharacters ? "Loading your wallet’s characters…" : "Your character is being saved and its artwork generated. You can fill in your coin details below."}</p>}
                {!supabase && <p className="launch-status">Character storage is not configured yet.</p>}
              </section>
              <section className="panel launch-form token-form">
                <div className="panel-heading"><div><h2>Coin details</h2><p>Choose the coin’s name, ticker and launch details.</p></div><span className="step-label">02 · COIN</span></div>
                <div className="form-grid">
                  <div className="field"><label htmlFor="coin-name">COIN NAME</label><input id="coin-name" value={coin.name} maxLength={32} disabled={launching || Boolean(launchResult)} onChange={e=>editCoin({name:e.target.value})} placeholder="e.g. Nova"/></div>
                  <div className="field"><label htmlFor="coin-ticker">TICKER</label><input id="coin-ticker" value={coin.ticker} maxLength={10} disabled={launching || Boolean(launchResult)} onChange={e=>editCoin({ticker:e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"")})} placeholder="e.g. NOVA"/></div>
                  <div className="field full"><label htmlFor="coin-description">DESCRIPTION</label><textarea id="coin-description" value={coin.description} disabled={launching || Boolean(launchResult)} onChange={e=>editCoin({description:e.target.value})} placeholder="Describe the coin and your character’s world..."/></div>
                </div>
                <div className="field"><label>TOKEN IMAGE (OPTIONAL OVERRIDE)</label><label className="upload-field"><Upload size={16}/><span>{tokenImage ? tokenImage.name : avatarReady ? "Using generated character artwork · upload to replace" : "Uses your generated character artwork by default"}</span><input aria-label="Optional token image" type="file" accept="image/png,image/jpeg,image/webp" disabled={launching || Boolean(launchResult)} onChange={e=>{const f=e.target.files?.[0] || null;if(f&&(f.size>5*1024*1024||!["image/png","image/jpeg","image/webp"].includes(f.type))){setNotice("Choose a PNG, JPG or WebP image of at most 5 MB.");e.target.value="";return;}setTokenImage(f);}}/></label>{tokenImage && <button className="quiet-button" type="button" onClick={()=>setTokenImage(null)} disabled={launching || Boolean(launchResult)}>Use character artwork instead</button>}</div>
                <div className="field"><label htmlFor="initial-buy">INITIAL BUY (SOL) · OPTIONAL</label><input id="initial-buy" type="number" min="0" max="10" step="0.0001" value={initialBuySol} disabled={launching || Boolean(launchResult)} onChange={e=>setInitialBuySol(e.target.value)}/><small>Leave at 0 SOL to launch without buying any tokens. Network fees and on-chain account deposits still apply.</small></div>
                <div className="launch-warning"><Wallet size={17}/><div><b>Wallet-signed mainnet launch</b><p>Your wallet signs the coin creation transaction and pays network fees and required account deposits. Buying tokens is optional. Review the total in your wallet before signing.</p></div></div>
                <div className="launch-submit-actions"><button className="secondary-button full-button" onClick={saveCoinDraft} disabled={savingCoinDraft || characterBusy || launching || !walletVerified || !assigned || !tokenReady || Boolean(launchResult)}>{savingCoinDraft ? "Saving…" : "Save draft"} <ArrowUpRight size={15}/></button>
                <button className="primary-button full-button launch-button" onClick={launchToken} disabled={launching || characterBusy || !walletVerified || !avatarReady || !tokenReady || Boolean(launchResult)}>{launching ? "Waiting for wallet / network…" : launchResult ? (launchResult.status === "confirmed" ? "Coin launched" : "Launch submitted") : "Launch coin on Pump.fun"} <ArrowUpRight size={15}/></button></div>
                {launchError && <div role="alert" className="artwork-error"><b>Launch needs attention</b><p>{launchError}</p></div>}
                {!launchResult && <p className="launch-status">{!walletVerified ? "Connect and verify your wallet to create and launch." : !avatarReady ? "Generate your character’s artwork before launching." : !tokenReady ? "Enter a coin name and ticker to continue." : "Ready to review the wallet transaction."}</p>}
                {launchResult && <div className="launch-result"><b>{launchResult.status === "confirmed" ? "Launch confirmed" : "Launch submitted · awaiting confirmation"}</b><span>Mint: {launchResult.mint}</span><span>Tx: {launchResult.signature}</span><a href={`https://pump.fun/coin/${launchResult.mint}`} target="_blank" rel="noreferrer">Open token on Pump.fun <ExternalLink size={12}/></a><a href={`https://solscan.io/tx/${launchResult.signature}`} target="_blank" rel="noreferrer">View transaction <ExternalLink size={12}/></a>{launchResult.status === "confirmed" && <button className="primary-button" onClick={()=>{if(assigned)setSelectedId(assigned.id);go("studio");}}>Open character studio <ArrowUpRight size={15}/></button>}{launchResult.status === "confirmed" && (listingStatus === "listed" ? <button className="secondary-button" onClick={()=>openCoinProfile(launchResult.mint)}>View public coin profile <Compass size={15}/></button> : <button className="secondary-button" disabled={!coinDraftId || listingStatus==="checking"} onClick={()=>{if(coinDraftId)void publishListing(coinDraftId,launchResult.mint,launchResult.signature);}}>{listingStatus==="checking"?"Verifying public listing…":"Retry public listing"} <Compass size={15}/></button>)}</div>}
              </section>
            </div>
            <aside className="launch-side unified-launch-side">
              <div className="panel coin-preview unified-preview"><div className="eyebrow">LIVE PREVIEW</div>
                <div className="launch-portrait">{assigned?.avatarUrl ? <Avatar style={assigned.style} name={assigned.name} imageUrl={assigned.avatarUrl}/> : <div className="portrait-placeholder"><Sparkles size={28}/><span>{savingCharacter || avatarGeneratingId ? "Generating artwork…" : "Your character artwork"}</span></div>}</div>
                <h2>{coin.name || previewCharacter || "Your coin name"}</h2><div className="ticker-preview">${coin.ticker || "TICKER"}</div><p>{coin.description || "Your coin description"}</p>
                <div className="assigned-row"><span>CHARACTER</span><b>{previewCharacter || "Not set"}</b></div>
                <div className="assigned-row"><span>TYPE</span><b>{previewType || "Not set"}</b></div>
                <div className="assigned-row"><span>NETWORK</span><b>Solana</b></div>
              </div>
              <div className="panel checklist launch-checklist"><h3>Launch readiness</h3>{[
                {ready:walletVerified,label:"Wallet verified",pending:"Connect & verify wallet"},
                {ready:Boolean(assigned),label:"Character saved",pending:"Create your character"},
                {ready:Boolean(avatarReady),label:"Character artwork ready",pending:"Generate free artwork"},
                {ready:tokenReady,label:"Coin details ready",pending:"Fill in coin name and ticker"}
              ].map(item=><div key={item.label} className={item.ready ? "" : "pending-check"}>{item.ready ? <Check size={15}/> : <LockKeyhole size={15}/>} {item.ready ? item.label : item.pending}</div>)}</div>
              <button className="secondary-button full-button" onClick={()=>go("studio")}>Browse sample characters <ChevronRight size={15}/></button>
            </aside>
          </div>
        </>}
        {section === "economy" && <>
          <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> CREATOR REVENUE & COSTS</div><h1>Creator-funded <em>AI economy.</em></h1><p>AI usage is charged only to that creator's available balance. No platform subsidy.</p></div><div className="heading-chip"><ShieldCheck size={14}/> NO PLATFORM SUBSIDY</div></div>
          <div className="balance-grid"><div className="panel balance-card"><span>AVAILABLE CREATOR FUNDS</span><strong>{balanceLoading ? "…" : creatorBalance ? `${creatorBalance.available_usd.toFixed(4)}` : "—"}</strong><small>{creatorBalance ? "Cleared funds available for AI" : "Awaiting verified fee ingestion"}</small></div><div className="panel balance-card"><span>RESERVED FOR AI</span><strong>{balanceLoading ? "…" : creatorBalance ? `${creatorBalance.reserved_usd.toFixed(4)}` : "—"}</strong><small>Funds reserved for active AI jobs</small></div><div className="panel balance-card"><span>AI COSTS TO DATE</span><strong>{balanceLoading ? "…" : creatorBalance ? `${creatorBalance.lifetime_spent_usd.toFixed(4)}` : "—"}</strong><small>Settled AI usage to date</small></div></div>
          <div className="panel economy-panel"><div className="panel-heading"><div><h2>Creator-funded generation</h2><p>Hard limits protect each creator's own balance.</p></div><span className="draft-tag">BACKEND STATUS</span></div>
            <div className="rule-row"><div className="rule-icon"><Coins size={17}/></div><div><b>Creator fees are the primary funding source</b><p>Only fees actually received and attributed to this creator count as available funds.</p></div></div>
            <div className="rule-row"><div className="rule-icon"><LockKeyhole size={17}/></div><div><b>Reserve before generating</b><p>Each AI request reserves its maximum expected cost before calling the provider. Insufficient funds means no generation.</p></div></div>
            <div className="rule-row"><div className="rule-icon"><CircleDollarSign size={17}/></div><div><b>No creator subsidises another</b><p>Creator balances stay isolated. IDOLAB platform revenue is accounted for separately.</p></div></div>
          </div>
        </>}
      </div>
    </section>
  </main>;
}
