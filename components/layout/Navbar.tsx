"use client";

import { Loader2, Menu, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";
import { WalletButton } from "@/components/common/WalletButton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const routes = [
  { href: "/terminal", label: "nav.terminal" },
  { href: "/markets", label: "nav.markets" },
  { href: "/leaderboard", label: "nav.leaderboard" },
  { href: "/vaults", label: "nav.vaults" },
  { href: "/portfolio", label: "nav.portfolio" }
];

interface NavbarProps {
  onToggleSidebar: () => void;
}

export function Navbar({ onToggleSidebar }: NavbarProps) {
  const pathname = usePathname();
  const t = useTranslations();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [tokens, setTokens] = useState<any[]>([]);
  const [tokensLoading, setTokensLoading] = useState(false);
  const [vaults, setVaults] = useState<any[]>([]);
  const [vaultsLoading, setVaultsLoading] = useState(false);
  const debounce = useRef<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const searchWrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (debounce.current) window.clearTimeout(debounce.current);
    if (!query || query.trim().length < 1) {
      setTokens([]);
      setTokensLoading(false);
      return;
    }
    setTokensLoading(true);
    // @ts-ignore
    debounce.current = window.setTimeout(() => {
      fetchTokensForQuery(query, setTokens, setTokensLoading);
    }, 250);
    return () => {
      if (debounce.current) window.clearTimeout(debounce.current);
    };
  }, [query]);

  // close dropdown when clicking outside the search area or pressing Escape
  useEffect(() => {
    function handleDocClick(e: MouseEvent) {
      const target = e.target as Node | null;
      if (!target) return;
      // if click inside the search wrapper, keep open
      if (searchWrapperRef.current && searchWrapperRef.current.contains(target)) return;
      // otherwise close the peek
      if (query && query.trim().length > 0) {
        setQuery("");
        setTokens([]);
        setVaults([]);
        setTokensLoading(false);
        setVaultsLoading(false);
      }
    }

    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (query && query.trim().length > 0) {
          setQuery("");
          setTokens([]);
          setVaults([]);
          setTokensLoading(false);
          setVaultsLoading(false);
        }
      }
    }

    document.addEventListener("mousedown", handleDocClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleDocClick);
      document.removeEventListener("keydown", handleKey);
    };
    // only attach once — handlers reference setters directly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <header className={`fixed top-12 left-0 right-0 z-40 flex h-16 items-center gap-4 border-b border-border/60 bg-background/75 px-4 backdrop-blur-xl`}>
      <Button variant="ghost" size="icon" className="rounded-full border border-border/60 lg:hidden" onClick={onToggleSidebar}>
        <Menu className="h-4 w-4" />
      </Button>

      <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight logo-link">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/paddlogo.png" alt="PADD" className="h-8 w-auto rounded-sm" />
        <span className="text-lg logo-text">PADD</span>
      </Link>

      <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground lg:flex">
        {routes.map((route) => {
          const active = pathname.startsWith(route.href);
          return (
            <Link
              key={route.href}
              href={route.href}
              className={cn("transition-colors hover:text-foreground", active && "text-foreground")}
            >
              {t(route.label)}
            </Link>
          );
        })}
      </nav>

      <div className="ml-auto flex items-center gap-2 relative">
        {/* Inline Quick Search */}
        <div ref={searchWrapperRef} className="relative hidden sm:flex items-center">
          <div className="flex items-center rounded-full border border-border/60 bg-background/50 px-3 py-1.5 text-sm gap-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tokens and vaults"
              className="w-64 bg-transparent placeholder:text-muted-foreground outline-none"
              onFocus={() => {
                if (vaults.length === 0) fetchVaults(setVaults, setVaultsLoading);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  // if first token exists, navigate
                  if (tokens.length > 0) {
                    const t = tokens[0];
                    const mint = t?.mint || t?.token || t?.id;
                    if (mint) {
                      // clear search to close dropdown
                      setQuery("");
                      setTokens([]);
                      setVaults([]);
                      router.push(`/token/${encodeURIComponent(mint)}`);
                    }
                  } else if (vaults.length > 0) {
                    setQuery("");
                    setTokens([]);
                    setVaults([]);
                    router.push(`/vaults/${encodeURIComponent(vaults[0].id)}`);
                  }
                }
              }}
            />
            {tokensLoading || vaultsLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            ) : null}
          </div>

          {/* Dropdown results */}
          {((tokens && tokens.length > 0) || (vaults && vaults.length > 0)) && query.trim().length > 0 && (
            <div
              ref={dropdownRef}
              className="absolute top-12 left-0 z-50 w-80 rounded-lg bg-popover bg-popover/95 p-2 shadow-lg border border-border/60"
            >
              {tokens.length > 0 && (
                <div className="mb-2">
                  <div className="px-2 pb-1 text-xs text-muted-foreground">Tokens</div>
                  <div className="max-h-48 overflow-auto">
                    {tokens.map((tkn) => {
                      const img = getImageSrc(tkn);
                      const mint = tkn?.address || tkn?.mint || tkn?.token || tkn?.id || '';
                      const symbol = tkn?.symbol || '';
                      const name = tkn?.name || tkn?.trans_name || '';
                      const mc = tkn?.mcp || tkn?.mc || tkn?.market_cap || tkn?.marketCap || tkn?.marketCapUsd || '';
                      const liq = tkn?.liquidity || tkn?.liq || tkn?.liquid || '';
                      const label = symbol ? `${symbol} — ${name || symbol}` : (name || String(tkn));
                      const truncated = mint && mint.length > 12 ? `${mint.slice(0, 6)}…${mint.slice(-4)}` : mint || '-';
                      const truncatedName = name ? (name.length > 13 ? `${name.slice(0, 13)}…` : name) : '';
                      return (
                        <div
                          key={mint || label}
                          className="token-row relative overflow-hidden flex cursor-pointer items-stretch gap-2 rounded px-2 py-1 min-h-10 hover:bg-accent/60 hover:bg-panel/70"
                          onClick={() => {
                            // close the peek immediately
                            setQuery("");
                            setTokens([]);
                            setVaults([]);
                            router.push(`/token/${encodeURIComponent(mint)}`);
                          }}
                        >
                          {img ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={img} className="h-full w-10 rounded-md object-cover" alt="logo" />
                          ) : (
                            <div className="h-full w-10 rounded-md bg-border/40" />
                          )}
                          <div className="flex-1 flex items-center justify-between">
                            <div className="flex flex-col">
                              <div className="text-sm font-medium">{symbol || truncatedName || name}</div>
                              <div className="text-xs text-muted-foreground">{symbol && name ? truncatedName : ''}</div>
                            </div>
                            <div className="text-right text-xs text-muted-foreground ml-4">
                              <div><span className="font-medium text-foreground">MC:</span> {fmt(mc)}</div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {vaults.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-xs text-muted-foreground">Vaults</div>
                  <div className="max-h-48 overflow-auto">
                    {vaults.map((v) => (
                      <div
                        key={v.id}
                        className="token-row relative overflow-hidden flex cursor-pointer items-stretch gap-2 rounded px-2 py-1 min-h-10 hover:bg-accent/60 hover:bg-panel/70"
                        onClick={() => {
                          setQuery("");
                          setTokens([]);
                          setVaults([]);
                          router.push(`/vaults/${encodeURIComponent(v.id)}`);
                        }}
                      >
                        <div className="h-full w-10 rounded-md bg-border/40" />
                        <div className="flex flex-col">
                          <div className="text-sm">{v.displayName || v.name || v.id}</div>
                          <div className="text-xs text-muted-foreground">{v.description || v.id}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <ThemeSwitcher />
        <WalletButton />
      </div>
    </header>
  );
}

function getImageSrc(s: any) {
  return s?.logo || s?.image || s?.token_link?.logo || s?.token_link?.image || "";
}

function fmt(v: any) {
  if (v === null || v === undefined || v === "") return "-";
  const s = String(v).replace(/[,\s]+/g, "");
  const n = Number(s);
  if (Number.isNaN(n)) return String(v);
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(2)}K`;
  return n.toLocaleString();
}

async function fetchTokensForQuery(q: string, setTokens: (v: any[]) => void, setLoading: (v: boolean) => void) {
  if (!q || q.trim().length < 1) {
    setTokens([]);
    return;
  }
  setLoading(true);
  try {
    const base = process.env.NEXT_PUBLIC_API_URL ?? "";
    const url = base ? `${base.replace(/\/$/, "")}/api/gmgn/search?q=${encodeURIComponent(q)}&chain=sol` : `/api/gmgn/search?q=${encodeURIComponent(q)}&chain=sol`;
    console.debug("[Navbar] token search url:", url);
    const res = await fetch(url);
    console.debug("[Navbar] token search status:", res.status);
    if (!res.ok) {
      setTokens([]);
      return;
    }
    const json = await res.json().catch(() => null);
    const list = json && json.data && Array.isArray(json.data.coins) && json.data.coins || Array.isArray(json) && json || Array.isArray(json?.coins) && json.coins || Array.isArray(json?.tokens) && json.tokens || Array.isArray(json?.results) && json.results || Array.isArray(json?.items) && json.items || Array.isArray(json?.data) && json.data || [];
    console.debug("[Navbar] parsed tokens:", Array.isArray(list) ? list.length : 0);
    setTokens(list.slice(0, 20));
  } catch (e) {
    setTokens([]);
  } finally {
    setLoading(false);
  }
}

async function fetchVaults(setVaults: (v: any[]) => void, setLoading: (v: boolean) => void) {
  setLoading(true);
  try {
    const base = process.env.NEXT_PUBLIC_API_URL ?? "";
    const url = base ? `${base.replace(/\/$/, "")}/api/engine/vaults/list` : `/api/engine/vaults/list`;
    console.debug("[Navbar] vaults url:", url);
    const res = await fetch(url);
    console.debug("[Navbar] vaults status:", res.status);
    if (!res.ok) {
      setVaults([]);
      return;
    }
    const json = await res.json().catch(() => null);
    const list = Array.isArray(json) ? json : json?.data && Array.isArray(json.data) ? json.data : Array.isArray(json?.vaults) ? json.vaults : [];
    console.debug("[Navbar] parsed vaults:", Array.isArray(list) ? list.length : 0);
    setVaults(list.slice(0, 20));
  } catch (e) {
    setVaults([]);
  } finally {
    setLoading(false);
  }
}
