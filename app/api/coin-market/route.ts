import { NextResponse } from "next/server";

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const numeric = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("mints") || "";
  const mints = [...new Set(raw.split(","))].sort();
  if (!mints.length || mints.length > 30 || mints.some(x => !ADDRESS.test(x))) return NextResponse.json({error:"invalid_mints"},{status:400});
  try {
    const response = await fetch("https://api.dexscreener.com/tokens/v1/solana/" + mints.join(","), {next:{revalidate:60},signal:AbortSignal.timeout(7000),headers:{"Accept":"application/json"}});
    if (!response.ok) return NextResponse.json({metrics:{}},{status:503});
    const pairs = await response.json();
    if(!Array.isArray(pairs)) return NextResponse.json({metrics:{}},{status:503});
    const best: Record<string,{liquidity:number;marketCap:number|null;volume24h:number|null;priceUsd:number|null}> = {};
    for (const pair of pairs) {
      if(pair?.chainId!=="solana"||!mints.includes(pair?.baseToken?.address))continue;
      const mint = pair.baseToken.address;
      const liquidity = numeric(pair.liquidity?.usd) ?? 0;
      if(best[mint] && best[mint].liquidity >= liquidity)continue;
      const price = typeof pair.priceUsd==="string" ? Number(pair.priceUsd) : pair.priceUsd;
      best[mint] = {liquidity,marketCap:numeric(pair.marketCap),volume24h:numeric(pair.volume?.h24),priceUsd:numeric(price)};
    }
    const metrics = Object.fromEntries(Object.entries(best).map(([mint,{marketCap,volume24h,priceUsd}])=>[mint,{marketCap,volume24h,priceUsd}]));
    return NextResponse.json({metrics},{headers:{"Cache-Control":"public, s-maxage=60, stale-while-revalidate=120"}});
  } catch { return NextResponse.json({metrics:{}},{status:503}); }
}
