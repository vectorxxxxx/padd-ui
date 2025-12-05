"use client";

import "@solana/wallet-adapter-react-ui/styles.css";

import {
  ConnectionProvider,
  WalletProvider as SolanaWalletProvider
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter, SolflareWalletAdapter, TorusWalletAdapter } from "@solana/wallet-adapter-wallets";
import { clusterApiUrl } from "@solana/web3.js";
import type { ReactNode } from "react";
import { useMemo } from "react";

interface WalletProviderProps {
  children: ReactNode;
}

const DEFAULT_ENDPOINT = clusterApiUrl("devnet");

export function WalletProvider({ children }: WalletProviderProps) {
  const endpoint = process.env.NEXT_PUBLIC_RPC_URL ?? DEFAULT_ENDPOINT;

  const wallets = useMemo(() => {
    const list = [new PhantomWalletAdapter(), new SolflareWalletAdapter(), new TorusWalletAdapter()];

    // Ensure wallets have unique names to avoid duplicate React keys in wallet modal lists
    const seen = new Set<string>();
    return list.filter((w) => {
      const name = (w as any)?.name ?? "";
      if (!name) return true; // keep if no name available
      if (seen.has(name)) return false;
      seen.add(name);
      return true;
    });
  }, []);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <SolanaWalletProvider wallets={wallets} autoConnect={false}>
        <WalletModalProvider>{children}</WalletModalProvider>
      </SolanaWalletProvider>
    </ConnectionProvider>
  );
}
