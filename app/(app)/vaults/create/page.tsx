"use client";

import { auth } from "@/src/lib/firebaseClient";
import { getIdToken } from "firebase/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

// token selection: use free-form mint address input for now

export default function CreatePaddPage() {
    const router = useRouter();
    const [token, setToken] = useState("");
    const [tokenInput, setTokenInput] = useState("");
    const [selected, setSelected] = useState<any | null>(null);
    const [suggestions, setSuggestions] = useState<any[]>([]);
    const [suggestLoading, setSuggestLoading] = useState(false);
    const suggestTimeout = useRef<number | null>(null);
    const [initialAmount, setInitialAmount] = useState("30");
    const [currency, setCurrency] = useState<'SOL'>('SOL');
    const [upperPct, setUpperPct] = useState("90");
    const [lowerPct, setLowerPct] = useState("80");
    const [haltUpper, setHaltUpper] = useState(true);
    const [haltLower, setHaltLower] = useState(true);
    const [loading, setLoading] = useState(false);
    const fmt = (v: any) => {
        if (v === null || v === undefined || v === "") return "-";
        const s = String(v).replace(/[,\s]+/g, "");
        const n = Number(s);
        if (Number.isNaN(n)) return String(v);
        if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
        if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(2)}K`;
        return n.toLocaleString();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const amt = parseFloat(initialAmount);
        if (isNaN(amt) || amt <= 0) {
            toast.error("Initial amount must be a positive number");
            return;
        }
        if (amt > 100) {
            toast.error("max 100 sol allowed");
            setInitialAmount("100");
            return;
        }

        // generate a short unique id for human-facing vault name
        const makeShortId = () => Math.random().toString(36).substring(2, 6).toUpperCase();

        const ticker = (selected && (selected.symbol || selected.name)) || token || tokenInput || 'TOKEN'
        const sanitizedTicker = String(ticker).replace(/\s+/g, '').toUpperCase()

        const vaultName = `${currency}/${sanitizedTicker}-${makeShortId()}`

        const payload = {
            // engine expects { mint, params, name?, currency? }
            mint: token,
            name: vaultName,
            currency,
            params: {
                // sensible defaults; adjust as needed
                maxLevBps: 20000, // 2x
                imrBps: 1000, // 10% initial margin
                mmrBps: 800, // 8% maintenance margin
                feeBps: 50, // 0.5% fee
                liqBonusBps: 100, // 1% liquidation bonus
            }
        };

        setLoading(true);
        try {
            if (!auth.currentUser) {
                toast.error("Please sign in to create a PADD")
                setLoading(false)
                return
            }
            const idToken = await getIdToken(auth.currentUser)

            // Check user's SOL balance before attempting to create/deposit
            try {
                const balRes = await fetch('/api/wallet/balance', {
                    method: 'GET',
                    headers: { Authorization: `Bearer ${idToken}` }
                });
                if (!balRes.ok) {
                    toast.error('Failed to fetch wallet balance');
                    setLoading(false);
                    return;
                }
                const balJson = await balRes.json().catch(() => ({}));
                const userBalance = Number(balJson?.balance ?? balJson?.balanceInSol ?? 0) || 0;
                if (userBalance < amt) {
                    toast.error(`Insufficient balance: ${userBalance} SOL available, ${amt} SOL required`);
                    setLoading(false);
                    return;
                }
            } catch (err) {
                console.warn('balance check failed', err);
                toast.error('Could not verify wallet balance');
                setLoading(false);
                return;
            }

            const res = await fetch("/api/engine/vaults/create", {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
                body: JSON.stringify(payload)
            })

            if (!res.ok) {
                let text = ''
                try {
                    const clone = res.clone()
                    const json = await res.json()
                    text = json?.error ?? JSON.stringify(json)
                } catch (e) {
                    try {
                        text = await res.text()
                    } catch (e) {
                        text = ''
                    }
                }
                toast.error(`Create failed: ${text || res.status}`)
                setLoading(false)
                return
            }

            toast.success("PADD created")

            // optionally deposit initial amount if provided
            if (amt > 0) {
                try {
                    const dep = await fetch("/api/engine/vaults/deposit", {
                        method: "POST",
                        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
                        body: JSON.stringify({ mint: token, amountSol: amt })
                    })
                    if (!dep.ok) {
                        let dtext = ''
                        try {
                            const dclone = dep.clone()
                            const j = await dep.json()
                            dtext = j?.error ?? JSON.stringify(j)
                        } catch (e) {
                            try {
                                dtext = await dep.text()
                            } catch (e) {
                                dtext = ''
                            }
                        }
                        console.warn('deposit failed', dtext)
                        toast.error('Vault created but deposit failed')
                    } else {
                        toast.success('Initial deposit successful')
                    }
                } catch (err) {
                    console.error('deposit error', err)
                    toast.error('Vault created but deposit network error')
                }
            }

            router.push("/vaults")
        } catch (err) {
            console.error(err)
            toast.error("Network error creating padd")
        } finally {
            setLoading(false)
        }
    };

    // Prefill token when a `?mint=` query param is present. Attempt a GMGN
    // search for the mint so we can display a nice `selected` token (logo,
    // symbol) instead of a raw mint string.
    const searchParams = useSearchParams();
    useEffect(() => {
        const mintParam = searchParams?.get?.('mint');
        if (!mintParam) return;
        const m = decodeURIComponent(mintParam);
        // if already selected or token matches, don't re-run
        if (token === m || (selected && ((selected.address || selected.mint || selected.id) === m))) return;
        setToken(m);
        setTokenInput("");

        (async () => {
            try {
                setSuggestLoading(true);
                const base = process.env.NEXT_PUBLIC_API_URL ?? "";
                const url = base ? `${base.replace(/\/$/, "")}/api/gmgn/search?q=${encodeURIComponent(m)}` : `/api/gmgn/search?q=${encodeURIComponent(m)}`;
                const res = await fetch(url);
                if (!res.ok) return;
                const json = await res.json().catch(() => null);
                const list: any[] =
                    (json && json.data && Array.isArray(json.data.coins) && json.data.coins) ||
                    (Array.isArray(json) && json) ||
                    (Array.isArray(json?.coins) && json.coins) ||
                    [];
                if (list.length > 0) {
                    setSelected(list[0]);
                }
            } catch (err) {
                console.warn('prefill gmgn lookup failed', err);
            } finally {
                setSuggestLoading(false);
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchParams]);

    return (
        <div className="max-w-2xl mx-auto py-8 px-4">
            <h1 className="text-2xl font-semibold">Create PADD</h1>
            <p className="text-sm text-muted-foreground mt-1">Initialize a new vault attached to a token mint.</p>

            <form onSubmit={handleSubmit} className="space-y-6 mt-6">
                <div className="relative">
                    <label className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Select Token</label>
                    <div className="mt-1">
                        <div className="flex items-center gap-2">
                            {selected ? (
                                selected.logo ? (
                                    <img src={selected.logo} alt={selected.symbol || selected.name} className="h-8 w-8 rounded-full object-cover" />
                                ) : (
                                    <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-sm text-muted-foreground">{(selected.symbol && selected.symbol[0]) || (selected.name && selected.name[0]) || "?"}</div>
                                )
                            ) : null}
                            <Input
                                className="flex-1"
                                placeholder="Input mint address or type to search"
                                value={selected ? ((selected.symbol || selected.name) as string) : (tokenInput || token)}
                                onChange={(e) => {
                                    const v = e.target.value;
                                    setTokenInput(v);
                                    setToken("");
                                    setSelected(null);

                                    if (suggestTimeout.current) window.clearTimeout(suggestTimeout.current);
                                    if (!v || v.trim().length < 1) {
                                        setSuggestions([]);
                                        setSuggestLoading(false);
                                        return;
                                    }
                                    setSuggestLoading(true);
                                    // @ts-ignore
                                    suggestTimeout.current = window.setTimeout(async () => {
                                        try {
                                            const base = process.env.NEXT_PUBLIC_API_URL ?? "";
                                            const url = base ? `${base.replace(/\/$/, "")}/api/gmgn/search?q=${encodeURIComponent(v)}` : `/api/gmgn/search?q=${encodeURIComponent(v)}`;
                                            const res = await fetch(url);
                                            if (!res.ok) {
                                                console.warn(`gmgn search returned ${res.status}`);
                                                setSuggestions([]);
                                                return;
                                            }
                                            const json = await res.json();
                                            // GMGN search returns { success, data: { coins: [...] } }
                                            const list: any[] =
                                                (json && json.data && Array.isArray(json.data.coins) && json.data.coins) ||
                                                (Array.isArray(json) && json) ||
                                                (Array.isArray(json.coins) && json.coins) ||
                                                (Array.isArray(json.tokens) && json.tokens) ||
                                                (Array.isArray(json.results) && json.results) ||
                                                (Array.isArray(json.items) && json.items) ||
                                                (Array.isArray(json.data) && json.data) ||
                                                [];
                                            setSuggestions(list.slice(0, 10));
                                        } catch (err) {
                                            console.error("gmgn search error", err);
                                            setSuggestions([]);
                                        } finally {
                                            setSuggestLoading(false);
                                        }
                                    }, 300);
                                }}
                                onBlur={() => {
                                    // hide suggestions shortly after blur to allow click
                                    setTimeout(() => setSuggestions([]), 150);
                                }}
                                onFocus={() => {
                                    // if a token is already selected, don't reopen search
                                    if (selected) return;
                                    // if there's input, trigger search
                                    if (tokenInput && tokenInput.length >= 1) {
                                        // trigger immediate
                                        (async () => {
                                            setSuggestLoading(true);
                                            try {
                                                const base = process.env.NEXT_PUBLIC_API_URL ?? "";
                                                const url = base ? `${base.replace(/\/$/, "")}/api/gmgn/search?q=${encodeURIComponent(tokenInput)}` : `/api/gmgn/search?q=${encodeURIComponent(tokenInput)}`;
                                                const res = await fetch(url);
                                                if (!res.ok) {
                                                    console.warn(`gmgn search returned ${res.status}`);
                                                    setSuggestions([]);
                                                    return;
                                                }
                                                const json = await res.json();
                                                const list: any[] =
                                                    (json && json.data && Array.isArray(json.data.coins) && json.data.coins) ||
                                                    (Array.isArray(json) && json) ||
                                                    (Array.isArray(json.coins) && json.coins) ||
                                                    (Array.isArray(json.tokens) && json.tokens) ||
                                                    (Array.isArray(json.results) && json.results) ||
                                                    (Array.isArray(json.items) && json.items) ||
                                                    (Array.isArray(json.data) && json.data) ||
                                                    [];
                                                setSuggestions(list.slice(0, 10));
                                            } catch (e) {
                                                setSuggestions([]);
                                            } finally {
                                                setSuggestLoading(false);
                                            }
                                        })();
                                    }
                                }}
                            />
                        </div>
                    </div>

                    {!selected && (suggestions.length > 0 || (tokenInput && tokenInput.length > 0)) && (
                        <div className="absolute z-40 mt-1 w-full rounded-md border bg-panel p-1 shadow-lg max-h-60 overflow-y-auto">
                            {suggestLoading && <div className="text-sm text-muted-foreground p-2">Searching...</div>}
                            {!suggestLoading && suggestions.length === 0 && (
                                <div className="text-sm text-muted-foreground p-2">No results</div>
                            )}
                            {suggestions.map((s, idx) => {
                                const mint = s.address || (s.token_link && s.token_link.address) || s.id || s.mint || s.tokenMint || s.key || s._id || s.slug || '';
                                const symbol = s.symbol || '';
                                const name = s.name || (s.trans_name || '') || '';
                                const logo = s.logo || (s.token_link && s.token_link.logo) || '';
                                const mc = s.mcp || s.mc || s.market_cap || s.marketCap || s.marketCapUsd || '';
                                const liq = s.liquidity || s.liq || s.liquid || '';
                                const label = symbol ? `${symbol} — ${name || symbol}` : (name || String(s));
                                return (
                                    <div
                                        key={idx}
                                        role="button"
                                        tabIndex={0}
                                        className="w-full text-left p-2 hover:bg-border/40 rounded cursor-pointer border-b border-border last:border-b-0"
                                        onMouseDown={(e) => e.preventDefault()}
                                        onClick={() => {
                                            const chosen = mint || (typeof s === "string" ? s : JSON.stringify(s));
                                            setToken(String(chosen));
                                            // show selected via `selected` state and clear the typed input
                                            setTokenInput("");
                                            setSelected(s);
                                            setSuggestions([]);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                const chosen = mint || (typeof s === 'string' ? s : JSON.stringify(s));
                                                setToken(String(chosen));
                                                setTokenInput("");
                                                setSelected(s);
                                                setSuggestions([]);
                                            }
                                        }}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                {logo ? (
                                                    <img src={logo} alt={symbol || name} className="h-6 w-6 rounded-full object-cover" />
                                                ) : (
                                                    <div className="h-6 w-6 rounded-full bg-muted flex items-center justify-center text-xs text-muted-foreground">{(symbol && symbol[0]) || (name && name[0]) || "?"}</div>
                                                )}
                                                <div className="text-sm">
                                                    <div className="font-medium">{symbol || name}</div>
                                                    <div className="text-xs text-muted-foreground">{name && symbol ? name : ''}</div>
                                                </div>
                                            </div>

                                            <div className="text-right text-xs text-muted-foreground">
                                                <div><span className="font-medium text-foreground">MC:</span> {fmt(mc)}</div>
                                                <div className="mt-0.5"><span className="font-medium text-foreground">Liq:</span> {fmt(liq)}</div>
                                                <div className="text-xs font-mono text-muted-foreground mt-1 flex items-center justify-end gap-2">
                                                    <span>{(mint && mint.length > 12) ? `${mint.slice(0, 6)}…${mint.slice(-4)}` : mint || '-'}</span>
                                                    <button
                                                        type="button"
                                                        title="Copy mint"
                                                        aria-label="Copy mint"
                                                        className="inline-flex items-center justify-center p-0.5 rounded text-muted-foreground hover:text-foreground"
                                                        onMouseDown={(e) => e.preventDefault()}
                                                        onClick={async (e) => {
                                                            e.stopPropagation();
                                                            e.preventDefault();
                                                            try {
                                                                if (mint) {
                                                                    await navigator.clipboard.writeText(String(mint));
                                                                    toast.success("Copied mint");
                                                                } else {
                                                                    toast.error("No mint to copy");
                                                                }
                                                            } catch (err) {
                                                                console.error('copy failed', err);
                                                                toast.error('Copy failed');
                                                            }
                                                        }}
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
                                                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                                                        </svg>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
                <div className="flex items-end gap-4">
                    <div>
                        <label className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Initial SOL</label>
                        <Input
                            className="mt-1 w-28"
                            placeholder="30"
                            value={initialAmount}
                            onChange={(e) => {
                                const v = e.target.value;
                                if (v === "") {
                                    setInitialAmount("");
                                    return;
                                }
                                const parsed = Number(String(v).replace(/[,\s]+/g, ""));
                                if (!Number.isNaN(parsed)) {
                                    if (parsed > 100) {
                                        toast.error("max 100 sol allowed");
                                        setInitialAmount("100");
                                        return;
                                    }
                                }
                                setInitialAmount(v);
                            }}
                        />
                    </div>

                    <div>
                        <label className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Currency</label>
                        <div className="mt-1">
                            <Select defaultValue={currency} onValueChange={(v) => setCurrency(v as any)}>
                                <SelectTrigger className="w-28">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="SOL">SOL</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Halt Above (%)</label>
                        <Input className="mt-1" value={upperPct} onChange={(e) => setUpperPct(e.target.value)} />
                        <label className="inline-flex items-center gap-2 mt-2 text-sm">
                            <input type="checkbox" checked={haltUpper} onChange={(e) => setHaltUpper(e.target.checked)} />
                            <span className="text-sm">Halt on upper</span>
                        </label>
                    </div>
                    <div>
                        <label className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Halt Below (%)</label>
                        <Input className="mt-1" value={lowerPct} onChange={(e) => setLowerPct(e.target.value)} />
                        <label className="inline-flex items-center gap-2 mt-2 text-sm">
                            <input type="checkbox" checked={haltLower} onChange={(e) => setHaltLower(e.target.checked)} />
                            <span className="text-sm">Halt on lower</span>
                        </label>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Button type="submit" disabled={loading} className="bg-primary text-black">
                        {loading ? "Creating..." : "Create PADD"}
                    </Button>
                    <Button variant="outline" type="button" onClick={() => router.push("/vaults")}>
                        Cancel
                    </Button>
                </div>
            </form>
        </div>
    );
}
