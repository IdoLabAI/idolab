"use client";

import { FormEvent, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { Orbit, ArrowUpRight, Mail, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setMessage(""); setError("");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    if (!url || !key) { setError("Supabase environment variables are missing."); setBusy(false); return; }
    const supabase = createBrowserClient(url, key);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setMessage("Check your inbox for your secure IDOLAB sign-in link.");
  };

  return <main className="login-shell">
    <section className="login-card">
      <a className="brand login-brand" href="/"><span className="brand-mark"><Orbit size={19}/></span><span>IDO<span className="brand-accent">LAB</span></span><span className="brand-live">CREATOR</span></a>
      <div className="login-icon"><ShieldCheck size={22}/></div>
      <div className="eyebrow">PRIVATE CREATOR SPACE</div>
      <h1>Welcome <em>back.</em></h1>
      <p>Sign in to create virtual talent, manage your characters and access your creator workspace.</p>
      <form onSubmit={submit}>
        <label htmlFor="email">EMAIL ADDRESS</label>
        <div className="login-input"><Mail size={16}/><input id="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></div>
        <button className="primary-button login-submit" disabled={busy}>{busy ? "Sending secure link…" : "Email me a sign-in link"} <ArrowUpRight size={15}/></button>
      </form>
      {message && <div className="login-message">{message}</div>}
      {error && <div className="login-error">{error}</div>}
      <div className="login-foot">Passwordless sign-in · Secured by Supabase Auth</div>
    </section>
  </main>;
}
