"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { Orbit, ShieldCheck, Wallet } from "lucide-react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

export default function LoginPage() {
  const router = useRouter();
  const wallet = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const signIn = async () => {
    setError("");
    if (!wallet.connected || !wallet.publicKey) {
      setError("Connect your Solana wallet first.");
      return;
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      setError("IDOLAB authentication is not configured yet.");
      return;
    }
    setBusy(true);
    const supabase = createBrowserClient(url, key);
    const { error } = await supabase.auth.signInWithWeb3({
      chain: "solana",
      statement: "Sign in to IDOLAB. This message verifies wallet ownership and does not authorize a transaction.",
      wallet,
    });
    setBusy(false);
    if (error) setError(error.message);
    else router.replace("/");
  };

  return <main className="login-shell">
    <section className="login-card">
      <a className="brand login-brand" href="/"><span className="brand-mark"><Orbit size={19}/></span><span>IDO<span className="brand-accent">LAB</span></span><span className="brand-live">CREATOR</span></a>
      <div className="login-icon"><ShieldCheck size={22}/></div>
      <div className="eyebrow">SOLANA WALLET ACCESS</div>
      <h1>Enter your <em>creator space.</em></h1>
      <p>Connect your Solana wallet and sign a message to securely access your IDOLAB workspace. No email or password required.</p>
      <div className="wallet-login-actions">
        <WalletMultiButton className="wallet-button" />
        <button className="primary-button login-submit" onClick={signIn} disabled={busy || !wallet.connected || !wallet.publicKey}>
          <Wallet size={16}/>{busy ? "Waiting for signature…" : "Sign in with wallet"}
        </button>
      </div>
      {error && <div className="login-error">{error}</div>}
      <div className="login-foot">Wallet signature only · No transaction · Secured by Supabase Auth</div>
    </section>
  </main>;
}
