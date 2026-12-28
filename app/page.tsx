"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { Orbit, Sparkles, Coins, Wallet, Plus, ArrowUpRight, ChevronRight, UserRound, CircleDollarSign, ShieldCheck, LockKeyhole, Check, Menu, X, Radio, Mic2, Video, Heart, WandSparkles, Headphones, Clapperboard, Upload, ExternalLink } from "lucide-react";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { Keypair, VersionedTransaction } from "@solana/web3.js";

type Character = { id: string; name: string; archetype: string; bio: string; look: string; style: "mira" | "kairo" | "custom"; source?: "demo" | "database"; avatarUrl?: string; avatarPosition?: string; avatarPath?: string; avatarStatus?: "not_started" | "generating" | "complete" | "failed"; avatarAttempts?: number; };
type CoinDraft = { name: string; ticker: string; description: string; characterId: string | null; };
type DbCharacter = { id: string; name: string; archetype: string; bio: string; look: string | null; style: string | null; avatar_path: string | null; avatar_status: "not_started" | "generating" | "complete" | "failed"; avatar_attempts: number; };

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseAnonKey ? createBrowserClient(supabaseUrl, supabaseAnonKey) : null;

const starterCharacters: Character[] = [
  { id: "demo-mira", name: "Mira", archetype: "Late-night streamer", bio: "A midnight radio host who turns internet rabbit holes into conversations worth staying up for.", look: "Auburn bob, studio headphones, black tailoring and sharp coral light.", style: "mira", source: "demo", avatarUrl: "/characters/roster.webp", avatarPosition: "0% 0%" },
  { id: "demo-kairo", name: "Kairo", archetype: "Digital storyteller", bio: "A curious, quick-witted storyteller decoding culture, music and the noise of the timeline.", look: "Dark textured hair, technical outerwear and cool blue edge lighting.", style: "kairo", source: "demo", avatarUrl: "/characters/roster.webp", avatarPosition: "50% 0%" },
  { id: "demo-nyx", name: "Nyx", archetype: "Electronic music curator", bio: "A nocturnal selector discovering underground sounds, forgotten scenes and the next internet obsession.", look: "Violet-black layers, sharp silhouette and electric lilac rim light.", style: "mira", source: "demo", avatarUrl: "/characters/roster.webp", avatarPosition: "100% 0%" },
  { id: "demo-sol", name: "Sol", archetype: "Digital fashion icon", bio: "A bold style obsessive mixing streetwear, experimental design and playful commentary on online culture.", look: "Blonde bob, sculptural silver jewelry and minimal black fashion.", style: "kairo", source: "demo", avatarUrl: "/characters/roster.webp", avatarPosition: "0% 50%" },
  { id: "demo-ren", name: "Ren", archetype: "Gaming and esports host", bio: "A competitive but welcoming gaming personality covering clutch plays, new releases and community challenges.", look: "Messy dark hair, technical black layers and cold blue studio light.", style: "kairo", source: "demo", avatarUrl: "/characters/roster.webp", avatarPosition: "50% 50%" },
  { id: "demo-aya", name: "Aya", archetype: "Digital artist", bio: "A visual experimenter sharing surreal concepts, creative process and the strange beauty of the digital world.", look: "Loose rose-pink hair, translucent layers and soft magenta lighting.", style: "mira", source: "demo", avatarUrl: "/characters/roster.webp", avatarPosition: "100% 50%" },
  { id: "demo-vex", name: "Vex", archetype: "Culture commentator", bio: "A sharp, irreverent observer connecting memes, technology and the stories shaping the online zeitgeist.", look: "Dark curls, wire-frame glasses, monochrome tailoring and violet edge light.", style: "kairo", source: "demo", avatarUrl: "/characters/roster.webp", avatarPosition: "100% 100%" }
];

function Avatar({ style, name, compact = false, imageUrl, imagePosition }: { style: Character["style"]; name: string; compact?: boolean; imageUrl?: string; imagePosition?: string }) {
  const hasImage = Boolean(imageUrl);
  const sprite = imageUrl?.startsWith("/characters/") || false;
  return <div className={`vt-avatar ${style} ${compact ? "compact" : ""} ${hasImage ? "has-image" : ""}`} aria-label={`${name} character avatar`}>
    {imageUrl && <div className="avatar-generated-image" role="img" aria-label={`${name} character artwork`} style={{ backgroundImage: `url(${imageUrl})`, backgroundPosition: imagePosition || "center", backgroundSize: sprite ? "300% 300%" : "cover" }} />}
    <div className="avatar-halo" />
    <div className="avatar-body"><div className="hoodie-neck" /><div className="hoodie" /><div className="neck" /><div className="face"><i className="brow left" /><i className="brow right" /><i className="eye left" /><i className="eye right" /><i className="nose" /><i className="mouth" /><i className="blush left" /><i className="blush right" /></div><div className="hair-back" /><div className="hair-fringe" /><div className="headphone left" /><div className="headphone right" /><div className="headphone-band" /></div>
    <div className="avatar-spark spark-a">✦</div><div className="avatar-spark spark-b">✧</div>
    <span className="avatar-label">{name.toUpperCase()}</span>
  </div>;
}

export default function Home() {
  const [section, setSection] = useState("studio");
  const [characters, setCharacters] = useState<Character[]>(starterCharacters);
  const [selectedId, setSelectedId] = useState("demo-mira");
  const [name, setName] = useState("");
  const [archetype, setArchetype] = useState("Virtual creator");
  const [bio, setBio] = useState("");
  const [look, setLook] = useState("");
  const [coin, setCoin] = useState<CoinDraft>({ name: "", ticker: "", description: "", characterId: "demo-mira" });
  const [notice, setNotice] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [walletAuthBusy, setWalletAuthBusy] = useState(false);
  const [loadingCharacters, setLoadingCharacters] = useState(false);
  const [coinDraftId, setCoinDraftId] = useState<string | null>(null);
  const [savingCoinDraft, setSavingCoinDraft] = useState(false);
  const [savingCharacter, setSavingCharacter] = useState(false);
  const [avatarGeneratingId, setAvatarGeneratingId] = useState<string | null>(null);
  const [generationPrompt, setGenerationPrompt] = useState("Write a short, engaging social post introducing this character to their audience.");
  const [generatedContent, setGeneratedContent] = useState("");
  const [generating, setGenerating] = useState(false);
  const [creatorBalance, setCreatorBalance] = useState<{ available_usd: number; reserved_usd: number; lifetime_funded_usd: number; lifetime_spent_usd: number } | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [tokenImage, setTokenImage] = useState<File | null>(null);
  const [initialBuySol, setInitialBuySol] = useState("0.01");
  const [launching, setLaunching] = useState(false);
  const [launchResult, setLaunchResult] = useState<{ mint: string; signature: string } | null>(null);
  const wallet = useWallet();
  const { publicKey, signTransaction } = wallet;
  const { connection } = useConnection();
  const selected = characters.find(c => c.id === selectedId) || characters[0];
  const ownedCharacters = characters.filter(c => c.source === "database");
  const assigned = ownedCharacters.find(c => c.id === coin.characterId);
  const nav = [
    { id: "studio", label: "Character studio", icon: UserRound },
    { id: "launch", label: "Token launch", icon: Coins },
    { id: "economy", label: "Character economy", icon: CircleDollarSign }
  ];

  const loadCharacters = async () => {
    if (!supabase) return;
    setLoadingCharacters(true);
    let saved: Character[] = [];
    const { data, error } = await supabase.from("characters").select("id,name,archetype,bio,look,style,avatar_path,avatar_status,avatar_attempts").eq("user_id", userId).order("created_at", { ascending: false });
    if (error) {
      setNotice(`Could not load saved characters: ${error.message}`);
    } else {
      saved = (data as DbCharacter[]).map(row => ({
        id: row.id, name: row.name, archetype: row.archetype, bio: row.bio,
        look: row.look || "", style: row.style === "mira" || row.style === "kairo" ? row.style : "custom", source: "database",
        avatarUrl: row.avatar_path ? supabase.storage.from("token-assets").getPublicUrl(row.avatar_path).data.publicUrl : undefined,
        avatarPath: row.avatar_path || undefined,
        avatarStatus: row.avatar_status || "not_started", avatarAttempts: row.avatar_attempts || 0,
      }));
      setCharacters([...starterCharacters, ...saved]);
      setSelectedId(saved[0]?.id || "demo-mira");
      setCoin(prev => ({ ...prev, characterId: saved.some(c => c.id === prev.characterId) ? prev.characterId : (saved[0]?.id || null) }));
    }
    const { data: latestDraft } = await supabase.from("coin_drafts").select("id,name,ticker,description,character_id").order("updated_at", { ascending: false }).limit(1).maybeSingle();
    if (latestDraft) {
      setCoinDraftId(latestDraft.id);
      setCoin({ name: latestDraft.name, ticker: latestDraft.ticker, description: latestDraft.description, characterId: saved.some(c => c.id === latestDraft.character_id) ? latestDraft.character_id : null });
    }
    setLoadingCharacters(false);
  };

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setUserId(data.session?.user.id || null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setUserId(session?.user.id || null);
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);

  // A wallet connection quietly establishes a wallet-owned Supabase session.
  // This signed proof is what lets the database securely associate personas with the wallet.
  useEffect(() => {
    if (!supabase || !wallet.connected || !wallet.publicKey) return;
    let active = true;
    setWalletAuthBusy(true);
    const connectWalletIdentity = async () => {
      const { data, error } = await supabase.auth.signInWithWeb3({
        chain: "solana",
        statement: "Verify this Solana wallet for IDOLAB persona and coin ownership. This message does not authorize a transaction.",
        wallet: wallet as any,
      });
      if (!active) return;
      setWalletAuthBusy(false);
      if (error) {
        setNotice(`Wallet verification failed: ${error.message}`);
        return;
      }
      setUserId(data.user?.id || null);
    };
    void connectWalletIdentity();
    return () => { active = false; };
  }, [wallet.connected, wallet.publicKey?.toBase58()]);

  useEffect(() => {
    if (publicKey && userId) {
      void loadCharacters();
    } else if (!publicKey) {
      setCharacters(starterCharacters);
      setSelectedId("demo-mira");
      setCoin(prev => ({ ...prev, characterId: "demo-mira" }));
      setCoinDraftId(null);
      setCreatorBalance(null);
    }
  }, [publicKey?.toBase58(), userId]);

  const generateInitialAvatar = async (characterId: string) => {
    if (!supabase) return false;
    setAvatarGeneratingId(characterId);
    setNotice("Generating the free initial character artwork…");
    const { data, error } = await supabase.functions.invoke("generate-initial-avatar", { body: { character_id: characterId } });
    setAvatarGeneratingId(null);
    if (error || data?.error) {
      const { data: current } = await supabase.from("characters").select("avatar_status,avatar_attempts,avatar_path").eq("id", characterId).single();
      setCharacters(prev => prev.map(c => c.id === characterId ? {
        ...c,
        avatarStatus: current?.avatar_status || data?.status || "failed",
        avatarAttempts: current?.avatar_attempts ?? c.avatarAttempts ?? 0,
        avatarUrl: current?.avatar_path ? supabase.storage.from("token-assets").getPublicUrl(current.avatar_path).data.publicUrl : c.avatarUrl,
        avatarPath: current?.avatar_path || c.avatarPath,
      } : c));
      setNotice(data?.message || error?.message || "Avatar generation failed. Your character is saved; retry is available if a free attempt remains.");
      return false;
    }
    const avatarUrl = data.avatar_url || (data.avatar_path ? supabase.storage.from("token-assets").getPublicUrl(data.avatar_path).data.publicUrl : undefined);
    setCharacters(prev => prev.map(c => c.id === characterId ? {
      ...c, avatarUrl, avatarPath: data.avatar_path || c.avatarPath, avatarStatus: "complete", avatarAttempts: data.attempts_used ?? c.avatarAttempts ?? 1,
    } : c));
    setNotice("Character artwork generated and saved. IDOLAB covered your first avatar.");
    return true;
  };

  const saveCharacter = async () => {
    if (!name.trim() || !bio.trim()) { setNotice("Add a character name and personality before saving."); return; }
    if (!publicKey) { setNotice("Connect your Solana wallet to save this persona."); return; }
    if (supabase && !userId) { setNotice(walletAuthBusy ? "Verifying your wallet…" : "Connect your wallet to continue."); return; }
    const values = { name: name.trim(), archetype, bio: bio.trim(), look: look.trim(), style: "custom" };
    if (supabase) {
      setSavingCharacter(true);
      const { data, error } = await supabase.from("characters").insert({ ...values, user_id: userId }).select("id,name,archetype,bio,look,style,avatar_path,avatar_status,avatar_attempts").single();
      if (error) { setSavingCharacter(false); setNotice(`Character wasn't saved: ${error.message}`); return; }
      const row = data as DbCharacter;
      const item: Character = { id: row.id, name: row.name, archetype: row.archetype, bio: row.bio, look: row.look || "", style: "custom", source: "database", avatarStatus: row.avatar_status, avatarAttempts: row.avatar_attempts };
      setCharacters(prev => [...prev, item]);
      setSelectedId(item.id);
      setCoin(prev => ({ ...prev, characterId: item.id }));
      await generateInitialAvatar(item.id);
      setSavingCharacter(false);
    } else {
      const item: Character = { id: `local-${Date.now()}`, ...values, style: "custom", source: "demo" };
      setCharacters(prev => [...prev, item]);
      setSelectedId(item.id);
      setCoin(prev => ({ ...prev, characterId: item.id }));
      setNotice("Preview profile added for this session only. Configure Supabase to save it permanently.");
    }
    setName(""); setBio(""); setLook("");
  };

  const loadCreatorBalance = async () => {
    if (!supabase || !userId) { setCreatorBalance(null); return; }
    setBalanceLoading(true);
    const { data, error } = await supabase.functions.invoke("creator-balance", { method: "GET" });
    setBalanceLoading(false);
    if (error || data?.error) { setNotice(`Could not load creator balance: ${error?.message || data?.error}`); return; }
    setCreatorBalance(data);
  };

  const generateContent = async () => {
    if (!supabase || !userId) { setNotice("Connect your Solana wallet first. Content generation uses the wallet owner’s character balance."); return; }
    if (!selected || selected.source !== "database") { setNotice("Save this character to your account before generating content."); return; }
    if (!generationPrompt.trim()) { setNotice("Enter a content brief first."); return; }
    setGenerating(true); setGeneratedContent(""); setNotice("");
    const { data, error } = await supabase.functions.invoke("generate-content", {
      body: { prompt: generationPrompt.trim(), character_id: selected.id, job_type: "text" },
      headers: { "Idempotency-Key": crypto.randomUUID() },
    });
    setGenerating(false);
    if (error) { setNotice(`Generation unavailable: ${error.message}. Check creator funding and AI provider configuration.`); return; }
    if (data?.error) { setNotice(data.message || data.error); return; }
    setGeneratedContent(data.output || "");
    setNotice(`Content generated. Creator account charged $ ${Number(data.charged_usd || 0).toFixed(6)}.`);
  };

  const launchToken = async () => {
    if (!publicKey) { setNotice("Connect your Solana wallet to launch this coin."); return; }
    if (!supabase || !userId) { setNotice(walletAuthBusy ? "Verifying your wallet…" : "Wallet verification is required before launch."); return; }
    if (!publicKey || !signTransaction) { setNotice("Connect your Phantom wallet first. Your wallet will sign and pay for the launch."); return; }
    if (!coin.name.trim() || !/^[A-Z0-9]{1,10}$/.test(coin.ticker.trim().toUpperCase())) { setNotice("Enter a token name and a ticker of 1–10 letters or numbers."); return; }
    if (!assigned || assigned.source !== "database") {
      setNotice("Save this persona under your connected wallet first. IDOLAB will then link the coin to that saved persona.");
      return;
    }
    const ownershipCheck = await supabase.from("characters").select("id").eq("id", assigned.id).eq("user_id", userId).single();
    if (ownershipCheck.error || !ownershipCheck.data) { setNotice("That character is not owned by the connected wallet. Choose one of your own saved characters."); return; }
    if (!tokenImage && !assigned.avatarPath) { setNotice("Generate this character’s free avatar or upload a token image first."); return; }
    const buyAmount = Number(initialBuySol);
    if (!Number.isFinite(buyAmount) || buyAmount < 0.0001 || buyAmount > 10) { setNotice("Initial buy must be between 0.0001 and 10 SOL."); return; }

    setLaunching(true); setNotice(""); setLaunchResult(null);
    const mintKeypair = Keypair.generate();
    const mint = mintKeypair.publicKey.toBase58();
    let draftId: string | null = null;
    let submittedSignature: string | null = null;
    const extension = tokenImage?.type === "image/png" ? "png" : tokenImage?.type === "image/webp" ? "webp" : "jpg";
    const imagePath = tokenImage ? `${userId}/${mint}.${extension}` : assigned.avatarPath!;
    try {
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
        throw new Error(pinned.data?.message || pinned.data?.error || pinned.error?.message || "Could not pin token metadata to IPFS. Configure PINATA_JWT.");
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
        ? await supabase.from("coin_drafts").update(draftPayload).eq("id", coinDraftId).eq("user_id", userId).select("id").single()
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
      transaction.sign([mintKeypair]);
      const signedTransaction = await signTransaction(transaction);
      const signature = await connection.sendRawTransaction(signedTransaction.serialize(), {
        skipPreflight: false,
        maxRetries: 3,
        preflightCommitment: "confirmed",
      });
      submittedSignature = signature;
      setLaunchResult({ mint, signature });
      await supabase.from("coin_drafts").update({
        status: "submitted",
        token_mint: mint,
        tx_signature: signature,
        metadata_uri: metadataUri,
        updated_at: new Date().toISOString(),
      }).eq("id", draftId).eq("user_id", userId);

      const confirmation = await connection.confirmTransaction(signature, "confirmed");
      if (confirmation.value.err) {
        setNotice(`Transaction submitted but not confirmed. Check the signature before retrying: ${signature}`);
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
      if (saved.error) {
        setNotice(`Token confirmed, but the launch receipt could not be saved: ${saved.error.message}`);
      } else {
        setNotice("Token launch confirmed on Solana. Your connected wallet paid the transaction.");
      }
    } catch (error) {
      if (draftId && !submittedSignature) {
        await supabase.from("coin_drafts").update({ status: "draft", updated_at: new Date().toISOString() }).eq("id", draftId).eq("user_id", userId);
      }
      setNotice(submittedSignature
        ? `Transaction submitted; confirmation is still pending. Check Solscan: ${submittedSignature}`
        : error instanceof Error ? error.message : "Token launch failed. No success was recorded.");
    } finally {
      setLaunching(false);
    }
  };

  const saveCoinDraft = async () => {
    if (!coin.name.trim() || !coin.ticker.trim()) { setNotice("Add a token name and ticker first."); return; }
    if (!assigned || assigned.source !== "database") { setNotice("Choose one of the characters you created with this connected wallet before saving the coin draft."); return; }
    if (!publicKey) { setNotice("Connect your Solana wallet to save this launch draft."); return; }
    if (!supabase || !userId) { setNotice(walletAuthBusy ? "Verifying your wallet…" : "Wallet verification is required to save this draft."); return; }
    setSavingCoinDraft(true);
    const payload = {
      user_id: userId,
      character_id: assigned?.source === "database" ? assigned.id : null,
      name: coin.name.trim(),
      ticker: coin.ticker.trim().toUpperCase(),
      description: coin.description.trim(),
    };
    const result = coinDraftId
      ? await supabase.from("coin_drafts").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", coinDraftId).select("id").single()
      : await supabase.from("coin_drafts").insert(payload).select("id").single();
    setSavingCoinDraft(false);
    if (result.error) { setNotice(`Could not save launch draft: ${result.error.message}`); return; }
    setCoinDraftId(result.data.id);
    setNotice(`Launch draft saved to your account. No token transaction has been sent.`);
  };
  const go = (id: string) => { setSection(id); setNotice(""); setMobileOpen(false); if (id === "economy") void loadCreatorBalance(); };

  return <main className="app-shell">
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <a className="brand" href="#" onClick={() => go("studio")}><span className="brand-mark"><Orbit size={19}/></span><span>IDO<span className="brand-accent">LAB</span></span><span className="brand-live">BETA</span></a>
      <div className="workspace-label">CHARACTER SPACE</div>
      <nav className="side-nav">{nav.map(item => <button key={item.id} className={section === item.id ? "side-link active" : "side-link"} onClick={() => go(item.id)}><item.icon size={17}/>{item.label}{section === item.id && <span className="active-dot"/>}</button>)}</nav>
      <div className="sidebar-feature"><div className="feature-icon"><WandSparkles size={16}/></div><b>Your character. Your coin.</b><p>Build a virtual character identity and connect it to a Solana launch.</p><span className="feature-tag"><Radio size={11}/> CHARACTER-FIRST</span></div>
      <div className="sidebar-bottom"><div className="funding-card"><div className="funding-icon"><LockKeyhole size={16}/></div><b>Character-funded AI</b><p>Generation only runs against this character’s available balance.</p><span className="status-pill"><span/> Billing integration pending</span></div><div className="profile-row"><div className="profile-avatar">I</div><div><b>{publicKey?.toBase58() || "Public workspace"}</b><small>{publicKey ? (walletAuthBusy ? "Verifying wallet…" : userId ? "Character wallet connected" : "Wallet connected") : "Connect wallet to create"}</small></div></div></div>
    </aside>

    <section className="main-panel">
      <header className="topbar"><button className="mobile-menu" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X/> : <Menu/>}</button><div className="breadcrumb">Character space <ChevronRight size={14}/><b>{nav.find(n => n.id === section)?.label}</b></div><div className="top-actions">
        <span className="network-tag"><span/> SOLANA</span>
        <WalletMultiButton className="wallet-button" />
      </div></header>

      <div className="content">
        {notice && <div className="notice"><Check size={16}/><span>{notice}</span><button onClick={() => setNotice("")}>×</button></div>}
        {section === "studio" && <>
          <div className="page-heading studio-hero"><div className="studio-hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> IDOLAB / CHARACTER STUDIO</div><h1>Make them <em>impossible to ignore.</em></h1><p>Build a digital personality, shape its voice and turn its audience into an on-chain community.</p><div className="hero-proof"><span><i/> PERSONA BUILDER</span><span>01 — 03 / STUDIO</span></div></div><div className="studio-hero-aside"><div className="hero-aside-label">THE CHARACTER ECONOMY</div><strong>Character first.<br/><em>Token when ready.</em></strong><span>One workspace for identity, content and launch.</span><div className="hero-orbit"><b>i</b><i/><i/><i/></div></div></div>
          <div className="studio-layout">
            <div className="panel character-list-panel"><div className="panel-heading"><div><h2>Your characters</h2><p>{loadingCharacters ? "Loading your saved cast…" : `${characters.length} profiles · demo personas included`}</p></div><span className="count-badge">{characters.length} <small>CAST</small></span></div>
              <div className="character-list">{characters.map(c=><button key={c.id} className={selectedId === c.id ? "character-row chosen" : "character-row"} onClick={() => setSelectedId(c.id)}><Avatar style={c.style} name={c.name} compact imageUrl={c.avatarUrl} imagePosition={c.avatarPosition}/><div className="character-info"><b>{c.name}</b><small>{c.archetype}{c.source === "database" ? " · SAVED" : " · SAMPLE"}</small></div><ChevronRight size={16}/></button>)}</div>
              <div className="panel-footnote"><ShieldCheck size={14}/> {supabase ? "Your personas are linked to your connected Solana wallet." : "Connect Supabase to save and sync characters across devices."}</div>
            </div>
            <div className="panel character-detail"><div className="detail-top"><div><div className="eyebrow">VIRTUAL TALENT PROFILE</div><h2>{selected?.name || "Select a character"}</h2></div><span className="draft-tag"><span/> {selected?.source === "database" ? "SAVED PROFILE" : "SAMPLE CONCEPT"}</span></div>
              <div className="character-stage"><div className="stage-topline"><span><Radio size={12}/> CHARACTER PREVIEW</span><span>PERSONA PREVIEW</span></div><Avatar style={selected?.style || "custom"} name={selected?.name || "IDOL"} imageUrl={selected?.avatarUrl} imagePosition={selected?.avatarPosition}/><div className="stage-bottom"><div><span>PERSONA TYPE</span><b>{selected?.archetype}</b></div><div className="stage-controls"><span><Mic2 size={14}/></span><span><Headphones size={14}/></span><span><Heart size={14}/></span></div></div></div>
              <div className="profile-copy"><label>PERSONALITY</label><p>{selected?.bio}</p><label>VISUAL DESIGN</label><p>{selected?.look || "Custom avatar concept. Add a visual direction to define the look."}</p></div>
              <div className="detail-actions">{selected?.source === "database" && selected.avatarStatus !== "complete" && <button className="quiet-button" disabled={avatarGeneratingId === selected.id || (selected.avatarStatus === "failed" && (selected.avatarAttempts || 0) >= 2)} onClick={() => void generateInitialAvatar(selected.id)}><WandSparkles size={15}/> {avatarGeneratingId === selected.id || selected.avatarStatus === "generating" ? "Generating avatar…" : selected.avatarStatus === "failed" ? "Retry free avatar" : "Generate free avatar"}</button>}<button className="secondary-button" disabled={selected?.source !== "database"} onClick={() => {if(selected?.source === "database"){setCoin(p=>({...p,characterId:selected.id}));go("launch");}}}>{selected?.source === "database" ? "Use for my coin" : "Save character to use for a coin"} <ArrowUpRight size={15}/></button><button className="quiet-button" onClick={() => setNotice("Your initial avatar is covered by IDOLAB. Additional artwork variations and content generation use this character’s available balance.")}><WandSparkles size={15}/> Generate assets <LockKeyhole size={13}/></button></div>
              <div className="generation-panel">
                <div className="eyebrow">CHARACTER CONTENT</div>
                <h3>Generate a post</h3>
                <p>Text generation reserves this character's available balance before calling the AI provider.</p>
                <textarea value={generationPrompt} onChange={e=>setGenerationPrompt(e.target.value)} placeholder="Describe the post you want..."/>
                <button className="primary-button" onClick={generateContent} disabled={generating || selected?.source !== "database" || !userId || walletAuthBusy}>
                  {generating ? "Generating…" : "Generate content"} <WandSparkles size={15}/>
                </button>
                {generatedContent && <div className="generated-output"><label>GENERATED CONTENT</label><p>{generatedContent}</p><button className="quiet-button" onClick={() => { void navigator.clipboard.writeText(generatedContent); setNotice("Generated content copied."); }}>Copy content</button></div>}
                {selected?.source !== "database" && <small>Save this persona under your connected wallet to enable generation.</small>}
              </div>
            </div>
          </div>
          <div className="panel create-panel"><div className="panel-heading"><div><div className="eyebrow">CASTING CALL</div><h2>Create a character</h2><p>Set the identity, niche, personality and visual direction.</p></div><div className="create-icon"><Plus size={18}/></div></div>
            <div className="form-grid"><div className="field"><label>STAGE NAME</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. NOVA"/></div><div className="field"><label>CHARACTER TYPE</label><select value={archetype} onChange={e=>setArchetype(e.target.value)}><option>Streamer</option><option>Digital host</option><option>Music creator</option><option>Digital artist</option><option>Gaming creator</option><option>Community personality</option></select></div><div className="field full"><label>PERSONALITY / CHANNEL BIO</label><textarea value={bio} onChange={e=>setBio(e.target.value)} placeholder="What's their vibe? What do they stream, talk about or create? What makes viewers come back?"/></div><div className="field full"><label>APPEARANCE / SIGNATURE STYLE</label><input value={look} onChange={e=>setLook(e.target.value)} placeholder="Hair, outfit, accessories, palette, visual references..."/></div></div>
            <div className="form-footer"><span>{supabase ? "Connect your wallet to save this persona permanently." : "Connect your wallet to save and link this persona."}</span><button className="primary-button" onClick={saveCharacter} disabled={savingCharacter || walletAuthBusy || !userId}>{savingCharacter ? "Saving & creating artwork…" : "Save & create free avatar"} <ArrowUpRight size={15}/></button></div>
          </div>
          <div className="workflow-strip"><div><Clapperboard size={17}/><span><b>Character</b><small>Define the persona</small></span></div><ChevronRight size={15}/><div><Video size={17}/><span><b>Content</b><small>Generate character content</small></span></div><ChevronRight size={15}/><div><Coins size={17}/><span><b>Coin</b><small>Launch on Solana</small></span></div></div>
        </>}
        {section === "launch" && <>
          <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> SOLANA TOKEN WORKFLOW</div><h1>Launch a coin for <em>your character.</em></h1><p>Set the token identity, review the launch details and sign with your Solana wallet.</p></div><div className="heading-chip"><Coins size={14}/> SOLANA · PUMP.FUN</div></div>
          <div className="launch-layout"><div className="panel launch-form"><div className="panel-heading"><div><h2>Token identity</h2><p>Prepare the coin's public-facing details.</p></div><span className="step-label">SETUP 01 / 02</span></div>
            <div className="field"><label>TOKEN NAME</label><input value={coin.name} onChange={e=>setCoin(p=>({...p,name:e.target.value}))} placeholder="e.g. MIRA"/></div>
            <div className="field"><label>TICKER</label><input maxLength={10} value={coin.ticker} onChange={e=>setCoin(p=>({...p,ticker:e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"")}))} placeholder="e.g. MIRA"/></div>
            <div className="field"><label>DESCRIPTION</label><textarea value={coin.description} onChange={e=>setCoin(p=>({...p,description:e.target.value}))} placeholder="Describe the coin and your character's world..."/></div>
            <div className="field"><label>YOUR CHARACTER FOR THIS COIN</label><select value={coin.characterId ?? ""} onChange={e=>setCoin(p=>({...p,characterId:e.target.value || null}))}><option value="">Choose one of your characters</option>{ownedCharacters.map(c=><option key={c.id} value={c.id}>{c.name} — {c.archetype}</option>)}</select><small>Only characters created and saved by this connected wallet can be attached to its coin. Other wallets’ characters and demo concepts cannot be selected.</small>{ownedCharacters.length === 0 && <button type="button" className="secondary-button full-button" onClick={()=>go("studio")}>Create and save your first character</button>}</div>
            <div className="field"><label>TOKEN IMAGE</label><label className="upload-field"><Upload size={16}/><span>{tokenImage ? tokenImage.name : assigned?.avatarPath ? "Using generated character avatar · upload to replace" : "Generate a character avatar or upload PNG, JPG or WebP (max 5 MB)"}</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setTokenImage(e.target.files?.[0] || null)}/></label></div>
            <div className="field"><label>INITIAL BUY (SOL)</label><input type="number" min="0.0001" max="10" step="0.001" value={initialBuySol} onChange={e=>setInitialBuySol(e.target.value)}/><small>Paid directly by the connected wallet. Review the amount in Phantom before signing.</small></div>
            <div className="launch-warning"><Wallet size={17}/><div><b>Wallet-signed mainnet launch</b><p>IDOLAB pins the image and metadata to IPFS, requests a PumpPortal local transaction, then your connected wallet signs and pays. Pump.fun, network and any applicable trading fees are separate.</p></div></div>
            <button className="secondary-button full-button" onClick={saveCoinDraft} disabled={savingCoinDraft}>{savingCoinDraft ? "Saving…" : "Save launch draft"} <ArrowUpRight size={15}/></button>
            <button className="primary-button full-button launch-button" onClick={launchToken} disabled={launching || walletAuthBusy || !userId || !publicKey || (!tokenImage && !assigned?.avatarPath)}>{launching ? "Waiting for wallet / network…" : "Launch token on Pump.fun"} <ArrowUpRight size={15}/></button>
            {launchResult && <div className="launch-result"><b>Launch confirmed</b><span>Mint: {launchResult.mint}</span><span>Tx: {launchResult.signature}</span><a href={`https://pump.fun/coin/${launchResult.mint}`} target="_blank" rel="noreferrer">Open token on Pump.fun <ExternalLink size={12}/></a><a href={`https://solscan.io/tx/${launchResult.signature}`} target="_blank" rel="noreferrer">View transaction <ExternalLink size={12}/></a></div>}</div>
            <div className="launch-side"><div className="panel coin-preview"><div className="eyebrow">TOKEN PREVIEW</div><div className="coin-avatar">{assigned ? <Avatar style={assigned.style} name={assigned.name} compact imageUrl={assigned.avatarUrl} imagePosition={assigned.avatarPosition}/> : <Sparkles/>}</div><h2>{coin.name || "Your token name"}</h2><div className="ticker-preview">${coin.ticker || "TICKER"}</div><p>{coin.description || "Your token description will appear here."}</p><div className="assigned-row"><span>CHARACTER</span><b>{assigned?.name || "Not assigned"}</b></div><div className="assigned-row"><span>NETWORK</span><b>Solana</b></div></div>
            <div className="panel checklist"><h3>Launch readiness</h3><div><Check size={15}/> Character selected</div><div><Check size={15}/> Token identity prepared</div><div className={publicKey ? "" : "pending-check"}>{publicKey ? <Check size={15}/> : <LockKeyhole size={15}/>} {publicKey ? "Wallet connected" : "Connect wallet"}</div><div><Check size={15}/> PumpPortal local launch flow ready</div><div className="pending-check"><LockKeyhole size={15}/> Creator-fee routing verification</div></div></div></div>
        </>}
        {section === "economy" && <>
          <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> CREATOR REVENUE & COSTS</div><h1>Creator-funded <em>AI economy.</em></h1><p>AI usage is charged only to that creator's available balance. No platform subsidy.</p></div><div className="heading-chip"><ShieldCheck size={14}/> NO PLATFORM SUBSIDY</div></div>
          <div className="balance-grid"><div className="panel balance-card"><span>AVAILABLE CREATOR FUNDS</span><strong>{balanceLoading ? "…" : creatorBalance ? `${creatorBalance.available_usd.toFixed(4)}` : "—"}</strong><small>{creatorBalance ? "Cleared funds available for AI" : "Awaiting verified fee ingestion"}</small></div><div className="panel balance-card"><span>RESERVED FOR AI</span><strong>{balanceLoading ? "…" : creatorBalance ? `${creatorBalance.reserved_usd.toFixed(4)}` : "—"}</strong><small>Funds reserved for active AI jobs</small></div><div className="panel balance-card"><span>AI COSTS TO DATE</span><strong>{balanceLoading ? "…" : creatorBalance ? `${creatorBalance.lifetime_spent_usd.toFixed(4)}` : "—"}</strong><small>Settled AI usage to date</small></div></div>
          <div className="panel economy-panel"><div className="panel-heading"><div><h2>Creator-funded generation</h2><p>Hard limits protect each creator's own balance.</p></div><span className="draft-tag">BACKEND STATUS</span></div>
            <div className="rule-row"><div className="rule-icon"><Coins size={17}/></div><div><b>Creator fees are the primary funding source</b><p>Only fees actually received and attributed to this creator count as available funds.</p></div></div>
            <div className="rule-row"><div className="rule-icon"><LockKeyhole size={17}/></div><div><b>Reserve before generating</b><p>Each AI request reserves its maximum expected cost before calling the provider. Insufficient funds means no generation.</p></div></div>
            <div className="rule-row"><div className="rule-icon"><CircleDollarSign size={17}/></div><div><b>No creator subsidises another</b><p>Creator balances stay isolated. IDOLAB platform revenue is accounted for separately.</p></div></div>
            <div className="integration-note"><b>Integration status: not live</b><p>The private ledger, atomic budget reservation, usage settlement and balance display are implemented. Verified Pump.fun fee ingestion and provider secrets still need configuration before real generation can be funded.</p></div>
          </div>
        </>}
      </div>
    </section>
  </main>;
}
