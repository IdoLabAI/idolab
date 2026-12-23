"use client";

import { useMemo, useState } from "react";
import { Orbit, Sparkles, Coins, Wallet, Image as ImageIcon, Plus, ArrowUpRight, ChevronRight, LayoutDashboard, UserRound, CircleDollarSign, ShieldCheck, LockKeyhole, Check, Menu, X } from "lucide-react";

type Character = { id: number; name: string; archetype: string; bio: string; look: string; };
type CoinDraft = { name: string; ticker: string; description: string; characterId: number | null; };

const starterCharacters: Character[] = [
  { id: 1, name: "Mira", archetype: "Virtual creator", bio: "A midnight radio host with a voice that makes strangers stay.", look: "Warm editorial styling, dark auburn hair, studio headphones." },
  { id: 2, name: "Kairo", archetype: "Digital storyteller", bio: "An internet-native storyteller decoding the noise.", look: "Modern streetwear, cool blue palette, understated accessories." }
];

export default function Home() {
  const [section, setSection] = useState("studio");
  const [characters, setCharacters] = useState<Character[]>(starterCharacters);
  const [selectedId, setSelectedId] = useState(1);
  const [name, setName] = useState("");
  const [archetype, setArchetype] = useState("Virtual creator");
  const [bio, setBio] = useState("");
  const [look, setLook] = useState("");
  const [coin, setCoin] = useState<CoinDraft>({ name: "", ticker: "", description: "", characterId: 1 });
  const [notice, setNotice] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const selected = characters.find(c => c.id === selectedId) || characters[0];
  const assigned = characters.find(c => c.id === coin.characterId);
  const nav = [
    { id: "studio", label: "Character studio", icon: UserRound },
    { id: "launch", label: "Token launch", icon: Coins },
    { id: "economy", label: "Creator economy", icon: CircleDollarSign }
  ];

  const saveCharacter = () => {
    if (!name.trim() || !bio.trim()) { setNotice("Add a character name and personality before saving."); return; }
    const item = { id: Date.now(), name: name.trim(), archetype, bio: bio.trim(), look: look.trim() };
    setCharacters(prev => [...prev, item]);
    setSelectedId(item.id);
    setCoin(prev => ({ ...prev, characterId: item.id }));
    setName(""); setBio(""); setLook("");
    setNotice("Character profile created in this session. AI portrait generation and cloud saving are not connected yet.");
  };

  const saveCoinDraft = () => {
    if (!coin.name.trim() || !coin.ticker.trim() || !coin.characterId) {
      setNotice("Add a token name, ticker and assigned character first."); return;
    }
    setNotice(`Launch draft saved in this session for ${coin.name} ($${coin.ticker.toUpperCase()}). No transaction was sent.`);
  };

  const go = (id: string) => { setSection(id); setNotice(""); setMobileOpen(false); };
  const shortAddress = "Not connected";

  return <main className="app-shell">
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <a className="brand" href="#" onClick={() => go("studio")}><span className="brand-mark"><Orbit size={18}/></span><span>IDO<span className="brand-accent">LAB</span></span></a>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav">{nav.map(item => <button key={item.id} className={section === item.id ? "side-link active" : "side-link"} onClick={() => go(item.id)}><item.icon size={17}/>{item.label}{section === item.id && <span className="active-dot"/>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="funding-card"><div className="funding-icon"><LockKeyhole size={16}/></div><b>Creator-funded AI</b><p>Generation only runs against that creator’s cleared fee balance.</p><span className="status-pill"><span/> Funding controls planned</span></div><div className="profile-row"><div className="profile-avatar">I</div><div><b>IDOLAB workspace</b><small>Solana ecosystem</small></div></div></div>
    </aside>

    <section className="main-panel">
      <header className="topbar"><button className="mobile-menu" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X/> : <Menu/>}</button><div className="breadcrumb">Workspace <ChevronRight size={14}/><b>{nav.find(n => n.id === section)?.label}</b></div><div className="top-actions"><span className="network-tag"><span/> Solana</span><button className="wallet-button" onClick={() => setNotice("Wallet connection is the next integration step. No wallet is connected and no transaction can be signed yet.")}><Wallet size={15}/> Connect wallet</button></div></header>

      <div className="content">
        {notice && <div className="notice"><Check size={16}/><span>{notice}</span><button onClick={() => setNotice("")}>×</button></div>}

        {section === "studio" && <>
          <div className="page-heading"><div><div className="eyebrow">YOUR CREATOR WORKSPACE</div><h1>Character studio</h1><p>Build a distinct virtual identity, then assign it to a token.</p></div><div className="heading-chip"><Sparkles size={15}/> Character profiles</div></div>
          <div className="studio-layout">
            <div className="panel character-list-panel"><div className="panel-heading"><div><h2>Your characters</h2><p>{characters.length} profiles in this session</p></div><span className="count-badge">{characters.length}</span></div>
              <div className="character-list">{characters.map((c,i)=><button key={c.id} className={selectedId === c.id ? "character-row chosen" : "character-row"} onClick={() => setSelectedId(c.id)}><div className={`character-thumb thumb-${i%3}`}>{c.name.slice(0,1).toUpperCase()}</div><div className="character-info"><b>{c.name}</b><small>{c.archetype}</small></div><ChevronRight size={16}/></button>)}</div>
              <div className="panel-footnote"><ShieldCheck size={14}/> Character ownership is tied to the creator account in the production backend.</div>
            </div>
            <div className="panel character-detail"><div className="detail-top"><div><div className="eyebrow">CHARACTER PROFILE</div><h2>{selected?.name || "Select a character"}</h2></div><span className="draft-tag">LOCAL SESSION</span></div>
              <div className="character-preview"><div className="preview-orbit orbit-one"/><div className="preview-orbit orbit-two"/><div className="preview-person">{selected?.name.slice(0,1).toUpperCase()}</div><div className="preview-caption"><span>IDENTITY FILE</span><b>{selected?.archetype}</b></div></div>
              <div className="profile-copy"><label>PERSONALITY / BIO</label><p>{selected?.bio}</p><label>VISUAL DIRECTION</label><p>{selected?.look || "No visual direction added yet."}</p></div>
              <div className="detail-actions"><button className="secondary-button" onClick={() => {setCoin(p=>({...p,characterId:selected?.id || null}));go("launch");}}>Assign to a coin <ArrowUpRight size={15}/></button><button className="quiet-button" onClick={() => setNotice("AI portrait and content generation will unlock after creator-fee funding and provider billing are connected.")}><ImageIcon size={15}/> Generate content <LockKeyhole size={13}/></button></div>
            </div>
          </div>
          <div className="panel create-panel"><div className="panel-heading"><div><div className="eyebrow">NEW IDENTITY</div><h2>Create a character profile</h2><p>Define the character first. AI-generated assets will be added once creator-funded billing is live.</p></div><div className="create-icon"><Plus size={18}/></div></div>
            <div className="form-grid"><div className="field"><label>CHARACTER NAME</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. NOVA"/></div><div className="field"><label>CHARACTER TYPE</label><select value={archetype} onChange={e=>setArchetype(e.target.value)}><option>Virtual creator</option><option>Streamer</option><option>Digital artist</option><option>Music personality</option><option>Community character</option></select></div><div className="field full"><label>PERSONALITY AND BIO</label><textarea value={bio} onChange={e=>setBio(e.target.value)} placeholder="Who are they? What do they talk about? What makes them recognisable?"/></div><div className="field full"><label>VISUAL DIRECTION</label><input value={look} onChange={e=>setLook(e.target.value)} placeholder="Appearance, fashion, mood, colours, accessories..."/></div></div>
            <div className="form-footer"><span>Profiles are currently session-only; cloud persistence is not connected.</span><button className="primary-button" onClick={saveCharacter}>Create profile <ArrowUpRight size={15}/></button></div>
          </div>
        </>}

        {section === "launch" && <>
          <div className="page-heading"><div><div className="eyebrow">SOLANA TOKEN WORKFLOW</div><h1>Launch a coin</h1><p>Assign a character identity and prepare token details for launch.</p></div><div className="heading-chip"><Coins size={15}/> Pump.fun integration target</div></div>
          <div className="launch-layout">
            <div className="panel launch-form"><div className="panel-heading"><div><h2>Token details</h2><p>Prepare the coin's identity and metadata.</p></div><span className="step-label">STEP 01 / 02</span></div>
              <div className="field"><label>TOKEN NAME</label><input value={coin.name} onChange={e=>setCoin(p=>({...p,name:e.target.value}))} placeholder="e.g. MIRA"/></div>
              <div className="field"><label>TICKER</label><input maxLength={10} value={coin.ticker} onChange={e=>setCoin(p=>({...p,ticker:e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,"")}))} placeholder="e.g. MIRA"/></div>
              <div className="field"><label>DESCRIPTION</label><textarea value={coin.description} onChange={e=>setCoin(p=>({...p,description:e.target.value}))} placeholder="Describe the coin and the character's world..."/></div>
              <div className="field"><label>ASSIGNED CHARACTER</label><select value={coin.characterId ?? ""} onChange={e=>setCoin(p=>({...p,characterId:e.target.value ? Number(e.target.value) : null}))}><option value="">Choose a character</option>{characters.map(c=><option key={c.id} value={c.id}>{c.name} — {c.archetype}</option>)}</select></div>
              <div className="launch-warning"><LockKeyhole size={17}/><div><b>Launch execution is not connected yet</b><p>This screen prepares a draft only. Wallet signing, metadata upload and Pump.fun transaction submission still need integration and testing.</p></div></div>
              <button className="primary-button full-button" onClick={saveCoinDraft}>Save launch draft <ArrowUpRight size={15}/></button>
            </div>
            <div className="launch-side"><div className="panel coin-preview"><div className="eyebrow">TOKEN PREVIEW</div><div className="coin-avatar">{assigned?.name.slice(0,1).toUpperCase() || <Sparkles/>}</div><h2>{coin.name || "Your token name"}</h2><div className="ticker-preview">${coin.ticker || "TICKER"}</div><p>{coin.description || "Your token description will appear here."}</p><div className="assigned-row"><span>CHARACTER</span><b>{assigned?.name || "Not assigned"}</b></div><div className="assigned-row"><span>NETWORK</span><b>Solana</b></div></div>
              <div className="panel checklist"><h3>Before launch</h3><div><Check size={15}/> Character assigned</div><div><Check size={15}/> Token details prepared</div><div className="pending-check"><LockKeyhole size={15}/> Wallet authorization</div><div className="pending-check"><LockKeyhole size={15}/> Pump.fun execution</div><div className="pending-check"><LockKeyhole size={15}/> Creator-fee routing verification</div></div>
            </div>
          </div>
        </>}

        {section === "economy" && <>
          <div className="page-heading"><div><div className="eyebrow">CREATOR REVENUE & COSTS</div><h1>Creator economy</h1><p>AI content must be funded by the creator's own cleared coin fees or an explicit top-up.</p></div><div className="heading-chip"><ShieldCheck size={15}/> No platform subsidy</div></div>
          <div className="balance-grid"><div className="panel balance-card"><span>AVAILABLE CREATOR FUNDS</span><strong>—</strong><small>Awaiting verified fee ingestion</small></div><div className="panel balance-card"><span>RESERVED FOR AI</span><strong>—</strong><small>No generation jobs connected</small></div><div className="panel balance-card"><span>AI COSTS TO DATE</span><strong>—</strong><small>Usage metering not connected</small></div></div>
          <div className="panel economy-panel"><div className="panel-heading"><div><h2>Funding rules</h2><p>How the creator-funded model will work.</p></div><span className="draft-tag">DESIGNED</span></div>
            <div className="rule-row"><div className="rule-icon"><Coins size={17}/></div><div><b>Creator fees are the primary funding source</b><p>Only fees actually received and attributed to this creator count as available funds.</p></div></div>
            <div className="rule-row"><div className="rule-icon"><LockKeyhole size={17}/></div><div><b>Reserve before generating</b><p>Each AI request reserves its maximum expected cost before calling the provider. Insufficient funds means no generation.</p></div></div>
            <div className="rule-row"><div className="rule-icon"><CircleDollarSign size={17}/></div><div><b>Creator balances never cross-fund</b><p>Each creator's ledger is isolated. IDOLAB platform revenue is accounted for separately.</p></div></div>
            <div className="integration-note"><b>Not live yet</b><p>The database accounting foundation is in the repository. Fee ingestion, live balances, AI provider billing and settlement still need credentials and end-to-end testing.</p></div>
          </div>
        </>}
      </div>
    </section>
  </main>;
}
