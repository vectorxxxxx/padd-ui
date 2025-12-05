"use client";

import { TVChart } from "@/components/trading/TVChart";
import { Button } from '@/components/ui/button';
import { VaultCard } from "@/components/vaults/VaultCard";
import { useImageColors } from '@/hooks/useImageColors';
import makeCardStyle from '@/lib/ui/gradient';
import firebaseApp, { auth } from '@/src/lib/firebaseClient';
import { onAuthStateChanged } from 'firebase/auth';
import { ref as fbRef, getDatabase, off, onValue } from 'firebase/database';
import { Droplet, ExternalLink } from "lucide-react";
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from "react";

interface TokenPageProps {
    params: Promise<{ mint: string }> | { mint: string };
}

// Small helpers for image src and compact USD formatting (kept local to avoid cross-file imports)
function isRemoteUrl(u?: string | null) {
    return typeof u === 'string' && (u.startsWith('http://') || u.startsWith('https://'));
}

function getImageSrc(u?: string | null) {
    if (!u) return '';
    if (u.startsWith('data:') || u.startsWith('/')) return u;
    if (u.startsWith('//')) return `https:${u}`;
    if (isRemoteUrl(u)) return u;
    return u;
}

function formatCompactUSD(n?: number | null) {
    if (n === null || n === undefined) return '—';
    try {
        const s = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            notation: 'compact',
            maximumFractionDigits: 1,
        }).format(n);
        return s.replace(/K/g, 'k').replace(/M/g, 'm').replace(/B/g, 'b');
    } catch {
        return String(n);
    }
}

// Format dollar amounts using k/m/b/t suffixes with a leading $ sign.
// Defaults to 1 decimal place (e.g. $1.2k). Uses the existing formatSuffix helper.
function formatDollarSuffix(n?: number | string | null, decimals = 1) {
    if (n === null || n === undefined) return '—';
    const v = Number(n);
    if (Number.isNaN(v)) return '—';
    return `$${formatSuffix(v, decimals)}`;
}

const AVATAR_FALLBACK = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="100%" height="100%" fill="%23333"/><text x="50%" y="50%" font-size="18" text-anchor="middle" fill="%23fff" dy=".35em">?</text></svg>';

function truncateAddress(addr?: string, prefix = 6, suffix = 4) {
    if (!addr) return '';
    if (addr.length <= prefix + suffix + 3) return addr;
    return `${addr.slice(0, prefix)}...${addr.slice(-suffix)}`;
}

// Short relative time formatter (e.g. 2s, 4m, 3h, 2d)
function formatRelativeShort(ts?: number | string | null) {
    if (ts === null || ts === undefined) return '—';
    const n = Number(ts);
    if (Number.isNaN(n)) return '—';

    // Normalize to milliseconds. If value looks like seconds (smaller than 1e12)
    // multiply by 1000. Values already in ms (like Date.now()) will be > 1e12.
    let ms = n;
    if (ms < 1e12) ms = n * 1000;

    const diffMs = Date.now() - ms;
    if (diffMs < 0) return 'now';

    const s = Math.floor(diffMs / 1000);
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h`;
    const d = Math.floor(h / 24);
    if (d < 30) return `${d}d`;
    const mo = Math.floor(d / 30);
    if (mo < 12) return `${mo}mo`;
    const y = Math.floor(mo / 12);
    return `${y}y`;
}

// Format a numeric value to 4 decimal places, gracefully handling non-numeric inputs
function format4(n?: number | string | null) {
    if (n === null || n === undefined) return '—';
    const v = Number(n);
    if (Number.isNaN(v)) return '—';
    return v.toFixed(4);
}

// Format large numbers using k/m/b/t suffixes (lowercase). Accepts a `decimals`
// parameter to control how many decimals to show after the scaling. Default is 4.
function formatSuffix(n?: number | string | null, decimals = 4) {
    if (n === null || n === undefined) return '—';
    const v = Number(n);
    if (Number.isNaN(v)) return '—';
    const abs = Math.abs(v);
    if (abs >= 1e12) return (v / 1e12).toFixed(decimals) + 't';
    if (abs >= 1e9) return (v / 1e9).toFixed(decimals) + 'b';
    if (abs >= 1e6) return (v / 1e6).toFixed(decimals) + 'm';
    if (abs >= 1e3) return (v / 1e3).toFixed(decimals) + 'k';
    return v.toFixed(decimals);
}

function isLikelyAddress(s?: string) {
    if (!s || typeof s !== 'string') return false;
    // base58-like strings are long and contain only alphanumeric (no spaces)
    const cleaned = s.trim();
    if (cleaned.length < 20) return false;
    // if it contains spaces or punctuation it's likely a name
    if (/[^A-Za-z0-9]/.test(cleaned)) return false;
    // long and alphanumeric -> probably an address/mint
    return cleaned.length >= 30;
}

// lightweight heuristic to decide whether a returned `name` is a human-friendly
// token name (e.g. 'Padd Token') or something bogus that actually embeds the
// mint (e.g. '9H1GJv...pump') or truncation artifacts. We prefer real names in
// the header; if the name looks like it contains parts of the mint or contains
// explicit truncation markers we treat it as unusable.
function isUsableName(name?: string | null, mint?: string) {
    if (!name) return false;
    const s = String(name).trim();
    if (s.length === 0) return false;

    // explicit truncation markers (some services insert '...' when composing names)
    if (s.includes('...')) return false;

    // if the name contains a short prefix/suffix of the mint, it's likely derived
    // from the mint rather than a human-friendly name.
    if (mint && typeof mint === 'string') {
        try {
            const p = mint.slice(0, 6);
            const q = mint.slice(-4);
            if (p && s.toLowerCase().includes(p.toLowerCase())) return false;
            if (q && s.toLowerCase().includes(q.toLowerCase())) return false;
        } catch {
            // ignore
        }
    }

    // names made only of punctuation/short tokens are not useful
    if (/^[^A-Za-z0-9]{1,}$/.test(s)) return false;

    // if it's extremely long and looks like an address (alphanumeric only), reject
    if (/^[A-Za-z0-9]+$/.test(s) && s.length >= 30) return false;

    return true;
}

export default function TokenPage({ params }: TokenPageProps) {
    const resolvedParams = React.use(params as any) as { mint: string };
    const mint = decodeURIComponent(resolvedParams.mint);

    const [coin, setCoin] = useState<any | null>(null);
    const [trades, setTrades] = useState<any[]>([]);
    const [holders, setHolders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [vaultsForToken, setVaultsForToken] = useState<any[]>([]);
    const router = useRouter();
    const [userUid, setUserUid] = useState<string | null>(null);

    // derive accent colors from token image (same approach used elsewhere)
    const imgUrlForColors = getImageSrc(coin?.logo);
    const { colors: accentColors } = useImageColors(imgUrlForColors || null);
    const headerStyle = makeCardStyle(accentColors, { primaryAlpha: 0.12, secondaryAlpha: 0.04, borderAlpha: 0.14 });

    // derive a safe display name to avoid showing raw mint strings returned as `name`.
    // Prefer a human-friendly name, then symbol, and never show the mint itself
    // in the left title. If no usable name/symbol exists, fall back to a generic
    // label to avoid displaying a raw address in the title area.
    const displayName = (() => {
        const name = coin?.name?.toString();
        const symbol = coin?.symbol?.toString();

        if (isUsableName(name, mint)) return name as string;
        if (symbol && symbol.length > 0) return symbol;
        // if a name exists but wasn't considered usable, still show it (it's
        // better than showing the mint), otherwise show a generic label
        if (name && name.length > 0) return name;
        return 'Unknown Token';
    })();

    useEffect(() => {
        let mounted = true;
        setLoading(true);
        setError(null);

        let API_BASE = (typeof window !== "undefined" && (window as any).__NEXT_DATA__?.env?.NEXT_PUBLIC_API_URL)
            ? (window as any).__NEXT_DATA__.env.NEXT_PUBLIC_API_URL
            : (process && (process.env as any).NEXT_PUBLIC_API_URL) || "";

        // During local dev, if NEXT_PUBLIC_API_URL isn't set, default to the
        // running backend on localhost:5000 (the server listens on PORT or 5000).
        // This ensures the client actually talks to the standalone server rather
        // than the Next dev server which may return 404 for these API routes.
        if (!API_BASE && typeof window !== 'undefined' && window.location.hostname === 'localhost') {
            API_BASE = `${window.location.protocol}//${window.location.hostname}:5000`;
        }

        // Use the search endpoint as a fallback for lookups — search uses the
        // Puppeteer-backed path and is more reliable when the v3 lookup is
        // empty or blocked. The response shape is compatible (data.coins).
        const lookupUrl = API_BASE ? `${API_BASE}/api/gmgn/search?q=${encodeURIComponent(mint)}&chain=sol` : `/api/gmgn/search?q=${encodeURIComponent(mint)}&chain=sol`;
        const tradesUrl = API_BASE ? `${API_BASE}/api/gmgn/trades/${encodeURIComponent(mint)}?limit=100` : `/api/gmgn/trades/${encodeURIComponent(mint)}?limit=100`;
        // Do not enforce a client-side limit here; let the server decide how many
        // holders to return. The previous hard-coded `?limit=50` and `slice(0,50)`
        // caused the UI to truncate results. Removing the `limit` param means the
        // backend default (or explicit backend limit) will control the size.
        const holdersUrl = API_BASE ? `${API_BASE}/api/gmgn/holders/${encodeURIComponent(mint)}` : `/api/gmgn/holders/${encodeURIComponent(mint)}`;

        const POLL_INTERVAL = 3000;
        let pollTimer: any = null;

        // Perform lookup with retries before fetching trades/holders so the header
        // has the best chance to populate even if the lookup endpoint is slow.
        const fetchWithRetries = async (url: string, signal?: AbortSignal, attempts = 3, baseDelay = 400) => {
            let lastErr: any = null;
            for (let i = 0; i < attempts; i++) {
                // If the provided signal is already aborted, stop immediately
                if (signal && (signal as any).aborted) {
                    const abortErr: any = new Error('Aborted');
                    abortErr.name = 'AbortError';
                    throw abortErr;
                }

                try {
                    const res = await fetch(url, { signal });
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    const json = await res.json().catch(() => null);
                    return json;
                } catch (err: any) {
                    // If the fetch was aborted, rethrow immediately so callers can handle it
                    if (err && err.name === 'AbortError') throw err;

                    lastErr = err;
                    // Don't delay after the last attempt
                    if (i < attempts - 1) {
                        const delay = baseDelay * Math.pow(2, i);
                        // Wait but bail early if the signal is aborted during the delay
                        await new Promise((res) => {
                            const t = setTimeout(res, delay);
                            if (signal) {
                                const onAbort = () => {
                                    clearTimeout(t);
                                    res(undefined);
                                };
                                signal.addEventListener('abort', onAbort, { once: true });
                            }
                        });
                        // If aborted during sleep, surface an AbortError next loop check
                        if (signal && (signal as any).aborted) {
                            const abortErr: any = new Error('Aborted');
                            abortErr.name = 'AbortError';
                            throw abortErr;
                        }
                    }
                }
            }
            throw lastErr;
        };

        const fetchAll = async (signal?: AbortSignal) => {
            try {
                // First, try lookup with retries
                let lookupRes: any = null;
                try {
                    lookupRes = await fetchWithRetries(lookupUrl, signal, 3, 300);
                } catch (err: any) {
                    // If we were aborted, don't warn (this happens on unmount / new poll)
                    if (err && err.name === 'AbortError') {
                        // let outer flow handle aborts silently
                        return;
                    }
                    console.warn('[token page] lookup failed after retries', err);
                    lookupRes = null;
                }

                if (!mounted) return;

                // lookup -> coin (robust shapes)
                if (lookupRes && lookupRes.success && lookupRes.data && Array.isArray(lookupRes.data.coins) && lookupRes.data.coins.length > 0) {
                    setCoin(lookupRes.data.coins[0]);
                } else if (lookupRes && lookupRes.data && Array.isArray(lookupRes.data.coins) && lookupRes.data.coins.length > 0) {
                    setCoin(lookupRes.data.coins[0]);
                } else if (lookupRes && lookupRes.coins && Array.isArray(lookupRes.coins) && lookupRes.coins.length > 0) {
                    setCoin(lookupRes.coins[0]);
                }

                // Then fetch trades and holders concurrently (these are less critical
                // for the header so we don't block them on lookup retries)
                const [tradesRes, holdersRes] = await Promise.all([
                    fetch(tradesUrl, { signal }).then((r) => r.ok ? r.json().catch(() => null) : null).catch(() => null),
                    fetch(holdersUrl, { signal }).then((r) => r.ok ? r.json().catch(() => null) : null).catch(() => null),
                ]);

                // trades mapping -> robustly extract `history`
                if (tradesRes) {
                    try { console.debug && console.debug('[token page] tradesRes', tradesRes); } catch { }

                    const extractHistory = (r: any): any[] => {
                        if (!r) return [];
                        if (Array.isArray(r)) return r;
                        if (Array.isArray(r.history)) return r.history;
                        if (r.data) {
                            if (Array.isArray(r.data)) return r.data;
                            if (Array.isArray(r.data.history)) return r.data.history;
                            if (r.data.data) {
                                if (Array.isArray(r.data.data)) return r.data.data;
                                if (Array.isArray(r.data.data.history)) return r.data.data.history;
                            }
                        }
                        if (r.success && r.data) {
                            if (Array.isArray(r.data.history)) return r.data.history;
                            if (r.data.data && Array.isArray(r.data.data.history)) return r.data.data.history;
                        }
                        return [];
                    };

                    const items = extractHistory(tradesRes.data ?? tradesRes);
                    try { console.debug && console.debug('[token page] extracted trades count', items.length); } catch { }

                    const mapped = items.map((it: any) => ({
                        id: it.id ?? it.tx_hash ?? `${it.timestamp}-${Math.random()}`,
                        tx_hash: it.tx_hash ?? it.txHash ?? null,
                        event: it.event ?? it.type ?? null,
                        amount_usd: Number(it.amount_usd ?? it.amount_usd ?? it.amount_usd ?? 0),
                        quote_amount: it.quote_amount ?? it.quote_amount ?? it.quote_amount ?? it.quote_amount ?? '',
                        base_amount: it.base_amount ?? it.base_amount ?? it.base_amount ?? it.base_amount ?? '',
                        timestamp: typeof it.timestamp === 'number' ? it.timestamp : (typeof it.time === 'number' ? it.time : Date.now()),
                    }));

                    setTrades(mapped);
                }

                // holders mapping (best effort) - handle several envelope shapes
                if (holdersRes) {
                    const extractHolders = (r: any): any[] => {
                        if (!r) return [];
                        // common shapes: { success:true, data: { list: [...] } }
                        if (r.data) {
                            // r.data could itself be the array
                            if (Array.isArray(r.data)) return r.data;
                            // r.data.list
                            if (Array.isArray(r.data.list)) return r.data.list;
                            // r.data.holders
                            if (Array.isArray(r.data.holders)) return r.data.holders;
                            // nested envelope r.data.data
                            if (r.data.data) {
                                if (Array.isArray(r.data.data)) return r.data.data;
                                if (Array.isArray(r.data.data.list)) return r.data.data.list;
                                if (Array.isArray(r.data.data.holders)) return r.data.data.holders;
                            }
                        }
                        // fallback shapes
                        if (Array.isArray(r.list)) return r.list;
                        if (Array.isArray(r.holders)) return r.holders;
                        return [];
                    };

                    const hlist = extractHolders(holdersRes.data ?? holdersRes);
                    if (hlist && hlist.length > 0) setHolders(hlist);
                }

                setLoading(false);
            } catch (err: any) {
                if (!mounted) return;
                if (err?.name === 'AbortError') return;
                console.error("[token page] fetch error", err);
                setError(String(err?.message ?? err));
                setLoading(false);
            }
        };

        // Start an immediate fetch and then poll every POLL_INTERVAL
        const controller = new AbortController();
        fetchAll(controller.signal);
        pollTimer = setInterval(() => {
            // create a fresh controller for each poll to allow aborting if needed
            const c = new AbortController();
            fetchAll(c.signal).catch(() => { });
        }, POLL_INTERVAL);

        return () => {
            mounted = false;
            try { controller.abort(); } catch { }
            if (pollTimer) clearInterval(pollTimer);
        };

    }, [mint]);

    // Subscribe to vaults in Firebase Realtime DB and show vaults whose key
    // (the mint) matches the active token mint. This keeps the Available
    // PADD markets panel live-updated.
    useEffect(() => {
        let mounted = true;
        try {
            const db = getDatabase(firebaseApp as any);
            const vaultsRef = fbRef(db, '/vaults');
            const mintLower = String(mint).toLowerCase();

            const listener = (snap: any) => {
                if (!mounted) return;
                const obj = snap.val() || {};
                const list = Object.keys(obj).map((k) => ({ id: String(k), ...(obj as any)[k] }));
                try { console.debug && console.debug('[token page] vaults total (realtime)', list.length, list.slice(0, 3)); } catch { }
                const filtered = list.filter((v: any) => {
                    try { return v && String(v.id).toLowerCase() === mintLower; } catch { return false; }
                });
                try { console.debug && console.debug('[token page] vaults filtered (realtime)', filtered.length, filtered.map((x: any) => x.id).slice(0, 5)); } catch { }
                setVaultsForToken(filtered);
            };

            onValue(vaultsRef, listener);

            return () => {
                mounted = false;
                try { off(vaultsRef); } catch { }
            };
        } catch (err) {
            // if realtime subscription fails, fall back to empty list
            setVaultsForToken([]);
            return () => { mounted = false; };
        }
    }, [mint]);

    useEffect(() => {
        const unsub = onAuthStateChanged(auth, (u) => setUserUid(u ? u.uid : null));
        return () => unsub();
    }, []);

    return (
        <div className="space-y-6">

            {/* Token identity: avatar, parsed name, ticker and market cap, plus mint (copyable) */}
            <div className="rounded-2xl border border-border/60 bg-panel/60 p-4" style={headerStyle as React.CSSProperties}>
                <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                        {coin?.logo ? (
                            <img
                                src={getImageSrc(coin.logo)}
                                alt={coin?.name ?? coin?.symbol ?? 'token'}
                                className="h-12 w-12 rounded-full flex-shrink-0"
                                loading="lazy"
                                onError={(e) => {
                                    const img = e.currentTarget as HTMLImageElement;
                                    img.onerror = null;
                                    img.src = AVATAR_FALLBACK;
                                }}
                            />
                        ) : (
                            <div className="h-12 w-12 rounded-full bg-border/40 flex-shrink-0" />
                        )}

                        <div className="min-w-0">
                            <h1 className="truncate text-lg font-semibold">{displayName}</h1>
                            <div className="mt-1 flex items-center gap-3 text-sm text-muted-foreground">
                                <span className="uppercase">{(coin?.symbol ?? '').toUpperCase() || '—'}</span>
                                <span className="text-muted-foreground">•</span>
                                <div className="flex items-baseline gap-2">
                                    <div className="text-sm font-medium">{formatCompactUSD(coin?.market_cap ?? coin?.usd_market_cap ?? coin?.mcap ?? coin?.mcp ?? null)}</div>
                                    <div className="text-xs text-muted-foreground">MC</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="text-xs text-muted-foreground break-words max-w-[320px]" title={mint}>{truncateAddress(mint)}</div>
                        <button
                            className="text-xs px-2 py-1 rounded-md border border-border/40 text-muted-foreground hover:bg-muted/5"
                            onClick={async () => {
                                try {
                                    await navigator.clipboard.writeText(mint);
                                } catch {
                                    // ignore
                                }
                            }}
                            aria-label={`Copy mint ${mint}`}
                            title="Copy mint to clipboard"
                        >
                            Copy
                        </button>
                    </div>
                </div>

                <div className="grid gap-6 grid-cols-1 md:grid-cols-3">
                    {/* Trades card (styled identical to Chart card) */}
                    <div className="rounded-2xl border border-border/60 bg-panel/60 p-4 w-full flex flex-col" style={{ aspectRatio: '1 / 1' }}>
                        <div className="flex items-center justify-between px-3 py-1">
                            <p className="text-sm font-semibold text-muted-foreground">Trades</p>
                            <div className="text-sm text-muted-foreground">{trades.length} fills</div>
                        </div>
                        <div className="mt-2 flex-1 min-h-0">
                            <div className="h-full border border-border/60 bg-panel/60 overflow-y-auto">
                                <div className="h-full divide-y divide-border/40 overflow-y-auto">
                                    {trades.length === 0 ? (
                                        <div className="p-3 text-sm text-muted-foreground">No trades available.</div>
                                    ) : (
                                        trades.map((t: any) => {
                                            // Normalize side/event values to support various backend shapes
                                            const rawSide = (t.event ?? t.type ?? t.side ?? '') || '';
                                            const side = String(rawSide).toLowerCase();
                                            const isBuy = side === 'buy' || side === 'bid' || side === 'b';
                                            const isSell = side === 'sell' || side === 'ask' || side === 'a' || side === 's';

                                            // Debug: surface runtime values for diagnosis
                                            try { console.debug && console.debug('[token page] trade side', { id: t.id, rawSide, side, tEvent: t.event }); } catch { }

                                            // Use project theme colors (success/destructive) for reliable coloring
                                            // Use stronger opacity so the row color is visible against the panel background
                                            const bgClass = isBuy ? 'bg-success/20 hover:bg-success/30' : isSell ? 'bg-destructive/20 hover:bg-destructive/30' : '';
                                            return (
                                                // grid with a fixed left column for the timestamp and a flexible right
                                                // column for the numbers so values align neatly to the right.
                                                <div key={t.id} className={`grid items-center px-2 py-2 text-sm ${bgClass}`} style={{ gridTemplateColumns: '48px minmax(72px, auto) minmax(0, 1fr) 28px' }}>
                                                    <div className="text-[11px] leading-tight text-muted-foreground text-left pr-1 whitespace-nowrap">{formatRelativeShort(t.timestamp)}</div>

                                                    {/* Amount column: fixed-ish width so dollar amounts align */}
                                                    <div className={`text-xs font-semibold text-left pr-2 whitespace-nowrap min-w-[72px] ${isBuy ? 'text-success' : isSell ? 'text-destructive' : ''}`}>{formatDollarSuffix(Number(t.amount_usd ?? 0))}</div>

                                                    {/* Quote/base column: flexible, truncates if needed + visible BUY/SELL badge */}
                                                    <div className="text-xs text-muted-foreground truncate flex items-center gap-2">
                                                        <div className="truncate">{formatSuffix(t.quote_amount)} • {formatSuffix(t.base_amount, 1)}</div>
                                                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${isBuy ? 'bg-success/20 text-success' : isSell ? 'bg-destructive/20 text-destructive' : 'bg-muted/10 text-muted-foreground'}`}>{isBuy ? 'BUY' : isSell ? 'SELL' : '—'}</span>
                                                    </div>

                                                    {/* Icon column */}
                                                    <div className="flex items-center justify-center">
                                                        {(t.tx_hash || t.id) && (
                                                            <a
                                                                href={`https://solscan.io/tx/${t.tx_hash ?? t.id}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="text-muted-foreground hover:text-foreground"
                                                                title="Open on Solscan"
                                                            >
                                                                <ExternalLink className="h-4 w-4" />
                                                            </a>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Chart card */}
                    <div className="rounded-2xl border border-border/60 bg-panel/60 p-4 w-full flex flex-col" style={{ aspectRatio: '1 / 1' }}>
                        <div className="flex items-center justify-between px-3 py-1">
                            <p className="text-sm font-semibold text-muted-foreground">Chart</p>
                        </div>
                        <div className="mt-2 flex-1 min-h-0">
                            {coin ? (
                                <div className="h-full border border-border/60 bg-panel/60 overflow-y-auto">
                                    <div className="h-full">
                                        <TVChart symbol={(coin.symbol ?? mint).toUpperCase()} />
                                    </div>
                                </div>
                            ) : (
                                <div className="h-full border border-border/60 bg-panel/60 p-0 text-sm text-muted-foreground">Loading chart…</div>
                            )}
                        </div>
                    </div>

                    {/* Holders card (styled identical to Chart card) */}
                    <div className="rounded-2xl border border-border/60 bg-panel/60 p-4 w-full flex flex-col" style={{ aspectRatio: '1 / 1' }}>
                        <div className="flex items-center justify-between px-3 py-1">
                            <p className="text-sm font-semibold text-muted-foreground">Top 20 holders</p>
                        </div>
                        <div className="mt-2 flex-1 min-h-0">
                            <div className="h-full border border-border/60 bg-panel/60 overflow-y-auto">
                                <div className="h-full divide-y divide-border/40 overflow-y-auto">
                                    {holders.length === 0 ? (
                                        <div className="p-3 text-sm text-muted-foreground">No holders available.</div>
                                    ) : (
                                        holders.map((h: any, idx: number) => {
                                            const id = h.account_address ?? h.address ?? `${h.address}-${Math.random()}`;
                                            return (
                                                <div key={id} className="grid items-center px-2 py-2 text-sm" style={{ gridTemplateColumns: '1fr minmax(0,96px) 28px' }}>
                                                    <div className="text-xs text-muted-foreground truncate flex items-center gap-2">
                                                        <span className="truncate">{truncateAddress(h.address ?? h.account_address)}</span>
                                                        {idx === 0 && (
                                                            <span title="Token liquidity pool" role="img" aria-label="Token liquidity pool">
                                                                <Droplet className="h-3 w-3 text-muted-foreground" />
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-xs font-medium text-right">{formatSuffix(h.amount_cur)}</div>
                                                    <div className="flex items-center justify-center">
                                                        {(h.account_address || h.address) && (
                                                            <a
                                                                href={`https://solscan.io/account/${h.account_address ?? h.address}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="text-muted-foreground hover:text-foreground"
                                                                title="Open holder on Solscan"
                                                            >
                                                                <ExternalLink className="h-4 w-4" />
                                                            </a>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Available markets panel */}
            <div className="rounded-2xl border border-border/60 bg-panel/60 p-4 w-full flex flex-col" style={{ height: '50vh' }}>
                <div className="flex items-center justify-between px-1 py-1">
                    <p className="text-sm font-semibold text-muted-foreground">Available Padd markets for {(coin?.symbol ?? mint).toString().toUpperCase()}</p>
                </div>
                <div className="mt-2 flex-1 overflow-y-auto p-3">
                    {vaultsForToken.length === 0 ? (
                        <div className="text-sm text-muted-foreground space-y-3">
                            <div>No PADDs available for this token.</div>
                            <div>
                                <Button onClick={() => router.push(`/vaults/create?mint=${encodeURIComponent(mint)}`)}>
                                    Create its first PADD
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="grid gap-4 md:grid-cols-2">
                            {vaultsForToken.map((v: any) => (
                                <VaultCard key={v.id} vault={v} isCreator={Boolean(v.creator && userUid && String(v.creator) === String(userUid))} />
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {error && <div className="text-sm text-rose-500">{error}</div>}
        </div>
    );
}
