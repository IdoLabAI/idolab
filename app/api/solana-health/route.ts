import { NextResponse } from "next/server";

export async function GET() {
  try {
    const response=await fetch("https://solana-rpc.publicnode.com",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({jsonrpc:"2.0",id:1,method:"getLatestBlockhash",params:[{commitment:"confirmed"}]}),
      signal:AbortSignal.timeout(8000),next:{revalidate:30},
    });
    const body=await response.json();
    if(!response.ok||!body?.result?.value?.blockhash)return NextResponse.json({ok:false,rpcStatus:response.status},{status:503});
    return NextResponse.json({ok:true,network:"mainnet",provider:"PublicNode",slot:body.result.context.slot},{headers:{"Cache-Control":"public, s-maxage=30"}});
  }catch{return NextResponse.json({ok:false},{status:503});}
}
