"use client";

import { useMemo, type ComponentType, type ReactNode } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";

// Normalize wallet-adapter JSX types at this boundary. The packages can
// expose React declarations newer than this app's React 18 runtime.
const TypedConnectionProvider = ConnectionProvider as unknown as ComponentType<any>;
const TypedWalletProvider = WalletProvider as unknown as ComponentType<any>;
const TypedWalletModalProvider = WalletModalProvider as unknown as ComponentType<any>;

export function Providers({ children }: { children: ReactNode }) {
  // Shared mainnet RPC; use only a public (non-secret) endpoint in client-side configuration.
  const endpoint = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://solana-rpc.publicnode.com";
  const wallets = useMemo(() => [new PhantomWalletAdapter()], []);
  return (
    <TypedConnectionProvider endpoint={endpoint}>
      <TypedWalletProvider wallets={wallets} autoConnect>
        <TypedWalletModalProvider>{children}</TypedWalletModalProvider>
      </TypedWalletProvider>
    </TypedConnectionProvider>
  );
}
