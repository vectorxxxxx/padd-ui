"use client";

import { Number as FormatNumber } from '@/components/common/Number';
import { OrderForm } from '@/components/trading/OrderForm';
import { Button } from '@/components/ui/button';
import { VaultCard } from '@/components/vaults/VaultCard';
import { toast } from '@/hooks/use-toast';
import { formatFromSmallest, getDecimalsForMint } from '@/lib/jupiter';
import firebaseApp, { auth } from '@/src/lib/firebaseClient';
import { getIdToken, onAuthStateChanged } from 'firebase/auth';
import { ref as fbRef, getDatabase, off, onValue } from 'firebase/database';
import { useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';

interface VaultPageProps {
    // Relaxed to `any` to avoid Next's PageProps constraint mismatch
    // (quick workaround so build can complete).
    params: any;
}

export default function VaultDetailPage({ params }: VaultPageProps) {
    const resolved = React.use(params as any) as { mint: string };
    const mint = decodeURIComponent(resolved.mint);
    const [vault, setVault] = useState<any | null>(null);
    const [loading, setLoading] = useState(true);
    const [priceUsd, setPriceUsd] = useState<number | null>(null);
    const [baseCurrencyPriceUsd, setBaseCurrencyPriceUsd] = useState<number | null>(null);
    const [supplyGot, setSupplyGot] = useState<number | null>(null);
    const [userUid, setUserUid] = useState<string | null>(null);
    const [trades, setTrades] = useState<any[] | null>(null);
    const [closingIds, setClosingIds] = useState<Record<string, boolean>>({});
    const router = useRouter();

    useEffect(() => {
        const unsubAuth = onAuthStateChanged(auth, (u) => setUserUid(u ? u.uid : null));
        return () => unsubAuth();
    }, []);

    // Subscribe to the current user's trades and filter by this vault
    useEffect(() => {
        if (!userUid) {
            setTrades(null);
            return;
        }
        let mounted = true;
        try {
            const db = getDatabase(firebaseApp as any);
            const tref = fbRef(db, `/trades/${userUid}`);
            const listener = (snap: any) => {
                if (!mounted) return;
                const val = snap.val() || {};
                const arr = Object.keys(val).map((k) => ({ id: k, ...(val[k] || {}) }));
                const filtered = arr.filter((t) => String(t.vaultId) === String(mint));
                // sort by createdAt descending
                filtered.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
                setTrades(filtered);
            };
            onValue(tref, listener);
            return () => {
                mounted = false;
                try { off(tref); } catch { }
            };
        } catch (err) {
            setTrades([]);
            return;
        }
    }, [userUid, mint]);

    useEffect(() => {
        let mounted = true;
        try {
            const db = getDatabase(firebaseApp as any);
            const vref = fbRef(db, `/vaults/${mint}`);
            const listener = (snap: any) => {
                if (!mounted) return;
                const val = snap.val();
                setVault(val || null);
                setLoading(false);
            };
            onValue(vref, listener);
            return () => {
                mounted = false;
                try { off(vref); } catch { };
            };
        } catch (err) {
            setVault(null);
            setLoading(false);
            return () => { };
        }
    }, [mint]);

    // Fetch token price from GMGN-backed search endpoint (best-effort)
    useEffect(() => {
        let mounted = true;
        let timer: number | null = null;
        const fetchPrice = async () => {
            try {
                const base = typeof window !== 'undefined' && (window as any).__NEXT_DATA__?.env?.NEXT_PUBLIC_API_URL
                    ? (window as any).__NEXT_DATA__.env.NEXT_PUBLIC_API_URL
                    : (process && (process.env as any).NEXT_PUBLIC_API_URL) || '';
                const url = base ? `${base.replace(/\/$/, '')}/api/gmgn/search?q=${encodeURIComponent(mint)}&chain=sol` : `/api/gmgn/search?q=${encodeURIComponent(mint)}&chain=sol`;
                const res = await fetch(url);
                if (!res.ok) return;
                const json = await res.json().catch(() => null);
                const coins = (json && json.data && Array.isArray(json.data.coins) && json.data.coins) || (Array.isArray(json) && json) || (Array.isArray(json?.coins) && json.coins) || [];
                const coin = coins[0];
                if (!coin) return;
                const p = extractPriceFromCoin(coin);
                if (mounted && p != null) setPriceUsd(p);
            } catch (err) {
                // ignore errors
            }
        };

        // initial fetch + poll every 5s (reduced rate to avoid rate limits)
        fetchPrice();
        timer = window.setInterval(fetchPrice, 5000);

        return () => {
            mounted = false;
            if (timer) clearInterval(timer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mint]);

    // Fetch base currency price (e.g., SOL) from server price endpoint
    useEffect(() => {
        const symbol = (() => {
            try {
                const cur = vault?.currency ? String(vault.currency).toUpperCase() : null;
                return cur;
            } catch {
                return null;
            }
        })();
        if (!symbol || ['USD', 'USDC', 'USDT'].includes(symbol)) {
            setBaseCurrencyPriceUsd(1);
            return;
        }
        if (!['SOL', 'ETH', 'BTC'].includes(symbol)) {
            setBaseCurrencyPriceUsd(null);
            return;
        }
        let cancelled = false;
        const fetchBase = async () => {
            try {
                const base = typeof window !== 'undefined' && (window as any).__NEXT_DATA__?.env?.NEXT_PUBLIC_API_URL
                    ? (window as any).__NEXT_DATA__.env.NEXT_PUBLIC_API_URL
                    : (process && (process.env as any).NEXT_PUBLIC_API_URL) || '';
                const url = base ? `${base.replace(/\/$/, '')}/api/prices/${symbol.toLowerCase()}` : `/api/prices/${symbol.toLowerCase()}`;
                const res = await fetch(url);
                if (!res.ok) return;
                const json = await res.json().catch(() => null);
                const p = (json && json.data && json.data.price) ? Number(json.data.price) : (json && json.price) ? Number(json.price) : null;
                if (!Number.isFinite(p)) return;
                if (!cancelled) setBaseCurrencyPriceUsd(p);
            } catch {
                // ignore
            }
        };
        fetchBase();
        return () => { cancelled = true; };
    }, [vault?.currency]);

    const vaultCapitalUsd = useMemo(() => {
        if (!vault) return null;
        const cur = vault?.currency ? String(vault.currency).toUpperCase() : null;
        // If the vault currency is USD-like, prefer explicit tvlUsd/tvl
        if (cur && ['USD', 'USDC', 'USDT'].includes(cur)) {
            const raw = vault?.tvlUsd ?? vault?.tvl ?? null;
            const n = Number(raw);
            return Number.isFinite(n) ? n : null;
        }
        // For SOL or other crypto-denominated vaults, convert tvlSol -> USD using baseCurrencyPriceUsd
        const solAmount = Number(vault?.tvlSol ?? vault?.tvl ?? 0);
        if (!Number.isFinite(solAmount)) return null;
        if (!baseCurrencyPriceUsd || baseCurrencyPriceUsd <= 0) return null;
        return solAmount * baseCurrencyPriceUsd;
    }, [vault?.currency, vault?.tvlSol, vault?.tvlUsd, vault?.tvl, baseCurrencyPriceUsd]);

    const vaultTvlSolForUtil = useMemo(() => {
        if (!vault) return 0;
        // prefer explicit tvlSol; if missing and we have tvlUsd + base price, derive tvlSol
        const rawSol = vault?.tvlSol;
        if (typeof rawSol === 'number') return rawSol;
        const tvlUsd = typeof vault?.tvlUsd === 'number' ? vault.tvlUsd : (typeof vault?.tvl === 'number' ? vault.tvl : null);
        if (tvlUsd != null && baseCurrencyPriceUsd && baseCurrencyPriceUsd > 0) {
            return tvlUsd / baseCurrencyPriceUsd;
        }
        return 0;
    }, [vault?.tvlSol, vault?.tvlUsd, vault?.tvl, baseCurrencyPriceUsd]);

    function extractPriceFromCoin(c: any): number | null {
        if (!c) return null;
        const candidates = [
            c.price_usd, c.priceUsd, c.price, c.usd_price, c.last_price_usd, c.price_usd_display,
            c.market_price, c.price_usd_native
        ];
        for (const v of candidates) {
            if (v === null || v === undefined) continue;
            const n = Number(v);
            if (!Number.isNaN(n) && n > 0) return n;
        }
        try {
            if (c.data && typeof c.data.price === 'number') return c.data.price;
        } catch { }
        return null;
    }

    const isCreator = Boolean(vault && vault.creatorUid && userUid && String(vault.creatorUid) === String(userUid));
    const [debugVals, setDebugVals] = useState<any>({});

    const SOL_MINT = 'So11111111111111111111111111111111111111112';
    const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
    const USDT_MINT = 'Es9vMFrzaCERmJfrg7Xwq2c4f7XW9v3rG6hXb8b1k8';

    // Poll common debug sources (window globals, localStorage) for matching keys
    useEffect(() => {
        let mounted = true;
        const handleEvent = (e: any) => {
            try {
                const d = e && e.detail ? e.detail : null;
                if (!d) return;
                // merge known debug fields into debugVals for immediate UI update
                setDebugVals((prev: any) => {
                    let changed = false;
                    const next: any = { ...prev };
                    for (const [k, v] of Object.entries(d)) {
                        if (next[k] !== v) {
                            next[k] = v;
                            changed = true;
                        }
                    }
                    return changed ? next : prev;
                });
            } catch (err) { }
        };
        const read = () => {
            try {
                const out: any = {};
                // try several common sources
                const w = typeof window !== 'undefined' ? (window as any) : null;
                const tryParse = (v: any) => {
                    if (v == null) return null;
                    if (typeof v === 'string') {
                        try { return JSON.parse(v); } catch { return v; }
                    }
                    return v;
                };

                const sources = [
                    tryParse(w?.__JUP_DEBUG),
                    tryParse(w?.jupDebug),
                    tryParse(localStorage.getItem('jupDebug')),
                    tryParse(localStorage.getItem('padd_debug')),
                ];

                // direct keys in localStorage
                const directKeys = [
                    'finalBuyAmount', 'finalCollateral', 'finalInMint', 'finalOutMint',
                    'final_buy_amount', 'final_collateral', 'final_in_mint', 'final_out_mint',
                    'supplyGot', 'supplyGotSmallest'
                ];
                for (const k of directKeys) {
                    const v = localStorage.getItem(k);
                    if (v != null) out[k] = tryParse(v) ?? v;
                }

                for (const s of sources) {
                    if (!s) continue;
                    // shallow copy known fields if present
                    const keys = ['finalBuyAmount', 'finalCollateral', 'finalInMint', 'finalOutMint', 'inMint', 'outMint', 'outAmountBigInt', 'inAmountSmallest'];
                    for (const k of keys) {
                        if (s[k] != null && out[k] == null) out[k] = s[k];
                    }
                    // If a raw Jupiter response is present, derive supplyGot from outAmount
                    const deriveFromJupResponse = (resp: any) => {
                        if (!resp) return null;
                        const rawOut = resp.outAmount ?? resp.out_amount ?? resp.otherAmountThreshold ?? null;
                        const route = Array.isArray(resp.routePlan) ? resp.routePlan : null;
                        const routeOut = route && route.length ? route[route.length - 1]?.swapInfo?.outputMint : null;
                        const outMint = resp.outputMint ?? resp.outMint ?? routeOut ?? null;
                        if (rawOut == null) return null;
                        const outAmountSmallest = String(rawOut);
                        const decimals = getDecimalsForMint(outMint ?? undefined);
                        const supplyGotHuman = formatFromSmallest(outAmountSmallest, decimals);
                        return {
                            supplyGotSmallest: outAmountSmallest,
                            supplyGot: supplyGotHuman,
                            outMint: outMint ?? undefined,
                            finalOutMint: outMint ?? undefined,
                        };
                    };
                    const derived = deriveFromJupResponse(s);
                    if (derived) {
                        for (const [k, v] of Object.entries(derived)) {
                            if (v != null && out[k] == null) out[k] = v;
                        }
                    }
                }

                if (mounted) setDebugVals(out);
            } catch (err) {
                // ignore
            }
        };

        read();
        // listen for same-tab immediate updates
        if (typeof window !== 'undefined') window.addEventListener('padd:debug-update', handleEvent as any);
        const t = window.setInterval(read, 1000);
        return () => { mounted = false; clearInterval(t); if (typeof window !== 'undefined') window.removeEventListener('padd:debug-update', handleEvent as any); };
    }, []);

    // Derive supply got from price and collateral (no Jupiter dependency)
    useEffect(() => {
        try {
            const fromLocal = (key: string) => {
                try { return localStorage.getItem(key); } catch { return null; }
            };
            const symbol = (() => {
                try {
                    const cur = vault?.currency ? String(vault.currency).toUpperCase() : null;
                    return cur;
                } catch {
                    return null;
                }
            })();
            const leverage = (() => {
                const l = debugVals.leverage ?? fromLocal('leverage');
                const n = Number(l);
                return Number.isFinite(n) && n > 0 ? n : 1;
            })();
            const contractAmount = debugVals.finalBuyAmount ?? debugVals.final_buy_amount ?? fromLocal('finalBuyAmount') ?? fromLocal('final_buy_amount') ?? null;
            const rawCollateral = debugVals.finalCollateral ?? debugVals.final_collateral ?? debugVals.collateral ?? fromLocal('finalCollateral') ?? fromLocal('final_collateral') ?? fromLocal('collateral') ?? null;

            // If contract amount is present (as shown in contracts tab), prefer that directly
            if (contractAmount != null && contractAmount !== '') {
                const num = Number(contractAmount);
                if (Number.isFinite(num)) setSupplyGot(num);
                try { localStorage.setItem('supplyGot', String(contractAmount)); } catch { }
                return;
            }

            if (rawCollateral == null || priceUsd == null) return;
            const collateralNum = Number(rawCollateral);
            if (!Number.isFinite(collateralNum)) return;

            // Determine USD value of collateral based on vault currency
            let basePrice = baseCurrencyPriceUsd;
            const isUsdStable = symbol && ['USD', 'USDC', 'USDT'].includes(symbol);
            if (isUsdStable) basePrice = 1;
            if (!basePrice || basePrice <= 0) return;
            if (priceUsd <= 0) return;

            let collateralUsd: number;
            if (isUsdStable) {
                collateralUsd = collateralNum; // already USD
            } else if (symbol && ['SOL', 'ETH', 'BTC'].includes(symbol)) {
                collateralUsd = collateralNum * basePrice;
            } else {
                collateralUsd = collateralNum; // fallback assume USD
            }
            const supplyGotHuman = (collateralUsd * leverage) / priceUsd;
            if (!Number.isFinite(supplyGotHuman)) return;
            setSupplyGot(supplyGotHuman);

            try { localStorage.setItem('supplyGot', String(supplyGotHuman)); } catch { }
        } catch (err) {
            // ignore
        }
    }, [baseCurrencyPriceUsd, debugVals, priceUsd, vault?.currency]);

    // Debug: detect what element is on top of Close buttons and log computed styles
    useEffect(() => {
        try {
            if (typeof window === 'undefined') return;
            // run shortly after render
            const t = window.setTimeout(() => {
                try {
                    const buttons = Array.from(document.querySelectorAll('button')) as HTMLButtonElement[];
                    const closeBtns = buttons.filter(b => (b.innerText || '').trim().toLowerCase().includes('close'));
                    closeBtns.forEach((btn, i) => {
                        const r = btn.getBoundingClientRect();
                        const cx = Math.round(r.left + r.width / 2);
                        const cy = Math.round(r.top + r.height / 2);
                        const top = document.elementFromPoint(cx, cy) as HTMLElement | null;
                        console.group(`[DEBUG][CloseButton] #${i}`);
                        console.log('button', btn);
                        console.log('boundingRect', r);
                        console.log('elementFromPoint at center', top);
                        if (top && top !== btn) {
                            console.log('top tag/class/id', top.tagName, top.className, top.id);
                        }
                        try {
                            const csBtn = window.getComputedStyle(btn);
                            console.log('button computed pointer-events, z-index, visibility, opacity:', csBtn.pointerEvents, csBtn.zIndex, csBtn.visibility, csBtn.opacity);
                            if (top) {
                                const csTop = window.getComputedStyle(top);
                                console.log('top element computed pointer-events, z-index, visibility, opacity:', csTop.pointerEvents, csTop.zIndex, csTop.visibility, csTop.opacity);
                            }
                        } catch (e) { console.warn('computed style failed', e); }
                        console.groupEnd();
                    });
                } catch (e) {
                    console.warn('[DEBUG] close button detection failed', e);
                }
            }, 250);
            return () => clearTimeout(t);
        } catch (e) { }
    }, [trades]);

    return (
        <div className="space-y-6">
            <header>
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Vault</p>
                <div className="flex items-baseline gap-3">
                    <h1 className="text-2xl font-semibold">Vault {mint.slice(0, 6)}…{mint.slice(-4)}</h1>
                    {priceUsd != null ? (
                        <span className="text-sm font-medium text-muted-foreground">{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 5, maximumFractionDigits: 5 }).format(priceUsd)}</span>
                    ) : null}
                </div>
            </header>

            <div>
                {loading ? (
                    <div className="rounded-2xl border border-border/60 bg-panel/60 p-4">Loading vault…</div>
                ) : vault ? (
                    <div className="space-y-4">
                        <VaultCard vault={{ id: mint, name: vault.name || vault.displayName || mint, symbol: vault.symbol || '', tvl: vaultCapitalUsd ?? 0, utilization: ((vault.totalBorrowsSol || 0) / (vaultTvlSolForUtil || 1)) || 0, apr: (vault.params?.feeBps || 0) / 10000, status: vault.status === 'ACTIVE' ? 'open' : (vault.status || 'paused'), creator: vault.creatorUid || '', guardRails: [vault.params || {}] }} isCreator={isCreator} />

                        <div>
                            {isCreator ? (
                                <div className="flex gap-2">
                                    <Button onClick={() => router.push(`/vaults/${encodeURIComponent(mint)}`)}>Manage Vault</Button>
                                    <Button variant="outline" onClick={() => router.push(`/vaults/${encodeURIComponent(mint)}?action=deposit`)}>Deposit</Button>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <p className="text-sm text-muted-foreground">Trade this vault</p>
                                    <OrderForm
                                        symbol={(vault.name || mint).toString()}
                                        prefillSize={supplyGot ?? undefined}
                                        collateralSymbol={vault?.currency}
                                        capitalUsd={vaultCapitalUsd}
                                        baseCurrencyPriceUsd={baseCurrencyPriceUsd}
                                        entryPriceUsd={priceUsd}
                                        solPriceUsd={baseCurrencyPriceUsd}
                                        vaultMode={true}
                                        supplyGot={supplyGot ?? null}
                                    />
                                </div>
                            )}
                        </div>
                        {/* Trades section: show current user's trades for this vault */}
                        <div>
                            <h2 className="mt-6 mb-2 text-sm font-semibold">Your Trades</h2>
                            {!userUid ? (
                                <div className="rounded-2xl border border-border/60 bg-panel/60 p-4 text-sm text-muted-foreground">Sign in to view your trades for this vault.</div>
                            ) : trades === null ? (
                                <div className="rounded-2xl border border-border/60 bg-panel/60 p-4">Loading trades…</div>
                            ) : trades.length === 0 ? (
                                <div className="rounded-2xl border border-border/60 bg-panel/60 p-4 text-sm text-muted-foreground">No trades yet for this vault.</div>
                            ) : (
                                <div className="rounded-2xl border border-border/60 bg-panel/60 p-2">
                                    <div className="divide-y">
                                        {trades.map((t) => (
                                            <div key={t.id || `${t.createdAt}-${t.side}`} className="flex items-center justify-between p-3">
                                                <div className="flex-1">
                                                    <div className={`text-sm font-medium ${String(t.side).toLowerCase() === 'long' ? 'text-emerald-400' : String(t.side).toLowerCase() === 'short' ? 'text-rose-400' : ''}`}>
                                                        {t.side?.toUpperCase() ?? 'TRADE'} {t.leverage != null && Number.isFinite(Number(t.leverage)) ? <span className="ml-2 text-muted-foreground"><FormatNumber value={Number(t.leverage)} format="number" />x</span> : null}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">{t.vaultId ? `${String(t.vaultId).slice(0, 6)}…${String(t.vaultId).slice(-4)}` : ''} · {t.createdAt ? new Date(t.createdAt).toLocaleString() : ''}</div>
                                                </div>
                                                <div className="ml-4 text-right">
                                                    <div className="text-xs text-muted-foreground">Supply</div>
                                                    <div className="text-sm font-semibold">{t.supplyGot != null ? Number(t.supplyGot).toLocaleString() : '-'}</div>
                                                </div>
                                                <div className="ml-4 text-right">
                                                    <div className="text-xs text-muted-foreground">Collateral</div>
                                                    <div className="text-sm font-semibold">{t.collateralUsd != null ? `$${Number(t.collateralUsd).toFixed(2)}` : '-'}</div>
                                                </div>
                                                <div className="ml-4 text-right">
                                                    <div className="text-xs text-muted-foreground">Fees</div>
                                                    <div className="text-sm font-semibold">{t.feesUsd != null && Number.isFinite(Number(t.feesUsd)) ? (<FormatNumber value={Number(t.feesUsd)} format="usd" />) : '-'}</div>
                                                </div>
                                                <div className="ml-4 text-right">
                                                    <div className="text-xs text-muted-foreground">Position Value</div>
                                                    {priceUsd != null && t.supplyGot != null && Number.isFinite(Number(t.supplyGot)) ? (
                                                        <div className="text-sm font-semibold">
                                                            <FormatNumber value={Number(t.supplyGot) * Number(priceUsd)} format="usd" />
                                                        </div>
                                                    ) : (
                                                        <div className="text-xs text-muted-foreground">n/a</div>
                                                    )}
                                                </div>
                                                <div className="ml-4">
                                                    {/* show posId for debug/visibility */}
                                                    {t.posId ? <div className="text-[10px] font-mono text-muted-foreground mb-1">posId: {String(t.posId).slice(0, 8)}…</div> : null}
                                                    {/* Close button: only enabled if a server posId exists */}
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="relative z-10"
                                                        style={{ pointerEvents: 'auto', outline: '2px solid rgba(255,0,0,0.25)' }}
                                                        onClick={async (e) => {
                                                            try { e?.stopPropagation?.(); } catch { }
                                                            console.debug('[Vault][Close] clicked', { t });
                                                            try {
                                                                if (!auth.currentUser) {
                                                                    toast({ title: 'Sign in required', variant: 'destructive' });
                                                                    return;
                                                                }
                                                                if (!t.posId) {
                                                                    toast({ title: 'Position not available', description: 'This trade does not have a linked position id.', variant: 'destructive' });
                                                                    return;
                                                                }
                                                                const id = t.id || String(t.createdAt || '');
                                                                setClosingIds((s) => ({ ...s, [id]: true }));
                                                                const idToken = await getIdToken(auth.currentUser);
                                                                const base = typeof window !== 'undefined' && (window as any).__NEXT_DATA__?.env?.NEXT_PUBLIC_API_URL
                                                                    ? (window as any).__NEXT_DATA__.env.NEXT_PUBLIC_API_URL
                                                                    : (process && (process.env as any).NEXT_PUBLIC_API_URL) || '';
                                                                const url = base ? `${base.replace(/\/$/, '')}/api/engine/close-long` : `/api/engine/close-long`;
                                                                const body: any = { mint, posId: t.posId };
                                                                if (priceUsd != null) body.markUsd = priceUsd;
                                                                const res = await fetch(url, {
                                                                    method: 'POST',
                                                                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
                                                                    body: JSON.stringify(body)
                                                                });
                                                                if (!res.ok) {
                                                                    const json = await res.json().catch(() => null);
                                                                    toast({ title: 'Close failed', description: (json && json.error) || `HTTP ${res.status}`, variant: 'destructive' });
                                                                } else {
                                                                    toast({ title: 'Close submitted', description: 'The position close was requested.' });
                                                                }
                                                            } catch (err) {
                                                                console.error('close position error', err);
                                                                toast({ title: 'Close failed', description: String(err), variant: 'destructive' });
                                                            } finally {
                                                                const id = t.id || String(t.createdAt || '');
                                                                setClosingIds((s) => { const n = { ...s }; delete n[id]; return n; });
                                                            }
                                                        }}
                                                        disabled={!t.posId || Boolean(closingIds[t.id || String(t.createdAt || '')])}
                                                    >
                                                        {Boolean(closingIds[t.id || String(t.createdAt || '')]) ? 'Closing…' : 'Close'}
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        {/* Debug card removed */}
                    </div>
                ) : (
                    <div className="rounded-2xl border border-border/60 bg-panel/60 p-4">Vault not found.</div>
                )}
            </div>
        </div>
    );
}
