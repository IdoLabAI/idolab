"use client";

import { useEffect, useMemo, useState } from "react";
import type { createBrowserClient } from "@supabase/ssr";
import { ArrowLeft, ArrowUpRight, Check, Compass, Copy, ExternalLink, Search, Sparkles, UserRound } from "lucide-react";

type Client = ReturnType<typeof createBrowserClient>;
type Listing = { mint: string; tx_signature: string; coin_name: string; ticker: string; description: string; character_name: string; archetype: string; bio: string; look: string; avatar_path: string; launched_at: string };
type Market = { marketCap: number | null; volume24h: number | null; priceUsd: number | null };
type Post = { id: string; mint: string; body: string; published_at: string };
const columns = "mint,tx_signature,coin_name,ticker,description,character_name,archetype,bio,look,avatar_path,launched_at";
const money = (value: number | null | undefined) => typeof value === "number" && Number.isFinite(value) ? new Intl.NumberFormat("en-US", { style:"currency",currency:"USD",notation:"compact",maximumFractionDigits:2 }).format(value) : "—";
const dateLabel = (value: string) => new Date(value).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"});
const shortMint = (mint: string) => mint.slice(0,6) + "…" + mint.slice(-5);

export default function Explore({client,mint,onOpen,onBack,onCreate,revision}: {client:Client|null;mint:string|null;onOpen:(mint:string)=>void;onBack:()=>void;onCreate:()=>void;revision:number}) {
  const [listings,setListings]=useState<Listing[]>([]);
  const [profile,setProfile]=useState<Listing|null>(null);
  const [posts,setPosts]=useState<Post[]>([]);
  const [metrics,setMetrics]=useState<Record<string,Market>>({});
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [postError,setPostError]=useState(false);
  const [query,setQuery]=useState("");
  const [sort,setSort]=useState<"latest"|"trending"|"cap">("latest");
  const [refresh,setRefresh]=useState(0);
  const [copied,setCopied]=useState(false);
  useEffect(()=>{
    let active=true;
    setLoading(true);setError("");setProfile(null);setPosts([]);setPostError(false);setMetrics({});setCopied(false);
    if(!client){setLoading(false);setError("The public directory is temporarily unavailable.");return;}
    const load=async()=>{
      try{
        if(mint){
          const [coinResult,postsResult]=await Promise.all([
            client.from("public_coin_listings").select(columns).eq("mint",mint).maybeSingle(),
            client.from("public_character_posts").select("id,mint,body,published_at").eq("mint",mint).order("published_at",{ascending:false}).limit(30),
          ]);
          if(!active)return;
          if(coinResult.error){setError("Couldn't load this coin. Please try again.");return;}
          setProfile(coinResult.data as Listing|null);
          if(postsResult.error)setPostError(true);
          else setPosts((postsResult.data || []) as Post[]);
        }else{
          const result=await client.from("public_coin_listings").select(columns).order("launched_at",{ascending:false}).limit(90);
          if(!active)return;
          if(result.error){setError("Couldn't load the public directory. Please try again.");return;}
          setListings((result.data || []) as Listing[]);
        }
      }catch{if(active)setError("Couldn't connect to the directory. Please try again.");}
      finally{if(active)setLoading(false);}
    };
    void load();
    return()=>{active=false;};
  },[client,mint,revision,refresh]);
  const marketMints=useMemo(()=>mint?(profile?.mint||""):listings.map(x=>x.mint).join(","),[mint,profile,listings]);
  useEffect(()=>{
    if(!marketMints)return;
    let active=true;
    const addresses=marketMints.split(",");
    const loadMarkets=async()=>{
      const chunks:string[][]=[];
      for(let i=0;i<addresses.length;i+=30)chunks.push(addresses.slice(i,i+30));
      const results=await Promise.all(chunks.map(async chunk=>{
        try{const response=await fetch("/api/coin-market?mints="+encodeURIComponent(chunk.join(",")));if(!response.ok)return {};const data=await response.json();return data.metrics||{};}catch{return {};}
      }));
      if(active)setMetrics(Object.assign({},...results));
    };
    void loadMarkets();
    const id=window.setInterval(loadMarkets,60000);
    return()=>{active=false;window.clearInterval(id);};
  },[marketMints,refresh]);
  const visible=useMemo(()=>{
    const needle=query.trim().toLowerCase();
    const filtered=listings.filter(x=>!needle||[x.character_name,x.coin_name,x.ticker,x.archetype,x.mint].some(v=>v.toLowerCase().includes(needle)));
    return [...filtered].sort((a,b)=>{
      if(sort==="cap"||sort==="trending"){
        const field=sort==="cap"?"marketCap":"volume24h";
        const difference=(metrics[b.mint]?.[field]??-1)-(metrics[a.mint]?.[field]??-1);
        if(difference)return difference;
      }
      return Date.parse(b.launched_at)-Date.parse(a.launched_at);
    });
  },[listings,query,sort,metrics]);
  const portrait=(item:Listing)=><div className="explore-portrait">{client && item.avatar_path ? <img src={client.storage.from("token-assets").getPublicUrl(item.avatar_path).data.publicUrl} alt={item.character_name+" portrait"} loading="lazy" decoding="async"/>:<UserRound size={46}/>}</div>;
  const market=(item:Listing)=><div className="explore-metrics"><div><span>Market cap</span><strong>{money(metrics[item.mint]?.marketCap)}</strong></div><div><span>24h volume</span><strong>{money(metrics[item.mint]?.volume24h)}</strong></div></div>;
  const copy=async(value:string)=>{try{await navigator.clipboard.writeText(value);setCopied(true);window.setTimeout(()=>setCopied(false),1800);}catch{/* clipboard may be unavailable */}};
  const retry=()=>setRefresh(v=>v+1);
  if(mint)return <>
    <div className="explore-back"><button className="quiet-button" onClick={onBack}><ArrowLeft size={16}/> All coins</button></div>
    {loading?<div className="panel explore-empty" role="status">Loading character profile…</div>:error?<div className="panel explore-empty" role="alert"><p>{error}</p><button className="secondary-button" onClick={retry}>Try again</button></div>:!profile?<div className="panel explore-empty"><Compass size={36}/><h2>Coin not listed</h2><p>This coin has not been verified in the IDOLAB directory.</p><button className="secondary-button" onClick={onBack}>Explore coins</button></div>:<>
      <div className="explore-profile panel">
        {portrait(profile)}
        <div className="explore-profile-main">
          <div className="explore-verified"><Check size={14}/> Verified launch · Solana</div>
          <h1>{profile.character_name}</h1><span className="explore-type">{profile.archetype}</span>
          <p className="explore-profile-bio">{profile.bio}</p>
          <div className="explore-token-heading"><h2>{profile.coin_name}</h2><span>${profile.ticker}</span></div>
          {profile.description && <p className="explore-description">{profile.description}</p>}
          {market(profile)}
          <div className="explore-profile-actions"><a className="primary-button" href={`https://pump.fun/coin/${profile.mint}`} target="_blank" rel="noreferrer">Trade on Pump.fun <ExternalLink size={15}/></a><button className="secondary-button" onClick={()=>void copy(window.location.href)}>{copied?"Copied":"Share profile"} <Copy size={14}/></button></div>
          <div className="explore-contract"><button className="quiet-button" onClick={()=>void copy(profile.mint)} title="Copy mint address"><Copy size={13}/> {shortMint(profile.mint)}</button><a href={`https://solscan.io/tx/${profile.tx_signature}`} target="_blank" rel="noreferrer">Launch transaction <ExternalLink size={12}/></a><span>{dateLabel(profile.launched_at)}</span></div>
        </div>
      </div>
      <section className="panel explore-posts"><div className="panel-heading"><div><h2>Character posts</h2><p>Content generated and published by this character's owner.</p></div><Sparkles size={20}/></div>
      {postError?<p className="explore-muted">Posts are temporarily unavailable.</p>:posts.length?posts.map(p=><article key={p.id} className="explore-post"><div><b>{profile.character_name}</b><time>{dateLabel(p.published_at)}</time></div><p>{p.body}</p></article>):<p className="explore-muted">No posts published yet.</p>}
      </section>
      <p className="explore-source">Market data: DEX Screener · most liquid indexed pair · updated approximately every minute. Unavailable values are shown as —.</p>
    </>}
  </>;
  return <>
    <div className="page-heading explore-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> THE IDOLAB UNIVERSE</div><h1>Explore <em>character coins.</em></h1><p>Discover original characters and the Solana coins built around them.</p></div><button className="primary-button" onClick={onCreate}>Create a coin <ArrowUpRight size={15}/></button></div>
    <div className="explore-toolbar"><label className="explore-search"><Search size={17}/><input aria-label="Search coins" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search characters, coins or tickers…"/></label><div className="explore-tabs" aria-label="Sort coins">{([["latest","New launches"],["trending","Trending · volume"],["cap","Market cap"]] as const).map(([id,label])=><button key={id} className={sort===id?"active":""} aria-pressed={sort===id} onClick={()=>setSort(id)}>{label}</button>)}</div></div>
    {loading?<div className="panel explore-empty" role="status"><Sparkles size={30}/><p>Loading verified launches…</p></div>:error?<div className="panel explore-empty" role="alert"><p>{error}</p><button className="secondary-button" onClick={retry}>Try again</button></div>:!visible.length?<div className="panel explore-empty"><div className="explore-empty-icon"><Compass size={42}/></div><h2>{query.trim()?"No matching coins":"The first character coin is waiting to launch."}</h2><p>{query.trim()?"Try a different character name, ticker or mint.":"Every verified launch will automatically appear here. No samples or unconfirmed coins."}</p>{query.trim()?<button className="secondary-button" onClick={()=>setQuery("")}>Clear search</button>:<button className="primary-button" onClick={onCreate}>Create a character & coin <ArrowUpRight size={15}/></button>}</div>:<>
      <div className="explore-grid">{visible.map(item=><article className="explore-card panel" key={item.mint}>
        <button className="explore-card-open" onClick={()=>onOpen(item.mint)} aria-label={"Open "+item.character_name+" profile"}>{portrait(item)}<span className="explore-card-tag"><Check size={12}/> Solana launch</span></button>
        <div className="explore-card-body"><span className="explore-type">{item.archetype}</span><button className="explore-title-link" onClick={()=>onOpen(item.mint)}>{item.character_name} <ArrowUpRight size={16}/></button><div className="explore-token-line">{item.coin_name} <strong>${item.ticker}</strong></div><p>{item.bio}</p>{market(item)}<div className="explore-card-footer"><span>{dateLabel(item.launched_at)}</span><a className="quiet-button" href={`https://pump.fun/coin/${item.mint}`} target="_blank" rel="noreferrer">Trade <ExternalLink size={13}/></a></div></div>
      </article>)}</div>
      <p className="explore-source">Market data: DEX Screener · most liquid indexed pair · missing data shown as —. Showing up to 90 latest verified coin launches.</p>
    </>}
  </>;
}
