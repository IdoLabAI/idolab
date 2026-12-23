"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { Orbit, Sparkles, Coins, Wallet, Plus, ArrowUpRight, ChevronRight, UserRound, CircleDollarSign, ShieldCheck, LockKeyhole, Check, Menu, X, Radio, Mic2, Video, Heart, WandSparkles, Headphones, Clapperboard, LogOut, Cloud, CloudOff } from "lucide-react";

type Character = { id: string; name: string; archetype: string; bio: string; look: string; style: "mira" | "kairo" | "custom"; source?: "demo" | "database"; };
type CoinDraft = { name: string; ticker: string; description: string; characterId: string | null; };
type DbCharacter = { id: string; name: string; archetype: string; bio: string; look: string | null; style: string | null; };

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseAnonKey ? createBrowserClient(supabaseUrl, supabaseAnonKey) : null;

const starterCharacters: Character[] = [
  { id: "demo-mira", name: "Mira", archetype: "Late-night streamer", bio: "A midnight radio host who turns internet rabbit holes into conversations worth staying up for.", look: "Auburn layered hair, studio headphones, soft streetwear and warm coral accents.", style: "mira", source: "demo" },
  { id: "demo-kairo", name: "Kairo", archetype: "Digital storyteller", bio: "A curious, quick-witted storyteller decoding culture, music and the noise of the timeline.", look: "Dark textured hair, slate-blue headphones, modern utility streetwear.", style: "kairo", source: "demo" }
];

function Avatar({ style, name, compact = false }: { style: Character["style"]; name: string; compact?: boolean }) {
  return <div className={`vt-avatar ${style} ${compact ? "compact" : ""}`} aria-label={`${name} VTuber avatar`}>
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
  const [archetype, setArchetype] = useState("VTuber streamer");
  const [bio, setBio] = useState("");
  const [look, setLook] = useState("");
  const [coin, setCoin] = useState<CoinDraft>({ name: "", ticker: "", description: "", characterId: "demo-mira" });
  const [notice, setNotice] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [loadingCharacters, setLoadingCharacters] = useState(false);
  const [coinDraftId, setCoinDraftId] = useState<string | null>(null);
  const [savingCoinDraft, setSavingCoinDraft] = useState(false);\n  const [generationPrompt, setGenerationPrompt] = useState("Write a short, engaging social post introducing this virtual creator to their audience.");\n  const [generatedContent, setGeneratedContent] = useState("");\n  const [generating, setGenerating] = useState(false);\n  const [creatorBalance, setCreatorBalance] = useState<{ available_usd: number; reserved_usd: number; lifetime_funded_usd: number; lifetime_spent_usd: number } | null>(null);\n  const [balanceLoading, setBalanceLoading] = useState(false);
  const selected = characters.find(c => c.id === selectedId) || characters[0];
  const assigned = characters.find(c => c.id === coin.characterId);
  const nav = [
    { id: "studio", label: "VTuber studio", icon: UserRound },
    { id: "launch", label: "Token launch", icon: Coins },
    { id: "economy", label: "Creator economy", icon: CircleDollarSign }
  ];

  const loadCharacters = async () => {
    if (!supabase) return;
    setLoadingCharacters(true);
    const { data, error } = await supabase.from("characters").select("id,name,archetype,bio,look,style").order("created_at", { ascending: false });
    if (error) {
      setNotice(`Could not load saved characters: ${error.message}`);
    } else {
      const saved: Character[] = (data as DbCharacter[]).map(row => ({
        id: row.id, name: row.name, archetype: row.archetype, bio: row.bio,
        look: row.look || "", style: row.style === "mira" || row.style === "kairo" ? row.style : "custom", source: "database"
      }));
      setCharacters([...starterCharacters, ...saved]);
      if (saved.length) {
        setSelectedId(saved[0].id);
        setCoin(prev => ({ ...prev, characterId: saved[0].id }));
      }
    }
    const { data: latestDraft } = await supabase.from("coin_drafts").select("id,name,ticker,description,character_id").order("updated_at", { ascending: false }).limit(1).maybeSingle();
    if (latestDraft) {
      setCoinDraftId(latestDraft.id);
      setCoin({ name: latestDraft.name, ticker: latestDraft.ticker, description: latestDraft.description, characterId: latestDraft.character_id });
    }
    setLoadingCharacters(false);
  };

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setUserEmail(data.session?.user.email || null);
      setUserId(data.session?.user.id || null);
      if (data.session?.user) void loadCharacters();
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUserEmail(session?.user.email || null);
      setUserId(session?.user.id || null);
      if (session?.user) {
        window.setTimeout(() => { if (mounted) void loadCharacters(); }, 0);
      } else {
        setCharacters(starterCharacters);
        setSelectedId("demo-mira");
        setCoin(prev => ({ ...prev, characterId: "demo-mira" }));
        setCoinDraftId(null);
      }
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);

  const signIn = async () => {
    if (!supabase) { setNotice("Database isn't configured yet. Add the Supabase URL and anon key to the hosting environment first."); return; }
    if (!email.trim()) { setNotice("Enter your email address to receive a secure sign-in link."); return; }
    setAuthBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
    setAuthBusy(false);
    setNotice(error ? `Sign-in failed: ${error.message}` : "Check your email for the secure IDOLAB sign-in link. Your saved characters will load after sign-in.");
  };

  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    setNotice(error ? `Sign-out failed: ${error.message}` : "Signed out.");
  };

  const saveCharacter = async () => {
    if (!name.trim() || !bio.trim()) { setNotice("Add a character name and personality before saving."); return; }
    if (supabase && (!userEmail || !userId)) { setNotice("Sign in with your email first. Saved characters belong to your account."); return; }
    const values = { name: name.trim(), archetype, bio: bio.trim(), look: look.trim(), style: "custom" };
    if (supabase) {
      const { data, error } = await supabase.from("characters").insert({ ...values, user_id: userId }).select("id,name,archetype,bio,look,style").single();
      if (error) { setNotice(`Character wasn't saved: ${error.message}`); return; }
      const row = data as DbCharacter;
      const item: Character = { id: row.id, name: row.name, archetype: row.archetype, bio: row.bio, look: row.look || "", style: "custom", source: "database" };
      setCharacters(prev => [...prev, item]);
      setSelectedId(item.id);
      setCoin(prev => ({ ...prev, characterId: item.id }));
      setNotice("VTuber persona saved to your IDOLAB account.");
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
    if (!supabase || !userId) { setNotice("Sign in before generating content."); return; }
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

  const saveCoinDraft = async () => {
    if (!coin.name.trim() || !coin.ticker.trim()) { setNotice("Add a token name and ticker first."); return; }
    if (!supabase || !userId) { setNotice("Sign in before saving a launch draft. Drafts are stored privately in your account."); return; }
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
      <div className="workspace-label">CREATOR SPACE</div>
      <nav className="side-nav">{nav.map(item => <button key={item.id} className={section === item.id ? "side-link active" : "side-link"} onClick={() => go(item.id)}><item.icon size={17}/>{item.label}{section === item.id && <span className="active-dot"/>}</button>)}</nav>
      <div className="sidebar-feature"><div className="feature-icon"><WandSparkles size={16}/></div><b>Your character. Your coin.</b><p>Build a virtual creator identity and connect it to a Solana launch.</p><span className="feature-tag"><Radio size={11}/> CREATOR-FIRST</span></div>
      <div className="sidebar-bottom"><div className="funding-card"><div className="funding-icon"><LockKeyhole size={16}/></div><b>Creator-funded AI</b><p>Generation only runs against that creator’s cleared fee balance.</p><span className="status-pill"><span/> Billing integration pending</span></div><div className="profile-row"><div className="profile-avatar">I</div><div><b>{userEmail || "IDOLAB workspace"}</b><small>{userEmail ? "Signed-in creator" : "Sign in to save your cast"}</small></div></div></div>
    </aside>

    <section className="main-panel">
      <header className="topbar"><button className="mobile-menu" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X/> : <Menu/>}</button><div className="breadcrumb">Creator space <ChevronRight size={14}/><b>{nav.find(n => n.id === section)?.label}</b></div><div className="top-actions">
        <span className="network-tag"><span/> SOLANA</span>
        {userEmail ? <><span className="signed-in"><Cloud size={13}/> Saved to account</span><button className="wallet-button" onClick={signOut}><LogOut size={14}/> Sign out</button></> :
          <>{supabase ? <><input className="auth-email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Your email"/><button className="wallet-button" onClick={signIn} disabled={authBusy}>{authBusy ? "Sending…" : "Sign in"}</button></> : <span className="signed-in"><CloudOff size={13}/> Database setup needed</span>}<button className="wallet-button" onClick={() => setNotice("Solana wallet connection is a separate integration step. No wallet is connected yet.")}><Wallet size={14}/> Wallet</button></>}
      </div></header>

      <div className="content">
        {notice && <div className="notice"><Check size={16}/><span>{notice}</span><button onClick={() => setNotice("")}>×</button></div>}
        {section === "studio" && <>
          <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> VIRTUAL CREATOR WORKSPACE</div><h1>Meet your <em>virtual talent.</em></h1><p>Create a VTuber persona, shape their personality and give them a coin to represent.</p></div><div className="heading-chip"><Radio size={14}/> VTUBER CHARACTER LAB</div></div>
          <div className="studio-layout">
            <div className="panel character-list-panel"><div className="panel-heading"><div><h2>Character roster</h2><p>{loadingCharacters ? "Loading your saved cast…" : `${characters.length} profiles · demo personas included`}</p></div><span className="count-badge">{characters.length} <small>CAST</small></span></div>
              <div className="character-list">{characters.map(c=><button key={c.id} className={selectedId === c.id ? "character-row chosen" : "character-row"} onClick={() => setSelectedId(c.id)}><Avatar style={c.style} name={c.name} compact/><div className="character-info"><b>{c.name}</b><small>{c.archetype}{c.source === "database" ? " · SAVED" : " · SAMPLE"}</small></div><ChevronRight size={16}/></button>)}</div>
              <div className="panel-footnote"><ShieldCheck size={14}/> {supabase ? "Your saved personas are private to your signed-in account." : "Connect Supabase to save and sync characters across devices."}</div>
            </div>
            <div className="panel character-detail"><div className="detail-top"><div><div className="eyebrow">VIRTUAL TALENT PROFILE</div><h2>{selected?.name || "Select a character"}</h2></div><span className="draft-tag"><span/> {selected?.source === "database" ? "SAVED PROFILE" : "SAMPLE CONCEPT"}</span></div>
              <div className="character-stage"><div className="stage-topline"><span><Radio size={12}/> CHARACTER PREVIEW</span><span>2D AVATAR CONCEPT</span></div><Avatar style={selected?.style || "custom"} name={selected?.name || "IDOL"}/><div className="stage-bottom"><div><span>PERSONA TYPE</span><b>{selected?.archetype}</b></div><div className="stage-controls"><span><Mic2 size={14}/></span><span><Headphones size={14}/></span><span><Heart size={14}/></span></div></div></div>
              <div className="profile-copy"><label>PERSONALITY</label><p>{selected?.bio}</p><label>VISUAL DESIGN</label><p>{selected?.look || "Custom avatar concept. Add a visual direction to define the look."}</p></div>
              <div className="detail-actions"><button className="secondary-button" onClick={() => {setCoin(p=>({...p,characterId:selected?.id || null}));go("launch");}}>Assign to a coin <ArrowUpRight size={15}/></button><button className="quiet-button" onClick={() => setNotice("AI artwork, voice and motion generation unlock after creator-fee funding and provider billing are connected.")}><WandSparkles size={15}/> Generate assets <LockKeyhole size={13}/></button></div>
              <div className="generation-panel">
                <div className="eyebrow">CREATOR-FUNDED CONTENT</div>
                <h3>Generate a post</h3>
                <p>Text generation reserves this creator's own cleared balance before calling the AI provider.</p>
                <textarea value={generationPrompt} onChange={e=>setGenerationPrompt(e.target.value)} placeholder="Describe the post you want..."/>
                <button className="primary-button" onClick={generateContent} disabled={generating || selected?.source !== "database" || !userEmail}>
                  {generating ? "Generating…" : "Generate content"} <WandSparkles size={15}/>
                </button>
                {generatedContent && <div className="generated-output"><label>GENERATED CONTENT</label><p>{generatedContent}</p><button className="quiet-button" onClick={() => { void navigator.clipboard.writeText(generatedContent); setNotice("Generated content copied."); }}>Copy content</button></div>}
                {selected?.source !== "database" && <small>Save a character to your account to enable generation.</small>}
              </div>
            </div>
          </div>
          <div className="panel create-panel"><div className="panel-heading"><div><div className="eyebrow">CASTING CALL</div><h2>Create a new VTuber persona</h2><p>Define the on-screen identity, content niche and signature look.</p></div><div className="create-icon"><Plus size={18}/></div></div>
            <div className="form-grid"><div className="field"><label>STAGE NAME</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. NOVA"/></div><div className="field"><label>CREATOR FORMAT</label><select value={archetype} onChange={e=>setArchetype(e.target.value)}><option>VTuber streamer</option><option>Virtual host</option><option>Music personality</option><option>Digital artist</option><option>Gaming creator</option><option>Community mascot</option></select></div><div className="field full"><label>PERSONALITY / CHANNEL BIO</label><textarea value={bio} onChange={e=>setBio(e.target.value)} placeholder="What's their vibe? What do they stream, talk about or create? What makes viewers come back?"/></div><div className="field full"><label>APPEARANCE / SIGNATURE STYLE</label><input value={look} onChange={e=>setLook(e.target.value)} placeholder="Hair, outfit, accessories, palette, visual references..."/></div></div>
            <div className="form-footer"><span>{supabase ? "Sign in to save this character permanently to your account." : "Session preview only until Supabase is configured."}</span><button className="primary-button" onClick={saveCharacter}>Save character <ArrowUpRight size={15}/></button></div>
          </div>
          <div className="workflow-strip"><div><Clapperboard size={17}/><span><b>Character</b><small>Define the persona</small></span></div><ChevronRight size={15}/><div><Video size={17}/><span><b>Content</b><small>Generate creator assets</small></span></div><ChevronRight size={15}/><div><Coins size={17}/><span><b>Coin</b><small>Launch on Solana</small></span></div></div>
        </>}
        {section === "launch" && <>
          <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> SOLANA TOKEN WORKFLOW</div><h1>Give your talent a <em>token.</em></h1><p>Connect a virtual creator identity to a coin and prepare its launch details.</p></div><div className="heading-chip"><Coins size={14}/> PUMP.FUN TARGET</div></div>
          <div className="launch-layout"><div className="panel launch-form"><div className="panel-heading"><div><h2>Token identity</h2><p>Prepare the coin's public-facing details.</p></div><span className="step-label">SETUP 01 / 02</span></div>
            <div className="field"><label>TOKEN NAME</label><input value={coin.name} onChange={e=>setCoin(p=>({...p,name:e.target.value}))} placeholder="e.g. MIRA"/></div>
            <div className="field"><label>TICKER</label><input maxLength={10} value={coin.ticker} onChange={e=>setCoin(p=>({...p,ticker:e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"")}))} placeholder="e.g. MIRA"/></div>
            <div className="field"><label>DESCRIPTION</label><textarea value={coin.description} onChange={e=>setCoin(p=>({...p,description:e.target.value}))} placeholder="Describe the coin, creator and character's world..."/></div>
            <div className="field"><label>ASSIGNED VTUBER</label><select value={coin.characterId ?? ""} onChange={e=>setCoin(p=>({...p,characterId:e.target.value || null}))}><option value="">Choose a character</option>{characters.map(c=><option key={c.id} value={c.id}>{c.name} — {c.archetype}</option>)}</select></div>
            <div className="launch-warning"><LockKeyhole size={17}/><div><b>Launch execution is not connected yet</b><p>This prepares a draft only. Wallet signing, metadata upload, Pump.fun submission and fee routing still need integration and testing.</p></div></div>
            <button className="primary-button full-button" onClick={saveCoinDraft} disabled={savingCoinDraft}>{savingCoinDraft ? "Saving…" : "Save launch draft"} <ArrowUpRight size={15}/></button></div>
            <div className="launch-side"><div className="panel coin-preview"><div className="eyebrow">CREATOR COIN PREVIEW</div><div className="coin-avatar">{assigned ? <Avatar style={assigned.style} name={assigned.name} compact/> : <Sparkles/>}</div><h2>{coin.name || "Your token name"}</h2><div className="ticker-preview">${coin.ticker || "TICKER"}</div><p>{coin.description || "Your token description will appear here."}</p><div className="assigned-row"><span>VIRTUAL CREATOR</span><b>{assigned?.name || "Not assigned"}</b></div><div className="assigned-row"><span>NETWORK</span><b>Solana</b></div></div>
            <div className="panel checklist"><h3>Launch readiness</h3><div><Check size={15}/> Character selected</div><div><Check size={15}/> Token identity prepared</div><div className="pending-check"><LockKeyhole size={15}/> Wallet authorization</div><div className="pending-check"><LockKeyhole size={15}/> Pump.fun execution</div><div className="pending-check"><LockKeyhole size={15}/> Creator-fee routing verification</div></div></div></div>
        </>}
        {section === "economy" && <>
          <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> CREATOR REVENUE & COSTS</div><h1>Creator-owned <em>economy.</em></h1><p>Each creator funds their own AI generation from cleared coin fees or an explicit top-up.</p></div><div className="heading-chip"><ShieldCheck size={14}/> NO PLATFORM SUBSIDY</div></div>
          <div className="balance-grid"><div className="panel balance-card"><span>AVAILABLE CREATOR FUNDS</span><strong>{balanceLoading ? "…" : creatorBalance ? `${creatorBalance.available_usd.toFixed(4)}` : "—"}</strong><small>{creatorBalance ? "Cleared funds available for AI" : "Awaiting verified fee ingestion"}</small></div><div className="panel balance-card"><span>RESERVED FOR AI</span><strong>{balanceLoading ? "…" : creatorBalance ? `${creatorBalance.reserved_usd.toFixed(4)}` : "—"}</strong><small>Funds reserved for active AI jobs</small></div><div className="panel balance-card"><span>AI COSTS TO DATE</span><strong>{balanceLoading ? "…" : creatorBalance ? `${creatorBalance.lifetime_spent_usd.toFixed(4)}` : "—"}</strong><small>Settled AI usage to date</small></div></div>
          <div className="panel economy-panel"><div className="panel-heading"><div><h2>Creator-funded generation</h2><p>Hard limits protect each creator's own balance.</p></div><span className="draft-tag">DESIGNED</span></div>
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
